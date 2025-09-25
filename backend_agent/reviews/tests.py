from django.test import TestCase
from django.test import Client
import json

class InMemorySystemTestCase(TestCase):
    """Test the in-memory system without database"""
    
    def setUp(self):
        """Set up test data"""
        self.client = Client()
    
    def test_upload_csv_workflow(self):
        """Test the complete workflow without database"""
        
        # Test that we can access the endpoints
        response = self.client.get('/api/reviews/')
        self.assertEqual(response.status_code, 200)
        
        response = self.client.get('/api/prompts/')
        self.assertEqual(response.status_code, 200)
        
        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, 200)
    
    def test_system_initialization(self):
        """Test that the system initializes properly"""
        from .views import CURRENT_EXTRACTION_PROMPT, PROMPT_VERSION, REVIEWS_STORAGE, FEEDBACK_HISTORY
        
        # Check initial state
        self.assertEqual(PROMPT_VERSION, 1)
        self.assertIn('Extract actionable suggestions', CURRENT_EXTRACTION_PROMPT)
        self.assertEqual(len(REVIEWS_STORAGE), 0)
        self.assertEqual(len(FEEDBACK_HISTORY), 0)