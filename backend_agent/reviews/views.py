"""
AI Agentic Review Processing System - Pure In-Memory API
No database, no models - just immediate training on feedback
"""

import pandas as pd
import logging
import uuid
from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from .openrouter_service import (
    extract_suggestion, cluster_suggestions, OpenRouterServiceError
)
from .agent_service import create_agent_service, AgentService
from .memory_manager import get_memory_manager

logger = logging.getLogger(__name__)

# In-memory storage - no database needed
REVIEWS_STORAGE = []
CURRENT_EXTRACTION_PROMPT = "Extract actionable suggestions from the following review text. Focus on improvements. If no suggestion, respond 'No suggestion found'.\n\nReview text: {review_text}\n\nSuggestion:"
PROMPT_VERSION = 1
FEEDBACK_HISTORY = []

# Safety check: ensure the initial prompt has the review_text placeholder
if "{review_text}" not in CURRENT_EXTRACTION_PROMPT:
    CURRENT_EXTRACTION_PROMPT = f"{CURRENT_EXTRACTION_PROMPT}\n\nReview text: {{review_text}}\n\nSuggestion:"


def get_session_id(request) -> str:
    """Get or create session ID for user-specific memory."""
    # Try to get session ID from request headers or data
    session_id = request.headers.get('X-Session-ID') or request.data.get('session_id')
    
    if not session_id:
        # Try to get from Django session
        if hasattr(request, 'session'):
            session_id = request.session.get('agent_session_id')
        
        # Create new session ID if none exists
        if not session_id:
            session_id = str(uuid.uuid4())
            if hasattr(request, 'session'):
                request.session['agent_session_id'] = session_id
    
    return session_id


def get_memory_preference(request) -> bool:
    """Get memory usage preference from request."""
    # Check request data first
    use_memory = request.data.get('use_memory', False)
    
    # Convert string values to boolean
    if isinstance(use_memory, str):
        use_memory = use_memory.lower() in ('true', '1', 'yes', 'on')
    
    # Check session preference if available
    if hasattr(request, 'session'):
        session_pref = request.session.get('agent_use_memory')
        if session_pref is not None:
            use_memory = session_pref
    
    return bool(use_memory)

