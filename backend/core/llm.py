import httpx
import json
from typing import AsyncGenerator, Optional, List, Dict
from .config import get_settings

settings = get_settings()

class OllamaClient:
    def __init__(self):
        self.base_url = f"http://{settings.ollama_host}:{settings.ollama_port}"

    async def chat_completion(self, messages: List[Dict], model: Optional[str] = None) -> str:
        model = model or settings.ollama_model
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{self.base_url}/api/chat",
                json={
                    "model": model,
                    "messages": messages,
                    "stream": False
                }
            )
            response.raise_for_status()
            return response.json()["message"]["content"]

    async def stream_chat(self, messages: List[Dict], model: Optional[str] = None) -> AsyncGenerator[str, None]:
        model = model or settings.ollama_model
        async with httpx.AsyncClient(timeout=60.0) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/api/chat",
                json={
                    "model": model,
                    "messages": messages,
                    "stream": True
                }
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line:
                        chunk = json.loads(line)
                        if "message" in chunk and "content" in chunk["message"]:
                            yield chunk["message"]["content"]
                        if chunk.get("done"):
                            break

    async def get_embeddings(self, text: str, model: Optional[str] = None) -> List[float]:
        model = model or settings.ollama_embed_model
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{self.base_url}/api/embeddings",
                json={
                    "model": model,
                    "prompt": text
                }
            )
            response.raise_for_status()
            return response.json()["embedding"]

    async def health_check(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=2.0) as client:
                response = await client.get(f"{self.base_url}/api/tags")
                return response.status_code == 200
        except Exception:
            return False

llm_client = OllamaClient()
