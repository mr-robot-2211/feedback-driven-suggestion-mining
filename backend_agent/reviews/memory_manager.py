"""
Memory Manager for Agentic Review Processing
Hybrid approach: SQLite for metadata + ChromaDB for vector similarity search
"""

import logging
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from django.utils import timezone
from django.db.models import Q
from django.db import connection

# Initialize logger first
logger = logging.getLogger(__name__)

try:
    from .models import MemoryEntry, UserPreference
    from .vector_store import get_vector_store, VectorStore
    
    # Check if models can actually be used (tables might not exist)
    # Use a lazy check to avoid errors at import time
    DB_AVAILABLE = True
    _db_check_done = False
    
    def _check_db_availability():
        """Lazy check if database tables and required columns exist."""
        global DB_AVAILABLE, _db_check_done
        if _db_check_done:
            return DB_AVAILABLE
        
        try:
            # Ensure table exists and has required column
            with connection.cursor() as cursor:
                cursor.execute("PRAGMA table_info(memory_entries)")
                columns = [row[1] for row in cursor.fetchall()]
                if not columns:
                    DB_AVAILABLE = False
                else:
                    DB_AVAILABLE = 'text_content' in columns
        except Exception as e:
            DB_AVAILABLE = False
            logger.debug(f"Database/schema not available yet: {str(e)}")
        finally:
            _db_check_done = True
        
        return DB_AVAILABLE
except ImportError:
    DB_AVAILABLE = False
    MemoryEntry = None
    UserPreference = None
    get_vector_store = None
    
    def _check_db_availability():
        return False


