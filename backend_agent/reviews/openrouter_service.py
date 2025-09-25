"""
OpenRouter API Service for AI-powered review processing
"""

import requests
import logging
from typing import List, Dict, Any, Optional
from django.conf import settings

logger = logging.getLogger(__name__)

class OpenRouterServiceError(Exception):
    """Custom exception for OpenRouter API errors"""
    pass

class OpenRouterService:
    """Service class for interacting with OpenRouter API"""
    
    def __init__(self, model: str = None):
        self.api_key = settings.OPENROUTER_API_KEY
        self.base_url = settings.OPENROUTER_BASE_URL
        self.model = model or settings.DEFAULT_MODEL
        self.timeout = 30
        
        if not self.api_key:
            raise OpenRouterServiceError("OpenRouter API key not configured")
    
    def _make_request(self, messages: List[Dict[str, str]], temperature: float = 0.7) -> str:
        """Make a request to OpenRouter API"""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "AI Review Processing System"
        }
        
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": 1000
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/chat/completions",
                headers=headers,
                json=payload,
                timeout=self.timeout
            )
            response.raise_for_status()
            
            data = response.json()
            return data["choices"][0]["message"]["content"].strip()
            
        except requests.exceptions.RequestException as e:
            logger.error(f"OpenRouter API request failed: {str(e)}")
            if hasattr(e, 'response') and e.response is not None:
                logger.error(f"Response status: {e.response.status_code}")
                logger.error(f"Response content: {e.response.text}")
            raise OpenRouterServiceError(f"API request failed: {str(e)}")
        except (KeyError, IndexError) as e:
            logger.error(f"Unexpected response format from OpenRouter API: {str(e)}")
            raise OpenRouterServiceError("Invalid response format from API")
    
    def extract_suggestion(self, review_text: str, custom_prompt: str = None) -> str:
        """Extract suggestion from review text"""
        if custom_prompt:
            # Safety check: ensure the prompt has the review_text placeholder
            if "{review_text}" not in custom_prompt:
                custom_prompt = f"{custom_prompt}\n\nReview text: {{review_text}}\n\nSuggestion:"
            # If custom prompt contains placeholders, use them; otherwise append review text
            if "{review_text}" in custom_prompt:
                try:
                    prompt = custom_prompt.format(review_text=review_text)
                except KeyError as e:
                    # If there are other curly braces causing issues, use string replacement
                    logger.warning(f"KeyError in prompt formatting: {e}. Using string replacement instead.")
                    prompt = custom_prompt.replace("{review_text}", review_text)
            else:
                prompt = f"{custom_prompt}\n\nReview text: {review_text}\n\nSuggestion:"
        else:
            try:
                prompt = """Extract the main suggestion or recommendation from the following review text. 
                Focus on actionable improvements that the business could implement. 
                If no clear suggestion is found, respond with "No suggestion found".
                
                Review text: {review_text}
                
                Suggestion:""".format(review_text=review_text)
            except KeyError as e:
                logger.warning(f"KeyError in default prompt formatting: {e}. Using string replacement instead.")
                prompt = """Extract the main suggestion or recommendation from the following review text. 
                Focus on actionable improvements that the business could implement. 
                If no clear suggestion is found, respond with "No suggestion found".
                
                Review text: {review_text}
                
                Suggestion:""".replace("{review_text}", review_text)
        
        messages = [
            {"role": "user", "content": prompt}
        ]
        
        try:
            return self._make_request(messages, temperature=0.3)
        except OpenRouterServiceError:
            return "Error extracting suggestion"
    
    def cluster_suggestions(self, suggestions: List[str]) -> Dict[str, Any]:
        """Cluster similar suggestions together"""
        if not suggestions:
            return {"clusters": []}
        
        # Create a prompt for clustering
        suggestions_text = "\n".join([f"{i+1}. {suggestion}" for i, suggestion in enumerate(suggestions)])
        
        prompt = f"""Group the following suggestions into clusters based on similarity. 
        Each cluster should contain suggestions that are about the same topic or improvement area.
        Return the result in JSON format with clusters array, where each cluster has:
        - cluster_id: unique identifier
        - theme: brief description of the cluster theme
        - suggestions: array of suggestion indices (1-based)
        
        Suggestions:
        {suggestions_text}
        
        JSON format:"""
        
        messages = [
            {"role": "user", "content": prompt}
        ]
        
        try:
            response = self._make_request(messages, temperature=0.2)
            # Try to parse JSON response
            import json
            return json.loads(response)
        except (json.JSONDecodeError, OpenRouterServiceError):
            # Fallback: create simple clusters
            return {
                "clusters": [
                    {
                        "cluster_id": 1,
                        "theme": "General Improvements",
                        "suggestions": list(range(1, len(suggestions) + 1))
                    }
                ]
            }
    
    def improve_prompt(self, current_prompt: str, feedback_data: List[Dict[str, Any]]) -> str:
        """Improve prompt based on feedback data"""
        feedback_summary = self._analyze_feedback_patterns(feedback_data)
        
        prompt = f"""Based on the following feedback analysis, improve the extraction prompt to be more accurate and effective.

Current Prompt:
{current_prompt}

Feedback Analysis:
{feedback_summary}

Please provide an improved version of the prompt that addresses the issues found in the feedback. 
Focus on making the prompt more specific and effective at extracting actionable suggestions.

Improved Prompt:"""
        
        messages = [
            {"role": "user", "content": prompt}
        ]
        
        try:
            return self._make_request(messages, temperature=0.5)
        except OpenRouterServiceError:
            return current_prompt  # Return original if improvement fails
    
    def improve_prompt_with_improvements(self, current_prompt: str, feedback_data: List[Dict[str, Any]], improvement_data: List[Dict[str, Any]]) -> str:
        """Improve prompt based on both accuracy feedback and improvement suggestions"""
        feedback_summary = self._analyze_feedback_patterns(feedback_data)
        improvement_summary = self._analyze_improvement_patterns(improvement_data)
        
        prompt = f"""Based on the following feedback and improvement analysis, enhance the extraction prompt to be more accurate and effective.

Current Prompt:
{current_prompt}

Accuracy Feedback Analysis:
{feedback_summary}

Improvement Suggestions Analysis:
{improvement_summary}

Please provide an enhanced version of the prompt that addresses both accuracy issues and incorporates improvement suggestions. 
Make the prompt more specific, actionable, and effective at extracting high-quality suggestions.

Enhanced Prompt:"""
        
        messages = [
            {"role": "user", "content": prompt}
        ]
        
        try:
            return self._make_request(messages, temperature=0.5)
        except OpenRouterServiceError:
            return current_prompt
    
    def _analyze_feedback_patterns(self, feedback_data: List[Dict[str, Any]]) -> str:
        """Analyze feedback patterns for prompt improvement"""
        if not feedback_data:
            return "No feedback data available"
        
        accurate_count = sum(1 for item in feedback_data if item.get('is_accurate', False))
        total_count = len(feedback_data)
        accuracy_rate = (accurate_count / total_count * 100) if total_count > 0 else 0
        
        inaccurate_examples = [
            f"Text: {item['text'][:100]}... | Suggestion: {item['extracted_suggestion']} | Comment: {item.get('accuracy_comment', 'N/A')}"
            for item in feedback_data 
            if not item.get('is_accurate', False)
        ]
        
        analysis = f"""Accuracy Rate: {accuracy_rate:.1f}% ({accurate_count}/{total_count})
        
Inaccurate Examples:
{chr(10).join(inaccurate_examples[:5])}  # Show first 5 examples
"""
        return analysis
    
    def _analyze_improvement_patterns(self, improvement_data: List[Dict[str, Any]]) -> str:
        """Analyze improvement patterns for prompt enhancement"""
        if not improvement_data:
            return "No improvement data available"
        
        improvement_themes = {}
        for item in improvement_data:
            comment = item.get('improvement_comment', '').lower()
            if 'clarity' in comment:
                improvement_themes['clarity'] = improvement_themes.get('clarity', 0) + 1
            if 'specificity' in comment:
                improvement_themes['specificity'] = improvement_themes.get('specificity', 0) + 1
            if 'actionable' in comment:
                improvement_themes['actionability'] = improvement_themes.get('actionability', 0) + 1
        
        themes_text = ", ".join([f"{theme}: {count}" for theme, count in improvement_themes.items()])
        
        return f"""Improvement Themes: {themes_text}
Total Improvement Requests: {len(improvement_data)}"""

