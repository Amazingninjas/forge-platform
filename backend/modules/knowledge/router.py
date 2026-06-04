import os
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select
from core.database import get_session
from core.auth import get_current_user
from core.config import get_settings
from core.vectorstore import vector_store
from models.knowledge import KnowledgeEntry, KnowledgeEntryCreate, KnowledgeEntryResponse, KnowledgeStatus, CaptureMethod
from models.user import User
from .capture import transcribe_audio, ingest_knowledge_entry
from .service import answer_knowledge_query

router = APIRouter(prefix="/knowledge", tags=["knowledge"])
settings = get_settings()

@router.post("/capture/voice", response_model=KnowledgeEntryResponse)
async def capture_voice(
    source_person: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    if not os.path.exists(settings.uploads_dir):
        os.makedirs(settings.uploads_dir, exist_ok=True)
    
    file_path = os.path.join(settings.uploads_dir, file.filename)
    with open(file_path, "wb") as f:
        f.write(await file.read())

    db_entry = KnowledgeEntry(
        source_person=source_person,
        capture_method=CaptureMethod.VOICE,
        status=KnowledgeStatus.PROCESSING
    )
    session.add(db_entry)
    session.commit()
    session.refresh(db_entry)

    async def do_voice_ingest(entry_id: int, file_path: str):
        from core.database import engine
        from sqlmodel import Session as SyncSession
        transcript = transcribe_audio(file_path)
        with SyncSession(engine) as bg_session:
            bg_entry = bg_session.get(KnowledgeEntry, entry_id)
            if bg_entry:
                await ingest_knowledge_entry(bg_entry, transcript, bg_session)

    background_tasks.add_task(do_voice_ingest, db_entry.id, file_path)
    return db_entry

@router.post("/capture/text", response_model=KnowledgeEntryResponse)
async def capture_text(
    body: dict,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    source_person = body.get('source_person')
    content = body.get('content')
    if not source_person or not content:
        raise HTTPException(status_code=400, detail="source_person and content are required")

    db_entry = KnowledgeEntry(
        source_person=source_person,
        capture_method=CaptureMethod.TEXT,
        topic=body.get('topic', ''),
        material=body.get('material', ''),
        status=KnowledgeStatus.PROCESSING
    )
    session.add(db_entry)
    session.commit()
    session.refresh(db_entry)

    async def do_text_ingest(entry_id: int, text_content: str):
        from core.database import engine
        from sqlmodel import Session as SyncSession
        with SyncSession(engine) as bg_session:
            bg_entry = bg_session.get(KnowledgeEntry, entry_id)
            if bg_entry:
                await ingest_knowledge_entry(bg_entry, text_content, bg_session)

    background_tasks.add_task(do_text_ingest, db_entry.id, content)
    return db_entry

@router.get("/entries", response_model=List[KnowledgeEntryResponse])
async def get_entries(
    source_person: Optional[str] = None,
    topic: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(KnowledgeEntry)
    if source_person:
        statement = statement.where(KnowledgeEntry.source_person == source_person)
    if topic:
        statement = statement.where(KnowledgeEntry.topic.contains(topic))
    
    statement = statement.order_by(KnowledgeEntry.captured_at.desc())
    results = session.exec(statement).all()
    return results

@router.delete("/entries/{id}")
async def delete_entry(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    entry = session.get(KnowledgeEntry, id)
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    
    try:
        vector_store.delete_by_metadata('knowledge_base', {'entry_id': entry.id})
    except Exception as e:
        # Log error but continue with DB deletion
        print(f"Error deleting from vector store: {e}")

    session.delete(entry)
    session.commit()
    return {"ok": True}

@router.post("/embed-all")
async def embed_all_knowledge(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    from core.database import engine
    from sqlmodel import Session as SyncSession
    entries = session.exec(select(KnowledgeEntry)).all()
    embedded = 0
    errors = 0
    for entry in entries:
        if not entry.raw_transcript:
            continue
        try:
            with SyncSession(engine) as bg_session:
                bg_entry = bg_session.get(KnowledgeEntry, entry.id)
                await ingest_knowledge_entry(bg_entry, bg_entry.raw_transcript, bg_session)
            embedded += 1
        except Exception as e:
            print(f"Error embedding knowledge entry {entry.id}: {e}")
            errors += 1
    return {"embedded": embedded, "errors": errors}

@router.post("/query")
async def query_knowledge(
    body: dict,
    current_user: User = Depends(get_current_user)
):
    question = body.get('question')
    if not question:
        raise HTTPException(status_code=400, detail="question is required")
    
    return StreamingResponse(answer_knowledge_query(question), media_type='text/event-stream')