class MemoryManager:
    """
    Manages memory for agentic processing using database + vector store.
    - Database (SQLite): Stores metadata, structured data, indexes
    - Vector Store (ChromaDB): Enables semantic similarity search
    """
    
    def __init__(self, 
                 max_memory_size: int = 1000,  # Increased for database storage
                 memory_ttl_hours: int = 24,
                 use_vector_search: bool = True):
        """
        Initialize memory manager.
        
        Args:
            max_memory_size: Maximum number of entries to keep (soft limit)
            memory_ttl_hours: Time-to-live for memory entries in hours
            use_vector_search: Whether to use ChromaDB for similarity search
        """
        self.max_memory_size = max_memory_size
        self.memory_ttl_hours = memory_ttl_hours
        self.use_vector_search = use_vector_search
        
        # Initialize vector store if available
        self.vector_store: Optional[VectorStore] = None
        if use_vector_search and DB_AVAILABLE:
            try:
                self.vector_store = get_vector_store()
                if self.vector_store:
                    logger.info(f"Vector store initialized successfully")
                else:
                    logger.warning(f"get_vector_store() returned None")
            except Exception as e:
                logger.warning(f"Vector store not available during init: {str(e)}")
                self.vector_store = None
    
    def _cleanup_expired(self, session_id: Optional[str] = None) -> int:
        """Remove expired entries based on TTL."""
        if not DB_AVAILABLE:
            return 0
        
        cutoff_time = timezone.now() - timedelta(hours=self.memory_ttl_hours)
        query = MemoryEntry.objects.filter(expires_at__lt=cutoff_time)
        
        if session_id:
            query = query.filter(session_id=session_id)
        
        count = query.count()
        if count > 0:
            # Delete associated vectors
            if self.vector_store:
                for entry in query.values_list('embedding_id', flat=True):
                    if entry:
                        self.vector_store.delete(entry)
            
            query.delete()
            logger.info(f"Cleaned up {count} expired memory entries")
        
        return count
    
    def _get_text_for_embedding(self, entry_type: str, content: Dict[str, Any]) -> str:
        """Extract text content for embedding generation."""
        text_parts = []
        
        if entry_type == 'extraction':
            review_text = content.get('review_text', '') or content.get('text', '')
            suggestion = content.get('suggestion', '') or content.get('extracted_suggestion', '')
            if review_text:
                text_parts.append(review_text)
            if suggestion:
                text_parts.append(suggestion)
        elif entry_type == 'feedback':
            text = content.get('text', '') or content.get('review_text', '')
            extracted = content.get('extracted_suggestion', '') or content.get('suggestion', '')
            comment = content.get('accuracy_comment', '') or content.get('improvement_comment', '')
            if text:
                text_parts.append(text)
            if extracted:
                text_parts.append(extracted)
            if comment:
                text_parts.append(comment)
        elif entry_type == 'cluster':
            suggestions = content.get('suggestions', [])
            if isinstance(suggestions, list):
                text_parts.extend([str(s) for s in suggestions if s])
            elif isinstance(suggestions, str):
                text_parts.append(suggestions)
        else:
            # Generic: concatenate all string values
            for v in content.values():
                if isinstance(v, str) and v.strip():
                    text_parts.append(v)
                elif isinstance(v, list):
                    text_parts.extend([str(item) for item in v if isinstance(item, str) and item.strip()])
        
        result = ' '.join(text_parts).strip()
        return result
    
    def add_memory(self, 
                   entry_type: str,
                   content: Dict[str, Any],
                   session_id: Optional[str] = None) -> Optional[int]:
        """
        Add an entry to memory (database + vector store).
        
        Args:
            entry_type: Type of memory entry
            content: Content of the memory entry
            session_id: Optional session identifier
            
        Returns:
            MemoryEntry ID or None if DB not available
        """
        # Lazy check database availability
        if not _check_db_availability():
            logger.warning("Database not available, memory not persisted")
            return None
        
        # Calculate expiration
        expires_at = None
        if self.memory_ttl_hours:
            expires_at = timezone.now() + timedelta(hours=self.memory_ttl_hours)
        
        # Get text for embedding
        text_content = self._get_text_for_embedding(entry_type, content)
        
        # Ensure text_content is not empty (ChromaDB needs non-empty text)
        if not text_content or not text_content.strip():
            # Fallback: create text from content dictionary
            text_content = ' '.join([str(v) for v in content.values() if isinstance(v, str) and v.strip()])
            if not text_content:
                # Last resort: use entry type as text
                text_content = f"{entry_type} entry"
                logger.warning(f"Empty text_content for entry_type {entry_type}, using fallback")
        
        # Create database entry
        memory_entry = MemoryEntry.objects.create(
            entry_type=entry_type,
            session_id=session_id,
            content=content,
            text_content=text_content,
            expires_at=expires_at
        )
        
        # Add to vector store if available
        embedding_id = None
        
        # Retry getting vector store if it wasn't available during init
        if not self.vector_store and self.use_vector_search and DB_AVAILABLE:
            try:
                self.vector_store = get_vector_store()
                if self.vector_store:
                    logger.info(f"Vector store became available, retrying for entry {memory_entry.id}")
            except Exception as e:
                logger.debug(f"Vector store still not available: {str(e)}")
        
        if self.vector_store:
            if text_content and text_content.strip():
                try:
                    logger.info(f"Adding vector for entry {memory_entry.id}, type: {entry_type}, text_length: {len(text_content)}")
                    embedding_id = self.vector_store.add(
                        text=text_content,
                        metadata={
                            'memory_entry_id': memory_entry.id,
                            'entry_type': entry_type,
                            'session_id': session_id or '',
                            'timestamp': memory_entry.created_at.isoformat()
                        },
                        embedding_id=f"mem_{memory_entry.id}"
                    )
                    # Update database entry with embedding ID
                    memory_entry.embedding_id = embedding_id
                    memory_entry.save(update_fields=['embedding_id'])
                    logger.info(f"Successfully added vector embedding {embedding_id} for memory entry {memory_entry.id}")
                except Exception as e:
                    logger.error(f"Error adding to vector store for entry {memory_entry.id}: {str(e)}")
                    import traceback
                    logger.error(f"Vector store error traceback: {traceback.format_exc()}")
            else:
                logger.warning(f"Empty text_content for entry {memory_entry.id}, skipping vector embedding. Content keys: {list(content.keys())}")
        else:
            logger.warning(f"Vector store not available for entry {memory_entry.id}. use_vector_search={self.use_vector_search}, DB_AVAILABLE={DB_AVAILABLE}")
        
        logger.debug(f"Added memory entry: {entry_type} (ID: {memory_entry.id}) for session {session_id}")
        
        # Cleanup old entries periodically
        if memory_entry.id % 100 == 0:  # Every 100 entries
            self._cleanup_expired()
        
        return memory_entry.id
    
    def get_relevant_memories(self,
                             entry_type: Optional[str] = None,
                             session_id: Optional[str] = None,
                             limit: int = 10,
                             lookback_hours: Optional[int] = None) -> List[Dict[str, Any]]:
        """
        Retrieve relevant memories from database.
        
        Args:
            entry_type: Filter by entry type
            session_id: Filter by session ID
            limit: Maximum number of entries to return
            lookback_hours: Only return entries from last N hours
            
        Returns:
            List of memory entries
        """
        if not _check_db_availability():
            return []
        
        # Build query
        query = MemoryEntry.objects.all()
        
        # Apply filters
        if entry_type:
            query = query.filter(entry_type=entry_type)
        
        if session_id:
            query = query.filter(session_id=session_id)
        
        # Time filter
        if lookback_hours:
            cutoff_time = timezone.now() - timedelta(hours=lookback_hours)
            query = query.filter(created_at__gte=cutoff_time)
        
        # Exclude expired
        query = query.filter(
            Q(expires_at__isnull=True) | Q(expires_at__gte=timezone.now())
        )
        
        # Order and limit
        entries = query.order_by('-created_at')[:limit]
        
        # Format results
        return [
            {
                'id': entry.id,
                'type': entry.entry_type,
                'content': entry.content,
                'session_id': entry.session_id,
                'timestamp': entry.created_at.isoformat(),
                'embedding_id': entry.embedding_id
            }
            for entry in entries
        ]
    
    def search_similar_memories(self,
                               query_text: str,
                               entry_type: Optional[str] = None,
                               session_id: Optional[str] = None,
                               limit: int = 5) -> List[Dict[str, Any]]:
        """
        Search for similar memories using vector similarity.
        
        Args:
            query_text: Text to search for
            entry_type: Filter by entry type
            session_id: Filter by session ID
            limit: Number of results
            
        Returns:
            List of similar memory entries
        """
        if not self.vector_store or not DB_AVAILABLE:
            # Fallback to keyword search
            return self.get_relevant_memories(
                entry_type=entry_type,
                session_id=session_id,
                limit=limit
            )
        
        # Build metadata filter
        filter_dict = {}
        if entry_type:
            filter_dict['entry_type'] = entry_type
        if session_id:
            filter_dict['session_id'] = session_id
        
        # Search vector store
        vector_results = self.vector_store.search(
            query_text=query_text,
            n_results=limit,
            filter_dict=filter_dict if filter_dict else None
        )
        
        # Retrieve full entries from database
        results = []
        for vec_result in vector_results:
            memory_entry_id = vec_result['metadata'].get('memory_entry_id')
            if memory_entry_id:
                try:
                    entry = MemoryEntry.objects.get(id=memory_entry_id)
                    results.append({
                        'id': entry.id,
                        'type': entry.entry_type,
                        'content': entry.content,
                        'session_id': entry.session_id,
                        'timestamp': entry.created_at.isoformat(),
                        'similarity_score': 1 - vec_result['distance'] if vec_result.get('distance') else None,
                        'embedding_id': entry.embedding_id
                    })
                except MemoryEntry.DoesNotExist:
                    continue
        
        return results
    
    def get_context_for_extraction(self,
                                   review_text: str,
                                   session_id: Optional[str] = None,
                                   max_context_entries: int = 5,
                                   use_similarity: bool = True) -> str:
        """
        Get relevant context from memory to enhance extraction.
        Uses vector similarity search if available.
        
        Args:
            review_text: The review text being processed
            session_id: Optional session ID
            max_context_entries: Maximum entries to include
            
        Returns:
            Formatted context string
        """
        feedback_memories = []
        extraction_memories = []
        
        if use_similarity and self.vector_store:
            # Use vector search for better semantic matching
            feedback_memories = self.search_similar_memories(
                query_text=review_text,
                entry_type='feedback',
                session_id=session_id,
                limit=max_context_entries
            )
            
            extraction_memories = self.search_similar_memories(
                query_text=review_text,
                entry_type='extraction',
                session_id=session_id,
                limit=2  # Fewer for similar extractions
            )
        else:
            # Fallback to recency-based retrieval
            feedback_memories = self.get_relevant_memories(
                entry_type='feedback',
                session_id=session_id,
                limit=max_context_entries
            )
            
            extraction_memories = self.get_relevant_memories(
                entry_type='extraction',
                session_id=session_id,
                limit=2,
                lookback_hours=1
            )
        
        context_parts = []
        
        if feedback_memories:
            context_parts.append("RECENT FEEDBACK PATTERNS:")
            for mem in feedback_memories[:max_context_entries]:
                content = mem['content']
                if content.get('is_accurate'):
                    context_parts.append(
                        f"✓ Accurate: '{content.get('extracted_suggestion', '')[:100]}...' "
                        f"(from review: '{content.get('text', '')[:50]}...')"
                    )
                else:
                    context_parts.append(
                        f"✗ Inaccurate: '{content.get('extracted_suggestion', '')[:100]}...' "
                        f"(Issue: {content.get('accuracy_comment', 'N/A')})"
                    )
        
        if extraction_memories and len(context_parts) < max_context_entries:
            context_parts.append("\nRECENT SIMILAR EXTRACTIONS:")
            for mem in extraction_memories[:2]:
                content = mem['content']
                similarity_note = f" (similarity: {mem.get('similarity_score', 0):.2f})" if mem.get('similarity_score') else ""
                context_parts.append(
                    f"Similar: '{content.get('suggestion', '')[:100]}...'{similarity_note}"
                )
        
        return "\n".join(context_parts) if context_parts else ""
    
    def get_context_for_prompt_improvement(self,
                                           session_id: Optional[str] = None,
                                           max_feedback: int = 20) -> List[Dict[str, Any]]:
        """Get feedback history for prompt improvement."""
        feedback_memories = self.get_relevant_memories(
            entry_type='feedback',
            session_id=session_id,
            limit=max_feedback
        )
        
        return [mem['content'] for mem in feedback_memories]
    
    def clear_memory(self, session_id: Optional[str] = None) -> int:
        """Clear memory entries."""
        if not _check_db_availability():
            return 0
        
        query = MemoryEntry.objects.all()
        
        if session_id:
            query = query.filter(session_id=session_id)
        
        # Get embedding IDs before deletion
        embedding_ids = list(query.exclude(embedding_id__isnull=True).values_list('embedding_id', flat=True))
        
        # Delete from vector store
        if self.vector_store and embedding_ids:
            for emb_id in embedding_ids:
                self.vector_store.delete(emb_id)
        
        # Delete from database
        count = query.count()
        query.delete()
        
        logger.info(f"Cleared {count} memory entries")
        return count
    
    def set_user_preference(self, session_id: str, preference: str, value: Any) -> None:
        """Set user preference."""
        if not _check_db_availability():
            logger.debug("Database not available, skipping preference storage")
            return
        
        try:
            pref, created = UserPreference.objects.get_or_create(
                session_id=session_id,
                defaults={'preferences': {}}
            )
            
            pref.preferences[preference] = value
            pref.save(update_fields=['preferences', 'updated_at'])
        except Exception as e:
            logger.warning(f"Could not store user preference in database: {str(e)}")
            # Don't raise - preference is still stored in session
            pass
    
    def get_user_preference(self, session_id: str, preference: str, default: Any = None) -> Any:
        """Get user preference."""
        if not _check_db_availability():
            return default
        
        try:
            pref = UserPreference.objects.get(session_id=session_id)
            return pref.preferences.get(preference, default)
        except UserPreference.DoesNotExist:
            return default
        except Exception as e:
            logger.warning(f"Could not retrieve user preference from database: {str(e)}")
            return default
    
    def get_memory_stats(self, session_id: Optional[str] = None) -> Dict[str, Any]:
        """Get statistics about stored memories."""
        if not _check_db_availability():
            return {'error': 'Database not available'}
        
        query = MemoryEntry.objects.all()
        
        if session_id:
            query = query.filter(session_id=session_id)
        
        # Exclude expired
        query = query.filter(
            Q(expires_at__isnull=True) | Q(expires_at__gte=timezone.now())
        )
        
        total_entries = query.count()
        type_counts = {}
        
        for entry_type, _ in MemoryEntry.MEMORY_TYPES:
            type_counts[entry_type] = query.filter(entry_type=entry_type).count()
        
        stats = {
            'total_entries': total_entries,
            'type_distribution': type_counts,
            'max_size': self.max_memory_size,
            'current_size': total_entries
        }
        
        # Add vector store stats if available
        if self.vector_store:
            try:
                vector_stats = self.vector_store.get_collection_stats()
                stats['vector_store'] = vector_stats
            except Exception:
                pass
        
        return stats


# Global memory manager instance
_global_memory_manager = None

def get_memory_manager() -> MemoryManager:
    """Get or create global memory manager instance."""
    global _global_memory_manager
    if _global_memory_manager is None:
        _global_memory_manager = MemoryManager()
    return _global_memory_manager

