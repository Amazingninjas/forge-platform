import chromadb
from chromadb.api.models.Collection import Collection
from typing import List, Dict, Any
from .config import get_settings

settings = get_settings()

class VectorStore:
    def __init__(self):
        self._client = None

    def _get_client(self):
        if self._client is None:
            self._client = chromadb.HttpClient(host=settings.chroma_host, port=settings.chroma_port)
        return self._client

    def init_collections(self):
        client = self._get_client()
        cosine = {"hnsw:space": "cosine"}
        for name in ("rnd_documents", "knowledge_base", "requisitions", "scheduler_context"):
            existing = next((c for c in client.list_collections() if c.name == name), None)
            if existing and existing.metadata != cosine:
                client.delete_collection(name)
                existing = None
            if not existing:
                client.create_collection(name, metadata=cosine)


    def get_collection(self, name: str) -> Collection:
        return self._get_client().get_collection(name)

    def upsert_chunks(self, collection_name: str, chunks: List[Dict[str, Any]]):
        collection = self.get_collection(collection_name)
        ids = [c["id"] for c in chunks]
        texts = [c["text"] for c in chunks]
        embeddings = [c["embedding"] for c in chunks]
        metadatas = [c["metadata"] for c in chunks]

        collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=texts,
            metadatas=metadatas
        )

    def query_collection(self, collection_name: str, query_embedding: List[float], n_results: int = 5) -> List[Dict[str, Any]]:
        collection = self.get_collection(collection_name)
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results
        )

        formatted_results = []
        for i in range(len(results["ids"][0])):
            formatted_results.append({
                "id": results["ids"][0][i],
                "text": results["documents"][0][i],
                "metadata": results["metadatas"][0][i],
                "distance": results["distances"][0][i]
            })
        return formatted_results

    def delete_by_metadata(self, collection_name: str, filter_dict: Dict[str, Any]):
        collection = self.get_collection(collection_name)
        collection.delete(where=filter_dict)

    def health_check(self) -> bool:
        try:
            return self._get_client().heartbeat() is not None
        except Exception:
            return False

vector_store = VectorStore()
