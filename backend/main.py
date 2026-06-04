from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from core.database import create_db_and_tables, seed_admin, seed_requisitions, seed_machines, seed_knowledge
from core.vectorstore import vector_store
from core.config import get_settings
from core.llm import llm_client
from modules.auth.router import router as auth_router
from modules.admin.router import router as admin_router
from modules.scheduler.router import router as scheduler_router
from modules.rnd.router import router as rnd_router
from modules.knowledge.router import router as knowledge_router
from modules.requisitions.router import router as requisitions_router
from modules.scheduler_kb.router import router as scheduler_kb_router
import os
from contextlib import asynccontextmanager

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup logic
    # Import model here to ensure it is registered for table creation
    from models.requisition import Requisition
    from models.scheduler_kb import SchedulerMaterial, CoatingRule, SchedulerKBSession
    create_db_and_tables()
    seed_admin()
    seed_requisitions()
    seed_machines()
    seed_knowledge()

    # Init Vector store
    try:
        vector_store.init_collections()
    except Exception as e:
        print(f"Vector store connection failed: {e}")
        
    # Ensure uploads dir exists
    if not os.path.exists(settings.uploads_dir):
        os.makedirs(settings.uploads_dir, exist_ok=True)
        
    yield
    # Shutdown logic (if any)

app = FastAPI(title="Forge AI Platform", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost", "http://localhost:80", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(scheduler_router)
app.include_router(rnd_router)
app.include_router(knowledge_router)
app.include_router(requisitions_router)
app.include_router(scheduler_kb_router)

@app.get("/health")
async def health_check():
    ollama_ok = await llm_client.health_check()
    chroma_ok = vector_store.health_check()
    return {
        "status": "healthy",
        "ollama": ollama_ok,
        "chromadb": chroma_ok
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
