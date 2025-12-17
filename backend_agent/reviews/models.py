"""
Django models for persistent memory storage
"""

from django.db import models
from django.utils import timezone


class MemoryEntry(models.Model):
    """
    Stores memory entries in database with metadata.
    Actual content stored in JSON field, vectors in ChromaDB.
    """
    
    MEMORY_TYPES = [
        ('extraction', 'Extraction'),
        ('feedback', 'Feedback'),
        ('cluster', 'Cluster'),
        ('prompt_update', 'Prompt Update'),
    ]
    
    entry_type = models.CharField(max_length=20, choices=MEMORY_TYPES)
    session_id = models.CharField(max_length=255, db_index=True, null=True, blank=True)
    content = models.JSONField(default=dict, help_text="Stored content (review text, suggestion, feedback, etc.)")
    
    # For vector similarity search
    text_content = models.TextField(help_text="Text content for embedding generation", blank=True, null=True, default='')
    embedding_id = models.CharField(
        max_length=255, 
        null=True, 
        blank=True,
        help_text="ID in ChromaDB vector store"
    )
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # TTL management
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    
    class Meta:
        db_table = 'memory_entries'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['session_id', 'entry_type']),
            models.Index(fields=['session_id', '-created_at']),
            models.Index(fields=['expires_at']),
        ]
    
    def __str__(self):
        return f"{self.entry_type} - {self.session_id or 'global'} - {self.created_at}"


class UserPreference(models.Model):
    """
    Stores user preferences per session.
    """
    session_id = models.CharField(max_length=255, unique=True, db_index=True)
    preferences = models.JSONField(default=dict, help_text="User preferences dictionary")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'user_preferences'
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"Preferences for {self.session_id}"

