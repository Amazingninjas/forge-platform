import os
import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, Form
from sqlmodel import Session, select
from core.database import get_session
from core.auth import get_current_user
from core.config import get_settings
from models.scheduler_kb import (
    SchedulerMaterial, SchedulerMaterialCreate, SchedulerMaterialResponse,
    CoatingRule, CoatingRuleCreate, CoatingRuleResponse,
    SchedulerKBSession, SchedulerKBSessionCreate, SchedulerKBSessionResponse,
    SessionStatus
)
from models.user import User
from .extract import transcribe_audio, ingest_kb_session

router = APIRouter(prefix="/scheduler-kb", tags=["scheduler-kb"])
settings = get_settings()

@router.post("/sessions/text", response_model=SchedulerKBSessionResponse)
async def create_text_session(
    body: dict,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    source_person = body.get('source_person', 'Ben')
    content = body.get('content')
    if not content:
        raise HTTPException(status_code=400, detail="content is required")

    db_session_obj = SchedulerKBSession(
        source_person=source_person,
        raw_text=content,
        status=SessionStatus.PROCESSING
    )
    session.add(db_session_obj)
    session.commit()
    session.refresh(db_session_obj)

    async def do_ingest(session_id: int, text_content: str):
        from core.database import engine
        from sqlmodel import Session as SyncSession
        with SyncSession(engine) as bg_session:
            bg_session_obj = bg_session.get(SchedulerKBSession, session_id)
            if bg_session_obj:
                await ingest_kb_session(bg_session_obj, text_content, bg_session)

    background_tasks.add_task(do_ingest, db_session_obj.id, content)
    return db_session_obj

@router.post("/sessions/voice", response_model=SchedulerKBSessionResponse)
async def create_voice_session(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    source_person: str = Form("Ben"),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    if not os.path.exists(settings.uploads_dir):
        os.makedirs(settings.uploads_dir, exist_ok=True)
    
    file_path = os.path.join(settings.uploads_dir, file.filename)
    with open(file_path, "wb") as f:
        f.write(await file.read())

    db_session_obj = SchedulerKBSession(
        source_person=source_person,
        status=SessionStatus.PROCESSING
    )
    session.add(db_session_obj)
    session.commit()
    session.refresh(db_session_obj)

    async def do_voice_ingest(session_id: int, file_path: str):
        from core.database import engine
        from sqlmodel import Session as SyncSession
        transcript = transcribe_audio(file_path)
        with SyncSession(engine) as bg_session:
            bg_session_obj = bg_session.get(SchedulerKBSession, session_id)
            if bg_session_obj:
                await ingest_kb_session(bg_session_obj, transcript, bg_session)

    background_tasks.add_task(do_voice_ingest, db_session_obj.id, file_path)
    return db_session_obj

@router.get("/sessions", response_model=List[SchedulerKBSessionResponse])
async def get_sessions(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(SchedulerKBSession).order_by(SchedulerKBSession.created_at.desc())
    return session.exec(statement).all()

@router.get("/materials", response_model=List[SchedulerMaterialResponse])
async def get_materials(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    materials = session.exec(select(SchedulerMaterial)).all()
    return [SchedulerMaterialResponse.from_orm(m) for m in materials]

@router.post("/materials", response_model=SchedulerMaterialResponse)
async def create_material(
    m: SchedulerMaterialCreate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_m = SchedulerMaterial.from_orm(m)
    session.add(db_m)
    session.commit()
    session.refresh(db_m)
    return SchedulerMaterialResponse.from_orm(db_m)

@router.patch("/materials/{id}", response_model=SchedulerMaterialResponse)
async def update_material(
    id: int,
    data: dict,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_m = session.get(SchedulerMaterial, id)
    if not db_m:
        raise HTTPException(status_code=404, detail="Material not found")
    
    for key, value in data.items():
        if key == "aliases" and isinstance(value, list):
            setattr(db_m, key, json.dumps(value))
        else:
            setattr(db_m, key, value)
            
    session.add(db_m)
    session.commit()
    session.refresh(db_m)
    return SchedulerMaterialResponse.from_orm(db_m)

@router.delete("/materials/{id}")
async def delete_material(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_m = session.get(SchedulerMaterial, id)
    if not db_m:
        raise HTTPException(status_code=404, detail="Material not found")
    session.delete(db_m)
    session.commit()
    return {"ok": True}

@router.get("/rules", response_model=List[CoatingRuleResponse])
async def get_rules(
    approved_only: bool = False,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(CoatingRule)
    if approved_only:
        statement = statement.where(CoatingRule.approved == True)
    return session.exec(statement).all()

@router.patch("/rules/{id}/approve", response_model=CoatingRuleResponse)
async def approve_rule(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_rule = session.get(CoatingRule, id)
    if not db_rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    db_rule.approved = True
    session.add(db_rule)
    session.commit()
    session.refresh(db_rule)
    return db_rule

@router.patch("/rules/{id}", response_model=CoatingRuleResponse)
async def update_rule(
    id: int,
    data: dict,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_rule = session.get(CoatingRule, id)
    if not db_rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    
    for key, value in data.items():
        setattr(db_rule, key, value)
        
    session.add(db_rule)
    session.commit()
    session.refresh(db_rule)
    return db_rule

@router.delete("/rules/{id}")
async def delete_rule(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_rule = session.get(CoatingRule, id)
    if not db_rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    session.delete(db_rule)
    session.commit()
    return {"ok": True}

@router.get("/matrix")
async def get_matrix(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    materials = session.exec(select(SchedulerMaterial)).all()
    rules = session.exec(select(CoatingRule).where(CoatingRule.approved == True)).all()
    
    coatings = [m.name for m in materials if m.material_type in ("coating", "both")]
    substrates = [m.name for m in materials if m.material_type in ("substrate", "both")]
    
    cells = {}
    for rule in rules:
        key = f"{rule.coating}|{rule.substrate}"
        cells[key] = {
            "can_coat": rule.can_coat,
            "conditions": rule.conditions,
            "approved": rule.approved
        }
        
    return {
        "materials": coatings,
        "substrates": substrates,
        "cells": cells
    }
