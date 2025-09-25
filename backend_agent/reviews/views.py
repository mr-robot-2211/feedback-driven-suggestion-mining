"""
AI Agentic Review Processing System - Pure In-Memory API
No database, no models - just immediate training on feedback
"""

import pandas as pd
import logging
from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from .openrouter_service import (
    extract_suggestion, cluster_suggestions, OpenRouterServiceError
)

logger = logging.getLogger(__name__)

# In-memory storage - no database needed
REVIEWS_STORAGE = []
CURRENT_EXTRACTION_PROMPT = "Extract actionable suggestions from the following review text. Focus on improvements. If no suggestion, respond 'No suggestion found'.\n\nReview text: {review_text}\n\nSuggestion:"
PROMPT_VERSION = 1
FEEDBACK_HISTORY = []

# Safety check: ensure the initial prompt has the review_text placeholder
if "{review_text}" not in CURRENT_EXTRACTION_PROMPT:
    CURRENT_EXTRACTION_PROMPT = f"{CURRENT_EXTRACTION_PROMPT}\n\nReview text: {{review_text}}\n\nSuggestion:"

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
        
        # Clear existing data
        REVIEWS_STORAGE = []
        FEEDBACK_HISTORY = []
        
        # Read CSV
        df = pd.read_csv(csv_file)
        
        # Create review records in memory
        for idx, row in df.iterrows():
            review = {
                'id': idx + 1,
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
        
        return Response({
            'message': f'Successfully uploaded {len(REVIEWS_STORAGE)} reviews',
            'reviews': REVIEWS_STORAGE
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error uploading CSV: {str(e)}")
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def extract_suggestions(request):
    """Extract suggestions from all reviews using current prompt"""
    global REVIEWS_STORAGE
    
    try:
        if not REVIEWS_STORAGE:
            return Response({'error': 'No reviews found. Upload CSV first.'}, status=status.HTTP_404_NOT_FOUND)
        
        selected_model = request.data.get('model', settings.DEFAULT_MODEL)
        processed_count = 0
        
        # Extract suggestions for all reviews
        for review in REVIEWS_STORAGE:
            try:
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
        
        return Response({
            'message': f'Successfully processed {processed_count} reviews',
            'processed_count': processed_count,
            'total_count': len(REVIEWS_STORAGE),
            'reviews': REVIEWS_STORAGE
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error in extract_suggestions: {str(e)}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def submit_feedback(request):
    """Submit feedback and immediately improve prompt + re-extract suggestions"""
    global CURRENT_EXTRACTION_PROMPT, PROMPT_VERSION, REVIEWS_STORAGE, FEEDBACK_HISTORY
    
    try:
        # Validate feedback data
        data = request.data
        review_id = int(data.get('review_id'))
        is_accurate = data.get('is_accurate') == 'true' or data.get('is_accurate') is True
        accuracy_comment = data.get('accuracy_comment', '')
        needs_improvement = data.get('needs_improvement') == 'true' or data.get('needs_improvement') is True
        improvement_comment = data.get('improvement_comment', '')
        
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
            
            for r in REVIEWS_STORAGE:
                try:
                    logger.info(f"Re-extracting suggestion for review {r['id']} with model {selected_model}")
                    logger.info(f"Current prompt: {CURRENT_EXTRACTION_PROMPT[:100]}...")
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
            
            return Response({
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
                'reviews': REVIEWS_STORAGE
            }, status=status.HTTP_200_OK)
        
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
    return Response({
        'models': settings.AVAILABLE_MODELS,
        'default_model': settings.DEFAULT_MODEL
    })