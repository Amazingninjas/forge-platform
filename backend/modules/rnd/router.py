from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks, Query
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select
from typing import List
import os
import shutil

from core.database import get_session
from core.auth import get_current_user
from core.config import get_settings
from core.vectorstore import vector_store
from models.user import User
from models.document import Document, DocumentResponse, DocType, DocStatus
from .ingest import ingest_document
from .service import answer_rnd_query

router = APIRouter(prefix='/rnd', tags=['rnd'])
settings = get_settings()

@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    background_tasks: BackgroundTasks,
    doc_type: DocType = Query(...),
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    if not os.path.exists(settings.uploads_dir):
        os.makedirs(settings.uploads_dir, exist_ok=True)
        
    file_path = os.path.join(settings.uploads_dir, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    db_doc = Document(
        filename=file.filename,
        file_path=file_path,
        doc_type=doc_type,
        uploaded_by=current_user.id,
        status=DocStatus.PROCESSING,
        chunk_count=0
    )
    session.add(db_doc)
    session.commit()
    session.refresh(db_doc)
    
    background_tasks.add_task(ingest_document, db_doc, session)
    
    return db_doc

@router.get("/documents", response_model=List[DocumentResponse])
async def list_documents(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(Document).order_by(Document.uploaded_at.desc())
    return session.exec(statement).all()

@router.delete("/documents/{id}")
async def delete_document(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    doc = session.get(Document, id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Try to delete from chroma
    try:
        vector_store.delete_by_metadata('rnd_documents', {'doc_id': doc.id})
    except Exception as e:
        print(f"Error deleting from Chroma: {e}")
    
    # Try to delete file
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception as e:
            print(f"Error deleting file: {e}")
        
    session.delete(doc)
    session.commit()
    return {"ok": True}

@router.post("/query")
async def query_rnd(
    body: dict,
    current_user: User = Depends(get_current_user)
):
    question = body.get('question')
    if not question:
        raise HTTPException(status_code=400, detail="No question provided")
        
    return StreamingResponse(
        answer_rnd_query(question),
        media_type='text/event-stream'
    )
