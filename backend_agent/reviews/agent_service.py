"""
Agent Service for Agentic Review Processing
Wraps OpenRouter service with memory capabilities for context-aware processing
"""

import logging
from typing import Optional, Dict, Any, List
from .openrouter_service import OpenRouterService, extract_suggestion, cluster_suggestions
from .memory_manager import get_memory_manager, MemoryManager

logger = logging.getLogger(__name__)


class AgentService:
    """
    Agentic service that uses memory to provide context-aware processing.
    """
    
    def __init__(self, 
                 model: str = None,
                 use_memory: bool = False,
                 session_id: Optional[str] = None):
        """
        Initialize agent service.
        
        Args:
            model: AI model to use
            use_memory: Whether to use memory for context-aware processing
            session_id: Optional session identifier for user-specific memory
        """
        self.openrouter_service = OpenRouterService(model)
        self.use_memory = use_memory
        self.session_id = session_id
        self.memory_manager = get_memory_manager()
        
        # If memory is enabled, ensure user preference is set
        if use_memory and session_id:
            self.memory_manager.set_user_preference(session_id, 'memory_enabled', True)
    
    def extract_suggestion_with_memory(self,
                                       review_text: str,
                                       custom_prompt: Optional[str] = None) -> str:
        """
        Extract suggestion with optional memory context.
        
        Args:
            review_text: The review text to process
            custom_prompt: Optional custom extraction prompt
            
        Returns:
            Extracted suggestion
        """
        enhanced_prompt = custom_prompt
        
        # If memory is enabled, enhance prompt with context
        if self.use_memory and self.session_id:
            context = self.memory_manager.get_context_for_extraction(
                review_text,
                session_id=self.session_id
            )
            
            if context:
                # Enhance the prompt with memory context
                if enhanced_prompt:
                    # If custom prompt exists, inject context
                    enhanced_prompt = f"""{enhanced_prompt}

CONTEXT FROM PREVIOUS PROCESSING:
{context}

Using the above context to maintain consistency and learn from past feedback, extract the suggestion:"""
                else:
                    # Use default prompt with context
                    enhanced_prompt = f"""Extract actionable suggestions from the following review text. Focus on improvements. If no suggestion, respond 'No suggestion found'.

CONTEXT FROM PREVIOUS PROCESSING:
{context}

Using the above context to maintain consistency and learn from past feedback, extract the suggestion.

Review text: {{review_text}}

Suggestion:"""
        
        # Use default prompt if none provided
        if not enhanced_prompt:
            enhanced_prompt = custom_prompt or "Extract actionable suggestions from the following review text. Focus on improvements. If no suggestion, respond 'No suggestion found'.\n\nReview text: {review_text}\n\nSuggestion:"
        
        # Extract suggestion
        suggestion = self.openrouter_service.extract_suggestion(review_text, enhanced_prompt)
        
        # Store extraction in memory if enabled
        if self.use_memory and self.session_id:
            try:
                memory_id = self.memory_manager.add_memory(
                    entry_type='extraction',
                    content={
                        'review_text': review_text,
                        'suggestion': suggestion,
                        'prompt_used': enhanced_prompt[:200] if enhanced_prompt else ''  # Store truncated prompt
                    },
                    session_id=self.session_id
                )
                if memory_id:
                    logger.debug(f"Stored extraction in memory (ID: {memory_id}) for session {self.session_id}")
                else:
                    logger.warning(f"Failed to store extraction in memory (database may not be available)")
            except Exception as e:
                logger.error(f"Error storing extraction in memory: {str(e)}")
        
        return suggestion
    
    def cluster_suggestions_with_memory(self,
                                       suggestions: List[str],
                                       previous_clusters: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        """
        Cluster suggestions with optional memory of previous clustering patterns.
        
        Args:
            suggestions: List of suggestions to cluster
            previous_clusters: Optional previous clustering results for consistency
            
        Returns:
            Clustering result
        """
        # Enhance clustering with memory if enabled
        if self.use_memory and previous_clusters:
            # Could add logic here to maintain cluster consistency based on memory
            logger.debug(f"Using {len(previous_clusters)} previous clusters for consistency")
        
        # Perform clustering
        result = cluster_suggestions(suggestions, model=self.openrouter_service.model)
        
        # Store clustering in memory if enabled
        if self.use_memory and self.session_id:
            self.memory_manager.add_memory(
                entry_type='cluster',
                content={
                    'suggestions_count': len(suggestions),
                    'clusters_count': len(result.get('clusters', [])),
                    'cluster_structure': result.get('clusters', [])
                },
                session_id=self.session_id
            )
        
        return result
    
    def process_with_memory_feedback(self,
                                    review_text: str,
                                    extracted_suggestion: str,
                                    feedback_data: Dict[str, Any]) -> None:
        """
        Process feedback and store in memory for future context.
        
        Args:
            review_text: Original review text
            extracted_suggestion: The extracted suggestion
            feedback_data: Feedback data (is_accurate, comments, etc.)
        """
        if self.use_memory and self.session_id:
            try:
                memory_id = self.memory_manager.add_memory(
                    entry_type='feedback',
                    content={
                        'text': review_text,
                        'extracted_suggestion': extracted_suggestion,
                        'is_accurate': feedback_data.get('is_accurate', False),
                        'accuracy_comment': feedback_data.get('accuracy_comment', ''),
                        'needs_improvement': feedback_data.get('needs_improvement', False),
                        'improvement_comment': feedback_data.get('improvement_comment', '')
                    },
                    session_id=self.session_id
                )
                if memory_id:
                    logger.debug(f"Stored feedback in memory (ID: {memory_id}) for session {self.session_id}")
                else:
                    logger.warning(f"Failed to store feedback in memory (database may not be available)")
            except Exception as e:
                logger.error(f"Error storing feedback in memory: {str(e)}")
                import traceback
                logger.error(f"Traceback: {traceback.format_exc()}")
    
    def improve_prompt_with_memory(self,
                                   current_prompt: str,
                                   feedback_data: List[Dict[str, Any]]) -> str:
        """
        Improve prompt using memory-enhanced feedback analysis.
        
        Args:
            current_prompt: Current extraction prompt
            feedback_data: List of feedback entries
            
        Returns:
            Improved prompt
        """
        # If memory is enabled, get additional context from stored memories
        enhanced_feedback = feedback_data.copy()
        
        if self.use_memory and self.session_id:
            # Retrieve feedback from memory that might not be in current feedback_data
            memory_feedback = self.memory_manager.get_context_for_prompt_improvement(
                session_id=self.session_id,
                max_feedback=20
            )
            
            # Merge with provided feedback (avoid duplicates)
            existing_texts = {f.get('text', '') for f in enhanced_feedback}
            for mem_fb in memory_feedback:
                if mem_fb.get('text') and mem_fb['text'] not in existing_texts:
                    enhanced_feedback.append(mem_fb)
        
        # Use the existing prompt improvement logic from views.py
        # This would call the improve_prompt_with_comprehensive_feedback function
        # For now, we'll use the OpenRouter service directly
        return self.openrouter_service.improve_prompt(current_prompt, enhanced_feedback)
    
    def get_memory_context_summary(self) -> Dict[str, Any]:
        """Get summary of memory context for debugging/monitoring."""
        if not self.use_memory or not self.session_id:
            return {'memory_enabled': False}
        
        stats = self.memory_manager.get_memory_stats(session_id=self.session_id)
        return {
            'memory_enabled': True,
            'session_id': self.session_id,
            'stats': stats
        }


def create_agent_service(use_memory: bool = False,
                         session_id: Optional[str] = None,
                         model: str = None) -> AgentService:
    """
    Factory function to create an AgentService instance.
    
    Args:
        use_memory: Whether to enable memory
        session_id: Optional session identifier
        model: Optional model name
        
    Returns:
        AgentService instance
    """
    return AgentService(
        model=model,
        use_memory=use_memory,
        session_id=session_id
    )