# Convenience functions for backward compatibility
def extract_suggestion(review_text: str, model: str = None, custom_prompt: str = None) -> str:
    """Extract suggestion from review text using OpenRouter"""
    service = OpenRouterService(model)
    return service.extract_suggestion(review_text, custom_prompt)

def cluster_suggestions(suggestions: List[str], model: str = None) -> Dict[str, Any]:
    """Cluster suggestions using OpenRouter"""
    service = OpenRouterService(model)
    return service.cluster_suggestions(suggestions)

def improve_prompt(current_prompt: str, feedback_data: List[Dict[str, Any]], model: str = None) -> str:
    """Improve prompt using OpenRouter"""
    service = OpenRouterService(model)
    return service.improve_prompt(current_prompt, feedback_data)

def improve_prompt_with_improvements(current_prompt: str, feedback_data: List[Dict[str, Any]], improvement_data: List[Dict[str, Any]], model: str = None) -> str:
    """Improve prompt with improvements using OpenRouter"""
    service = OpenRouterService(model)
    return service.improve_prompt_with_improvements(current_prompt, feedback_data, improvement_data)

def analyze_feedback_patterns(feedback_data: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Analyze feedback patterns"""
    if not feedback_data:
        return {"accuracy_rate": 0, "total_count": 0, "accurate_count": 0, "inaccurate_count": 0}
    
    accurate_count = sum(1 for item in feedback_data if item.get('is_accurate', False))
    total_count = len(feedback_data)
    accuracy_rate = (accurate_count / total_count * 100) if total_count > 0 else 0
    
    return {
        "accuracy_rate": accuracy_rate,
        "total_count": total_count,
        "accurate_count": accurate_count,
        "inaccurate_count": total_count - accurate_count
    }