def improve_prompt_with_comprehensive_feedback(current_prompt: str, feedback_data: list) -> str:
    """
    Generate an improved prompt using ALL feedback attributes comprehensively
    """
    from .openrouter_service import OpenRouterService
    
    # Analyze all feedback patterns
    accurate_feedback = [f for f in feedback_data if f['is_accurate']]
    inaccurate_feedback = [f for f in feedback_data if not f['is_accurate']]
    improvement_feedback = [f for f in feedback_data if f['needs_improvement']]
    
    # Create detailed feedback analysis
    feedback_analysis = f"""
FEEDBACK ANALYSIS:
- Total feedback entries: {len(feedback_data)}
- Accurate extractions: {len(accurate_feedback)}
- Inaccurate extractions: {len(inaccurate_feedback)}
- Needs improvement: {len(improvement_feedback)}

ACCURATE EXTRACTIONS (what worked well):
"""
    
    for i, feedback in enumerate(accurate_feedback[:3], 1):  # Show top 3
        feedback_analysis += f"""
{i}. Review: "{feedback['text'][:100]}..."
   Extracted: "{feedback['extracted_suggestion']}"
   Comment: "{feedback['accuracy_comment']}"
"""
    
    feedback_analysis += "\nINACCURATE EXTRACTIONS (what needs fixing):"
    for i, feedback in enumerate(inaccurate_feedback[:3], 1):  # Show top 3
        feedback_analysis += f"""
{i}. Review: "{feedback['text'][:100]}..."
   Extracted: "{feedback['extracted_suggestion']}"
   Why inaccurate: "{feedback['accuracy_comment']}"
"""
    
    feedback_analysis += "\nIMPROVEMENT REQUESTS (specific improvements needed):"
    for i, feedback in enumerate(improvement_feedback[:3], 1):  # Show top 3
        feedback_analysis += f"""
{i}. Review: "{feedback['text'][:100]}..."
   Extracted: "{feedback['extracted_suggestion']}"
   Improvement needed: "{feedback['improvement_comment']}"
"""
    
    # Create comprehensive improvement prompt
    improvement_prompt = f"""You are an expert prompt engineer. Based on the comprehensive feedback analysis below, improve the extraction prompt to be more accurate and effective.

CURRENT PROMPT:
"{current_prompt}"

{feedback_analysis}

IMPROVEMENT INSTRUCTIONS:
1. Address ALL the accuracy issues mentioned in the feedback
2. Incorporate the specific improvement requests
3. Learn from what worked well in accurate extractions
4. Make the prompt more specific and actionable
5. Ensure it handles edge cases better
6. Keep the core purpose but improve execution

CRITICAL: Return ONLY the improved prompt text. The prompt should include "{{review_text}}" as a placeholder for the review text. Do not include any explanations, analysis, or additional text. Just return the clean, improved prompt that can be used directly.

IMPROVED PROMPT:"""

    try:
        # Use OpenRouter to generate improved prompt
        service = OpenRouterService()
        raw_response = service._make_request([
            {"role": "user", "content": improvement_prompt}
        ], temperature=0.3)
        
        # Clean up the response to extract only the prompt
        improved_prompt = _extract_clean_prompt(raw_response)
        
        # Ensure the prompt has the review_text placeholder
        if "{review_text}" not in improved_prompt:
            improved_prompt = f"{improved_prompt}\n\nReview text: {{review_text}}\n\nSuggestion:"
        
        return improved_prompt.strip()
    except Exception as e:
        logger.error(f"Error generating improved prompt: {str(e)}")
        return current_prompt  # Return original if improvement fails

def _extract_clean_prompt(raw_response: str) -> str:
    """
    Extract clean prompt from AI response, removing any explanatory text
    """
    # Remove common prefixes and suffixes that AI might add
    response = raw_response.strip()
    
    # Look for the prompt after "IMPROVED PROMPT:" or similar markers
    markers = [
        "IMPROVED PROMPT:",
        "IMPROVED PROMPT",
        "NEW PROMPT:",
        "NEW PROMPT",
        "ENHANCED PROMPT:",
        "ENHANCED PROMPT"
    ]
    
    for marker in markers:
        if marker in response:
            # Extract text after the marker
            parts = response.split(marker, 1)
            if len(parts) > 1:
                prompt = parts[1].strip()
                # Remove quotes if present
                if prompt.startswith('"') and prompt.endswith('"'):
                    prompt = prompt[1:-1]
                return prompt
    
    # If no marker found, try to extract text between quotes
    if '"' in response:
        # Find the longest quoted text (likely the prompt)
        import re
        quoted_texts = re.findall(r'"([^"]*)"', response)
        if quoted_texts:
            # Return the longest quoted text (most likely to be the prompt)
            return max(quoted_texts, key=len)
    
    # If all else fails, return the original response
    return response

