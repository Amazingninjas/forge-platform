from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    secret_key: str
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 480
    database_url: str = "sqlite:////data/forge.db"
    chroma_host: str = "chromadb"
    chroma_port: int = 8000
    ollama_host: str = "ollama"
    ollama_port: int = 11434
    ollama_model: str = "mistral:7b"
    ollama_embed_model: str = "nomic-embed-text"
    admin_username: str = "admin"
    admin_password: str = "forge2024"
    uploads_dir: str = "/data/uploads"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

@lru_cache
def get_settings():
    return Settings()
