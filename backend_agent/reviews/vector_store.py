"""
Vector Store using ChromaDB for semantic similarity search
"""

import logging
import os
from typing import List, Dict, Any, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

try:
    import chromadb
    from chromadb.config import Settings
    CHROMADB_AVAILABLE = True
except ImportError:
    CHROMADB_AVAILABLE = False
    chromadb = None
    Settings = None


class VectorStore:
    """
    Manages vector embeddings using ChromaDB for similarity search.
    """
    
    def __init__(self, persist_directory: str = None):
        """
        Initialize ChromaDB vector store.
        
        Args:
            persist_directory: Directory to persist ChromaDB data
        """
        if not CHROMADB_AVAILABLE:
            raise ImportError(
                "ChromaDB is not installed. Install it with: pip install chromadb"
            )
        
        # Check for onnxruntime (required by ChromaDB for embeddings)
        try:
            import onnxruntime
        except ImportError:
            raise ImportError(
                "onnxruntime is required for ChromaDB embeddings. "
                "Install it with: pip install onnxruntime"
            )
        
        # Default to backend_agent/chroma_db directory
        if persist_directory is None:
            base_dir = Path(__file__).parent.parent
            persist_directory = str(base_dir / "chroma_db")
        
        os.makedirs(persist_directory, exist_ok=True)
        
        self.client = chromadb.PersistentClient(
            path=persist_directory,
            settings=Settings(
                anonymized_telemetry=False,
                allow_reset=True
            )
        )
        
        # Collection for memory entries
        self.collection = self.client.get_or_create_collection(
            name="memory_entries",
            metadata={"description": "Memory entries for agentic processing"}
        )
        
        logger.info(f"Vector store initialized at {persist_directory}")
    
    def add(
        self,
        text: str,
        metadata: Dict[str, Any],
        embedding_id: Optional[str] = None
    ) -> str:
        """
        Add text to vector store.
        
        Args:
            text: Text to embed
            metadata: Metadata dictionary (must contain 'memory_entry_id' for linking)
            embedding_id: Optional ID, if None will be generated
            
        Returns:
            Embedding ID
        """
        import uuid
        
        if embedding_id is None:
            embedding_id = str(uuid.uuid4())
        
        # ChromaDB will automatically generate embeddings
        # We just need to provide the text and metadata
        try:
            self.collection.add(
                ids=[embedding_id],
                documents=[text],
                metadatas=[metadata]
            )
            logger.info(f"Added vector embedding: {embedding_id} with text length: {len(text)}")
            # Verify it was added
            count = self.collection.count()
            logger.debug(f"Collection count after add: {count}")
            return embedding_id
        except Exception as e:
            logger.error(f"Error in ChromaDB add() for embedding_id {embedding_id}: {str(e)}")
            raise
    
    def search(
        self,
        query_text: str,
        n_results: int = 5,
        filter_dict: Optional[Dict[str, Any]] = None
    ) -> List[Dict[str, Any]]:
        """
        Search for similar entries using semantic similarity.
        
        Args:
            query_text: Text to search for
            n_results: Number of results to return
            filter_dict: Optional metadata filters (e.g., {'session_id': 'xxx', 'entry_type': 'feedback'})
            
        Returns:
            List of results with 'id', 'distance', 'metadata', 'document'
        """
        # Convert filter_dict to ChromaDB where clause format
        where_clause = None
        if filter_dict:
            if len(filter_dict) == 1:
                # Single condition: use $eq operator
                key, value = next(iter(filter_dict.items()))
                where_clause = {key: {"$eq": value}}
            elif len(filter_dict) > 1:
                # Multiple conditions: use $and operator
                conditions = [{k: {"$eq": v}} for k, v in filter_dict.items()]
                where_clause = {"$and": conditions}
        
        results = self.collection.query(
            query_texts=[query_text],
            n_results=n_results,
            where=where_clause
        )
        
        # Format results
        formatted_results = []
        if results['ids'] and len(results['ids'][0]) > 0:
            for i in range(len(results['ids'][0])):
                formatted_results.append({
                    'embedding_id': results['ids'][0][i],
                    'distance': results['distances'][0][i] if results['distances'] else None,
                    'metadata': results['metadatas'][0][i] if results['metadatas'] else {},
                    'document': results['documents'][0][i] if results['documents'] else None
                })
        
        return formatted_results
    
    def delete(self, embedding_id: str) -> bool:
        """
        Delete an embedding by ID.
        
        Args:
            embedding_id: ID of embedding to delete
            
        Returns:
            True if deleted, False otherwise
        """
        try:
            self.collection.delete(ids=[embedding_id])
            logger.debug(f"Deleted vector embedding: {embedding_id}")
            return True
        except Exception as e:
            logger.error(f"Error deleting vector embedding {embedding_id}: {str(e)}")
            return False
    
    def delete_by_metadata(self, filter_dict: Dict[str, Any]) -> int:
        """
        Delete embeddings matching metadata filter.
        
        Args:
            filter_dict: Metadata filter (e.g., {'session_id': 'xxx'})
            
        Returns:
            Number of entries deleted
        """
        try:
            # Convert filter_dict to ChromaDB where clause format
            if len(filter_dict) == 1:
                key, value = next(iter(filter_dict.items()))
                where_clause = {key: {"$eq": value}}
            elif len(filter_dict) > 1:
                conditions = [{k: {"$eq": v}} for k, v in filter_dict.items()]
                where_clause = {"$and": conditions}
            else:
                where_clause = None
            
            # Get all matching IDs first
            results = self.collection.get(where=where_clause if where_clause else None)
            if results['ids']:
                self.collection.delete(ids=results['ids'])
                deleted_count = len(results['ids'])
                logger.info(f"Deleted {deleted_count} vector embeddings")
                return deleted_count
            return 0
        except Exception as e:
            logger.error(f"Error deleting by metadata: {str(e)}")
            return 0
    
    def get_all_embeddings(self, limit: Optional[int] = None) -> Dict[str, Any]:
        """Get all embeddings from the collection."""
        try:
            result = self.collection.get(limit=limit, include=['metadatas', 'documents'])
            
            # Handle GetResult object (which might be dict-like or object-like)
            if hasattr(result, 'ids'):
                # GetResult object with attributes
                ids = list(result.ids) if result.ids else []
                documents = list(result.documents) if result.documents else []
                metadatas = list(result.metadatas) if result.metadatas else []
            elif isinstance(result, dict):
                # Dictionary format
                ids = result.get('ids', [])
                documents = result.get('documents', [])
                metadatas = result.get('metadatas', [])
            else:
                # Try to convert
                ids = list(getattr(result, 'ids', []))
                documents = list(getattr(result, 'documents', []))
                metadatas = list(getattr(result, 'metadatas', []))
            
            # ChromaDB sometimes returns nested lists - flatten if needed
            if ids and isinstance(ids[0], list):
                ids = ids[0]
            if documents and isinstance(documents[0], list):
                documents = documents[0]
            if metadatas and isinstance(metadatas[0], list):
                metadatas = metadatas[0]
            
            logger.debug(f"get_all_embeddings returned {len(ids)} ids")
            
            return {
                'ids': ids,
                'documents': documents,
                'metadatas': metadatas
            }
        except Exception as e:
            logger.error(f"Error getting all embeddings: {str(e)}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return {'ids': [], 'documents': [], 'metadatas': []}
    
    def get_collection_stats(self) -> Dict[str, Any]:
        """Get statistics about the collection."""
        try:
            count = self.collection.count()
            logger.debug(f"ChromaDB collection 'memory_entries' has {count} vectors")
            return {
                'total_vectors': count,
                'collection_name': 'memory_entries'
            }
        except Exception as e:
            logger.error(f"Error getting collection stats: {str(e)}")
            return {
                'total_vectors': 0,
                'collection_name': 'memory_entries',
                'error': str(e)
            }


# Global vector store instance
_vector_store = None

def get_vector_store() -> Optional[VectorStore]:
    """Get or create global vector store instance."""
    global _vector_store
    
    # If already initialized and failed, don't retry (to avoid spam)
    if _vector_store is not None:
        return _vector_store
    
    if not CHROMADB_AVAILABLE:
        logger.warning("ChromaDB is not installed. Install with: pip install chromadb")
        return None
    
    try:
        _vector_store = VectorStore()
        logger.info("Vector store initialized successfully")
        return _vector_store
    except ImportError as e:
        logger.error(f"Vector store dependencies not available: {str(e)}")
        logger.error("Vector similarity search will be disabled. Install: pip install chromadb onnxruntime")
        # Don't set _vector_store to a sentinel value, allow retry
        return None
    except Exception as e:
        logger.error(f"Could not initialize vector store: {str(e)}")
        import traceback
        logger.error(f"Vector store initialization traceback: {traceback.format_exc()}")
        # Don't set _vector_store to a sentinel value, allow retry
        return None