@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def upload_csv(request):
    """Upload CSV file and create review records in memory"""
    global REVIEWS_STORAGE, FEEDBACK_HISTORY
    
    try:
        if 'csv_file' not in request.FILES:
            return Response({'error': 'No CSV file provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        csv_file = request.FILES['csv_file']
        if not csv_file.name.endswith('.csv'):
            return Response({'error': 'File must be a CSV'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Read CSV
        df = pd.read_csv(csv_file)
        
        # Calculate next ID (preserve existing reviews)
        next_id = max([r['id'] for r in REVIEWS_STORAGE], default=0) + 1
        
        # Create review records in memory (append to existing)
        new_reviews_count = 0
        for idx, row in df.iterrows():
            review = {
                'id': next_id + idx,
                'text': str(row.iloc[0]),  # First column is the review text
                'extracted_suggestion': '',
                'verdict': None,
                'cluster_id': None,
                'feedback_val': None,
                'feedback_comment': None,
                'needs_improvement': False,
                'improvement_comment': None,
                'created_at': pd.Timestamp.now().isoformat(),
                'updated_at': pd.Timestamp.now().isoformat()
            }
            REVIEWS_STORAGE.append(review)
            new_reviews_count += 1
        
        return Response({
            'message': f'Successfully uploaded {new_reviews_count} new reviews. Total reviews: {len(REVIEWS_STORAGE)}',
            'reviews': REVIEWS_STORAGE
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error uploading CSV: {str(e)}")
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def extract_suggestions(request):
    """Extract suggestions from all reviews using current prompt with optional memory"""
    global REVIEWS_STORAGE
    
    try:
        if not REVIEWS_STORAGE:
            return Response({'error': 'No reviews found. Upload CSV first.'}, status=status.HTTP_404_NOT_FOUND)
        
        selected_model = request.data.get('model', settings.DEFAULT_MODEL)
        
        # Check request data first, then session for memory preference
        use_memory = request.data.get('use_memory', False)
        if isinstance(use_memory, str):
            use_memory = use_memory.lower() in ('true', '1', 'yes', 'on')
        
        # If not in request, check session
        if not use_memory:
            use_memory = get_memory_preference(request)
        
        session_id = get_session_id(request) if use_memory else None
        
        logger.info(f"Extraction request - use_memory: {use_memory}, session_id: {session_id}, model: {selected_model}")
        
        # Create agent service with memory if enabled
        agent_service = create_agent_service(
            use_memory=use_memory,
            session_id=session_id,
            model=selected_model
        )
        
        processed_count = 0
        
        # Extract suggestions for all reviews
        for review in REVIEWS_STORAGE:
            try:
                # Use custom model if selected
                if selected_model == 'custom_model':
                    from model_loader.model_loader import get_model
                    # For custom model, we'll use a different approach
                    # This is a placeholder - you might want to implement custom model inference here
                    suggestion = f"[Custom Model] Extracted from: {review['text'][:50]}..."
                else:
                    # Use agent service with memory if enabled
                    if use_memory:
                        suggestion = agent_service.extract_suggestion_with_memory(
                            review['text'],
                            custom_prompt=CURRENT_EXTRACTION_PROMPT
                        )
                    else:
                        suggestion = extract_suggestion(
                            review['text'], 
                            model=selected_model, 
                            custom_prompt=CURRENT_EXTRACTION_PROMPT
                        )
                review['extracted_suggestion'] = suggestion
                review['updated_at'] = pd.Timestamp.now().isoformat()
                processed_count += 1
            except OpenRouterServiceError as e:
                logger.error(f"Error processing review {review['id']}: {str(e)}")
        
        # Cluster suggestions
        if processed_count > 0:
            try:
                suggestions = [r['extracted_suggestion'] for r in REVIEWS_STORAGE if r['extracted_suggestion']]
                if suggestions:
                    if use_memory:
                        cluster_result = agent_service.cluster_suggestions_with_memory(suggestions)
                    else:
                        cluster_result = cluster_suggestions(suggestions, model=selected_model)
                    
                    # Assign cluster IDs
                    for cluster in cluster_result.get('clusters', []):
                        cluster_id = cluster.get('cluster_id', 1)
                        suggestion_indices = cluster.get('suggestions', [])
                        
                        # Map indices to review IDs
                        suggestion_to_review = {}
                        review_index = 0
                        for review in REVIEWS_STORAGE:
                            if review['extracted_suggestion']:
                                suggestion_to_review[review_index + 1] = review['id']
                                review_index += 1
                        
                        # Assign cluster ID
                        for suggestion_idx in suggestion_indices:
                            if suggestion_idx in suggestion_to_review:
                                review_id = suggestion_to_review[suggestion_idx]
                                for review in REVIEWS_STORAGE:
                                    if review['id'] == review_id:
                                        review['cluster_id'] = cluster_id
                                        break
            except Exception as e:
                logger.error(f"Clustering error: {str(e)}")
        
        response_data = {
            'message': f'Successfully processed {processed_count} reviews',
            'processed_count': processed_count,
            'total_count': len(REVIEWS_STORAGE),
            'reviews': REVIEWS_STORAGE,
            'memory_enabled': use_memory,
            'session_id': session_id if use_memory else None
        }
        
        # Add memory stats if memory is enabled
        if use_memory and session_id:
            memory_stats = get_memory_manager().get_memory_stats(session_id=session_id)
            response_data['memory_stats'] = memory_stats
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error in extract_suggestions: {str(e)}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def submit_feedback(request):
    """Submit feedback and immediately improve prompt + re-extract suggestions with optional memory"""
    global CURRENT_EXTRACTION_PROMPT, PROMPT_VERSION, REVIEWS_STORAGE, FEEDBACK_HISTORY
    
    try:
        # Validate feedback data
        data = request.data
        review_id = int(data.get('review_id'))
        is_accurate = data.get('is_accurate') == 'true' or data.get('is_accurate') is True
        accuracy_comment = data.get('accuracy_comment', '')
        needs_improvement = data.get('needs_improvement') == 'true' or data.get('needs_improvement') is True
        improvement_comment = data.get('improvement_comment', '')
        
        # Get memory preference and session ID
        # Check request data first, then session
        use_memory = request.data.get('use_memory', False)
        if isinstance(use_memory, str):
            use_memory = use_memory.lower() in ('true', '1', 'yes', 'on')
        
        # If not in request, check session
        if not use_memory:
            use_memory = get_memory_preference(request)
        
        session_id = get_session_id(request) if use_memory else None
        
        logger.info(f"Feedback submission - use_memory: {use_memory}, session_id: {session_id}")
        
        # Find the review
        review = None
        for r in REVIEWS_STORAGE:
            if r['id'] == review_id:
                review = r
                break
        
        if not review:
            return Response({'error': 'Review not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Update review with feedback
        review['feedback_val'] = is_accurate
        review['feedback_comment'] = accuracy_comment
        review['needs_improvement'] = needs_improvement
        review['improvement_comment'] = improvement_comment
        review['updated_at'] = pd.Timestamp.now().isoformat()
        
        # Add to feedback history
        feedback_entry = {
            'text': review['text'],
            'extracted_suggestion': review['extracted_suggestion'] or '',
            'is_accurate': is_accurate,
            'accuracy_comment': accuracy_comment,
            'needs_improvement': needs_improvement,
            'improvement_comment': improvement_comment,
            'timestamp': pd.Timestamp.now().isoformat()
        }
        FEEDBACK_HISTORY.append(feedback_entry)
        
        # Store feedback in memory if enabled
        if use_memory and session_id:
            try:
                agent_service = create_agent_service(
                    use_memory=True,
                    session_id=session_id,
                    model=request.data.get('model', settings.DEFAULT_MODEL)
                )
                agent_service.process_with_memory_feedback(
                    review['text'],
                    review['extracted_suggestion'] or '',
                    {
                        'is_accurate': is_accurate,
                        'accuracy_comment': accuracy_comment,
                        'needs_improvement': needs_improvement,
                        'improvement_comment': improvement_comment
                    }
                )
                logger.info(f"Stored feedback in memory for session {session_id}")
            except Exception as e:
                logger.error(f"Failed to store feedback in memory: {str(e)}")
                import traceback
                logger.error(f"Traceback: {traceback.format_exc()}")
        
        # IMMEDIATE TRAINING - improve prompt after every feedback
        if FEEDBACK_HISTORY:
            # Store old prompt for comparison
            old_prompt = CURRENT_EXTRACTION_PROMPT
            
            # Generate improved prompt using ALL feedback
            improved_prompt = improve_prompt_with_comprehensive_feedback(
                CURRENT_EXTRACTION_PROMPT, FEEDBACK_HISTORY
            )
            
            # Update the global prompt with safety check
            if "{review_text}" not in improved_prompt:
                improved_prompt = f"{improved_prompt}\n\nReview text: {{review_text}}\n\nSuggestion:"
            CURRENT_EXTRACTION_PROMPT = improved_prompt
            PROMPT_VERSION += 1
            
            # Re-extract suggestions for ALL reviews with the new prompt
            selected_model = request.data.get('model', settings.DEFAULT_MODEL)
            re_extracted_count = 0
            
            # Create agent service if memory is enabled
            agent_service = None
            if use_memory and session_id:
                agent_service = create_agent_service(
                    use_memory=True,
                    session_id=session_id,
                    model=selected_model
                )
            
            for r in REVIEWS_STORAGE:
                try:
                    logger.info(f"Re-extracting suggestion for review {r['id']} with model {selected_model}")
                    logger.info(f"Current prompt: {CURRENT_EXTRACTION_PROMPT[:100]}...")
                    
                    # Use custom model if selected
                    if selected_model == 'custom_model':
                        from model_loader.model_loader import get_model
                        # For custom model, we'll use a different approach
                        # This is a placeholder - you might want to implement custom model inference here
                        new_suggestion = f"[Custom Model] Re-extracted from: {r['text'][:50]}..."
                    else:
                        # Use agent service with memory if enabled
                        if agent_service:
                            new_suggestion = agent_service.extract_suggestion_with_memory(
                                r['text'],
                                custom_prompt=CURRENT_EXTRACTION_PROMPT
                            )
                        else:
                            new_suggestion = extract_suggestion(
                                r['text'], 
                                model=selected_model, 
                                custom_prompt=CURRENT_EXTRACTION_PROMPT
                            )
                    r['extracted_suggestion'] = new_suggestion
                    r['updated_at'] = pd.Timestamp.now().isoformat()
                    re_extracted_count += 1
                except Exception as e:
                    logger.error(f"Error re-extracting suggestion for review {r['id']}: {str(e)}")
                    logger.error(f"Review text: {r['text'][:100]}...")
                    logger.error(f"Current prompt: {CURRENT_EXTRACTION_PROMPT}")
                    # Don't break the loop, continue with other reviews
            
            response_data = {
                'message': f'Feedback submitted! Prompt improved using {len(FEEDBACK_HISTORY)} feedback entries and {re_extracted_count} suggestions re-extracted.',
                'review': review,
                'prompt_improved': True,
                'feedback_used': {
                    'total_feedback': len(FEEDBACK_HISTORY),
                    'accurate_count': len([f for f in FEEDBACK_HISTORY if f['is_accurate']]),
                    'inaccurate_count': len([f for f in FEEDBACK_HISTORY if not f['is_accurate']]),
                    'improvement_requests': len([f for f in FEEDBACK_HISTORY if f['needs_improvement']])
                },
                'before_prompt': {
                    'content': old_prompt,
                    'version': PROMPT_VERSION - 1
                },
                'after_prompt': {
                    'content': CURRENT_EXTRACTION_PROMPT,
                    'version': PROMPT_VERSION
                },
                're_extracted_count': re_extracted_count,
                'reviews': REVIEWS_STORAGE,
                'memory_enabled': use_memory,
                'session_id': session_id if use_memory else None
            }
            
            # Add memory stats if memory is enabled
            if use_memory and session_id:
                memory_stats = get_memory_manager().get_memory_stats(session_id=session_id)
                response_data['memory_stats'] = memory_stats
            
            return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        import traceback
        logger.error(f"Error in submit_feedback: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({'error': f'Internal server error: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
def get_reviews(request):
    """Get all reviews from memory"""
    return Response(REVIEWS_STORAGE)

@api_view(['GET'])
def get_prompts(request):
    """Get current prompt"""
    return Response([{
        'id': 1,
        'type': 'extraction',
        'content': CURRENT_EXTRACTION_PROMPT,
        'version': PROMPT_VERSION,
        'is_active': True
    }])

@api_view(['GET'])
def get_dashboard_data(request):
    """Get dashboard statistics from memory"""
    try:
        total_reviews = len(REVIEWS_STORAGE)
        reviews_with_suggestions = len([r for r in REVIEWS_STORAGE if r['extracted_suggestion']])
        reviews_with_feedback = len([r for r in REVIEWS_STORAGE if r['feedback_val'] is not None])
        accurate_count = len([r for r in REVIEWS_STORAGE if r['feedback_val'] is True])
        accuracy_rate = (accurate_count / reviews_with_feedback * 100) if reviews_with_feedback > 0 else 0
        
        return Response({
            'statistics': {
                'total_reviews': total_reviews,
                'reviews_with_suggestions': reviews_with_suggestions,
                'reviews_with_feedback': reviews_with_feedback,
                'accuracy_rate': round(accuracy_rate, 1)
            },
            'current_prompt': {
                'content': CURRENT_EXTRACTION_PROMPT,
                'version': PROMPT_VERSION
            },
            'feedback_history_count': len(FEEDBACK_HISTORY)
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
def get_available_models(request):
    """Get available AI models"""
    # Add custom model to the list if it exists
    models = list(settings.AVAILABLE_MODELS)
    models.append('custom_model')  # Add custom model option
    
    return Response({
        'models': models,
        'default_model': settings.DEFAULT_MODEL
    })

@api_view(['POST'])
def set_memory_preference(request):
    """Set memory usage preference for the current session"""
    try:
        use_memory = request.data.get('use_memory', False)
        
        # Convert string values to boolean
        if isinstance(use_memory, str):
            use_memory = use_memory.lower() in ('true', '1', 'yes', 'on')
        
        session_id = get_session_id(request)
        
        # Store preference in session
        if hasattr(request, 'session'):
            request.session['agent_use_memory'] = bool(use_memory)
        
        # Store in memory manager (with error handling)
        try:
            memory_manager = get_memory_manager()
            memory_manager.set_user_preference(session_id, 'memory_enabled', bool(use_memory))
        except Exception as e:
            logger.warning(f"Could not store preference in memory manager: {str(e)}")
            # Continue anyway - session preference is still set
        
        return Response({
            'success': True,
            'use_memory': bool(use_memory),
            'session_id': session_id,
            'message': f'Memory preference set to: {"enabled" if use_memory else "disabled"}'
        })
    except Exception as e:
        logger.error(f"Error in set_memory_preference: {str(e)}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({
            'success': False,
            'error': str(e),
            'message': 'Failed to set memory preference'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
def get_memory_stats(request):
    """Get memory statistics for the current session"""
    try:
        use_memory = get_memory_preference(request)
        session_id = get_session_id(request) if use_memory else None
        
        if not use_memory or not session_id:
            return Response({
                'memory_enabled': False,
                'message': 'Memory is not enabled for this session'
            })
        
        try:
            memory_manager = get_memory_manager()
            stats = memory_manager.get_memory_stats(session_id=session_id)
            
            return Response({
                'memory_enabled': True,
                'session_id': session_id,
                'stats': stats
            })
        except Exception as e:
            logger.warning(f"Could not get memory stats: {str(e)}")
            return Response({
                'memory_enabled': True,
                'session_id': session_id,
                'stats': {
                    'total_entries': 0,
                    'type_distribution': {},
                    'max_size': 1000,
                    'current_size': 0
                },
                'warning': 'Memory stats unavailable - database may not be initialized'
            })
    except Exception as e:
        logger.error(f"Error in get_memory_stats: {str(e)}")
        return Response({
            'memory_enabled': False,
            'message': 'Memory is not available',
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def clear_memory(request):
    """Clear memory for the current session or all sessions"""
    session_id = get_session_id(request)
    clear_all = request.data.get('clear_all', False)
    
    memory_manager = get_memory_manager()
    
    if clear_all:
        cleared = memory_manager.clear_memory()
        message = f'Cleared all memory ({cleared} entries)'
    else:
        cleared = memory_manager.clear_memory(session_id=session_id)
        message = f'Cleared memory for session {session_id} ({cleared} entries)'
    
    return Response({
        'success': True,
        'cleared_count': cleared,
        'message': message
    })

@api_view(['GET'])
def get_memory_data(request):
    """Get all memory data from SQLite and ChromaDB for viewing"""
    try:
        memory_manager = get_memory_manager()
        
        # Get all entries from SQLite (no session filter, no limit to see everything)
        # First try with no filters to get all entries
        sqlite_entries = memory_manager.get_relevant_memories(
            entry_type=None,
            session_id=None,
            limit=10000,
            lookback_hours=None
        )
        
        logger.info(f"Retrieved {len(sqlite_entries)} memory entries from SQLite")
        
        # Get all embeddings from ChromaDB
        chromadb_entries = []
        chromadb_count = 0
        if memory_manager.vector_store:
            try:
                logger.info(f"Vector store available, accessing ChromaDB collection...")
                # Get collection count first
                chromadb_count = memory_manager.vector_store.collection.count()
                logger.info(f"ChromaDB collection 'memory_entries' count: {chromadb_count}")
                
                # Get all embeddings (use count to verify)
                if chromadb_count > 0:
                    try:
                        # Use helper method that handles GetResult conversion
                        all_embeddings = memory_manager.vector_store.get_all_embeddings(limit=None)
                        
                        ids_list = all_embeddings.get('ids', [])
                        documents_list = all_embeddings.get('documents', [])
                        metadatas_list = all_embeddings.get('metadatas', [])
                        
                        logger.info(f"ChromaDB data: {len(ids_list)} ids, {len(documents_list)} documents, {len(metadatas_list)} metadatas")
                        
                        if ids_list and len(ids_list) > 0:
                            for i, embedding_id in enumerate(ids_list):
                                chromadb_entries.append({
                                    'embedding_id': embedding_id,
                                    'document': documents_list[i] if i < len(documents_list) else None,
                                    'metadata': metadatas_list[i] if i < len(metadatas_list) else {}
                                })
                            logger.info(f"Retrieved {len(chromadb_entries)} entries from ChromaDB (collection count: {chromadb_count})")
                        else:
                            logger.warning(f"ChromaDB collection has count {chromadb_count} but get_all_embeddings() returned no ids")
                    except Exception as get_error:
                        logger.error(f"Error calling get_all_embeddings(): {str(get_error)}")
                        import traceback
                        logger.error(f"get_all_embeddings() error traceback: {traceback.format_exc()}")
                else:
                    logger.info(f"ChromaDB collection is empty (count: 0). Vector store path: {memory_manager.vector_store.client._settings.path if hasattr(memory_manager.vector_store, 'client') else 'unknown'}")
            except Exception as e:
                logger.error(f"Could not fetch ChromaDB entries: {str(e)}")
                import traceback
                logger.error(f"ChromaDB error traceback: {traceback.format_exc()}")
        else:
            logger.warning("Vector store not available (memory_manager.vector_store is None)")
        
        # Get memory stats
        try:
            stats = memory_manager.get_memory_stats(session_id=None)
        except Exception as e:
            logger.warning(f"Could not get memory stats: {str(e)}")
            stats = {'error': str(e)}
        
        return Response({
            'sqlite_entries': sqlite_entries,
            'chromadb_entries': chromadb_entries,
            'stats': stats,
            'total_sqlite_entries': len(sqlite_entries),
            'total_chromadb_entries': len(chromadb_entries)
        })
    except Exception as e:
        logger.error(f"Error in get_memory_data: {str(e)}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({
            'error': str(e),
            'sqlite_entries': [],
            'chromadb_entries': [],
            'stats': {},
            'total_sqlite_entries': 0,
            'total_chromadb_entries': 0
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)