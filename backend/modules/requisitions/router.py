import json
import asyncio
from datetime import datetime, timedelta
from typing import List, Optional, AsyncGenerator
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select, col
from core.database import get_session
from core.auth import get_current_user
from core.llm import llm_client
from core.vectorstore import vector_store
from models.requisition import (
    Requisition, RequisitionCreate, RequisitionUpdate, 
    RequisitionResponse, RequisitionStatus, RequisitionCategory
)
from models.user import User

router = APIRouter(prefix="/requisitions", tags=["requisitions"])

async def _embed_requisition(req: Requisition):
    """Helper to embed a requisition into ChromaDB for pattern learning."""
    try:
        text = (
            f"Equipment: {req.equipment_tag}\n"
            f"Category: {req.category}\n"
            f"Priority: {req.priority}\n"
            f"Department: {req.department}\n"
            f"Issue: {req.title}\n"
            f"Description: {req.description}\n"
            f"Resolution: {req.resolution_notes}"
        )
        
        metadata = {
            "requisition_id": req.id,
            "equipment_tag": req.equipment_tag,
            "category": req.category.value if hasattr(req.category, 'value') else str(req.category),
            "status": req.status.value if hasattr(req.status, 'value') else str(req.status),
            "priority": req.priority.value if hasattr(req.priority, 'value') else str(req.priority),
            "resolved_at": req.resolved_at.isoformat() if req.resolved_at else "",
            "created_at": req.created_at.isoformat() if req.created_at else ""
        }
        
        embedding = await llm_client.get_embeddings(text)
        
        vector_store.upsert_chunks("requisitions", [{
            "id": f"req-{req.id}",
            "text": text,
            "embedding": embedding,
            "metadata": metadata
        }])
    except Exception as e:
        print(f"Error embedding requisition {req.id}: {e}")

@router.post("/", response_model=RequisitionResponse)
async def create_requisition(
    requisition: RequisitionCreate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_requisition = Requisition.from_orm(requisition)
    session.add(db_requisition)
    session.commit()
    session.refresh(db_requisition)
    
    # Background task to embed requisition
    asyncio.create_task(_embed_requisition(db_requisition))
    
    return db_requisition

@router.get("/", response_model=List[RequisitionResponse])
async def list_requisitions(
    status: Optional[RequisitionStatus] = None,
    category: Optional[RequisitionCategory] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(Requisition)
    if status:
        statement = statement.where(Requisition.status == status)
    if category:
        statement = statement.where(Requisition.category == category)
    
    statement = statement.order_by(col(Requisition.created_at).desc())
    results = session.exec(statement).all()
    return results

@router.post("/embed-all")
async def embed_all_requisitions(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    statement = select(Requisition)
    requisitions = session.exec(statement).all()

    embedded = 0
    errors = 0

    for req in requisitions:
        try:
            await _embed_requisition(req)
            embedded += 1
        except Exception:
            errors += 1

    return {"embedded": embedded, "errors": errors}

@router.get("/insights")
async def get_insights(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    ninety_days_ago = datetime.utcnow() - timedelta(days=90)
    statement = select(Requisition).where(Requisition.created_at >= ninety_days_ago)
    requisitions = session.exec(statement).all()

    return StreamingResponse(generate_insights(requisitions), media_type='text/event-stream')

@router.get("/{id}/similar")
async def get_similar_requisitions(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    requisition = session.get(Requisition, id)
    if not requisition:
        raise HTTPException(status_code=404, detail="Requisition not found")
    
    try:
        query_text = f"{requisition.title} {requisition.description} {requisition.equipment_tag}"
        embedding = await llm_client.get_embeddings(query_text)
        
        results = vector_store.query_collection("requisitions", embedding, n_results=6)
        
        # Filter out the requisition itself and take top 3
        similar = []
        for res in results:
            metadata = res["metadata"]
            if int(metadata["requisition_id"]) == requisition.id:
                continue
            
            similar.append({
                "id": int(metadata["requisition_id"]),
                "title": res["text"].split("\nIssue: ")[1].split("\nDescription: ")[0] if "\nIssue: " in res["text"] else "Unknown",
                "equipment_tag": metadata["equipment_tag"],
                "category": metadata["category"],
                "status": metadata["status"],
                "resolution_notes": res["text"].split("\nResolution: ")[1] if "\nResolution: " in res["text"] else "",
                "resolved_at": metadata["resolved_at"] or None,
                "similarity_score": round(1 - res["distance"], 3)
            })
            
            if len(similar) >= 3:
                break
                
        return similar
    except Exception as e:
        print(f"Error finding similar requisitions: {e}")
        return []

@router.get("/{id}", response_model=RequisitionResponse)
async def get_requisition(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    requisition = session.get(Requisition, id)
    if not requisition:
        raise HTTPException(status_code=404, detail="Requisition not found")
    return requisition

@router.patch("/{id}", response_model=RequisitionResponse)
async def update_requisition(
    id: int,
    update_data: RequisitionUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_requisition = session.get(Requisition, id)
    if not db_requisition:
        raise HTTPException(status_code=404, detail="Requisition not found")
    
    data = update_data.dict(exclude_unset=True)
    for key, value in data.items():
        setattr(db_requisition, key, value)
    
    db_requisition.updated_at = datetime.utcnow()
    
    if update_data.status == RequisitionStatus.RESOLVED:
        db_requisition.resolved_at = datetime.utcnow()
    
    session.add(db_requisition)
    session.commit()
    session.refresh(db_requisition)
    
    # Update embedding in background
    asyncio.create_task(_embed_requisition(db_requisition))
    
    return db_requisition

@router.delete("/{id}")
async def delete_requisition(
    id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    requisition = session.get(Requisition, id)
    if not requisition:
        raise HTTPException(status_code=404, detail="Requisition not found")
    
    # Remove from ChromaDB
    try:
        vector_store.delete_by_metadata("requisitions", {"requisition_id": id})
    except Exception as e:
        print(f"Error deleting requisition {id} from vector store: {e}")
    
    session.delete(requisition)
    session.commit()
    return {"ok": True}

async def generate_insights(requisitions: List[Requisition]) -> AsyncGenerator[str, None]:
    # Group by equipment_tag
    equipment_stats = {}
    critical_open = []
    
    for req in requisitions:
        if req.equipment_tag:
            tag = req.equipment_tag
            if tag not in equipment_stats:
                equipment_stats[tag] = {"count": 0, "titles": []}
            equipment_stats[tag]["count"] += 1
            if len(equipment_stats[tag]["titles"]) < 3:
                equipment_stats[tag]["titles"].append(req.title)
        
        if req.priority == "critical" and req.status != RequisitionStatus.RESOLVED:
            critical_open.append(f"{req.title} ({req.equipment_tag or 'No Tag'})")

    # Filter for tags with 3+ appearances
    frequent_issues = {tag: stats for tag, stats in equipment_stats.items() if stats["count"] >= 3}
    
    if not frequent_issues and not critical_open:
        yield f"data: {json.dumps({'chunk': 'No significant patterns or critical open items detected in the last 90 days.'})}\n\n"
        yield f"data: {json.dumps({'done': True})}\n\n"
        return

    stats_text = ""
    for tag, stats in frequent_issues.items():
        # Get resolution history from ChromaDB
        resolution_history = ""
        try:
            tag_embedding = await llm_client.get_embeddings(tag)
            history_results = vector_store.query_collection("requisitions", tag_embedding, n_results=10)
            resolutions = []
            for res in history_results:
                if res["metadata"].get("status") == "resolved" and res["metadata"].get("equipment_tag") == tag:
                    # Extract resolution notes from text
                    if "\nResolution: " in res["text"]:
                        notes = res["text"].split("\nResolution: ")[1].strip()
                        if notes and notes not in resolutions:
                            resolutions.append(notes)
            
            if resolutions:
                resolution_history = "\n  Resolution history:\n  - " + "\n  - ".join(resolutions[:5])
        except Exception as e:
            print(f"Error fetching resolution history for {tag}: {e}")

        stats_text += f"- {tag}: {stats['count']} requests. Recent: {', '.join(stats['titles'])}{resolution_history}\n"

    critical_text = "\nCritical items still open:\n" + "\n".join([f"- {item}" for item in critical_open]) if critical_open else ""

    prompt = f"""You are an AI assistant for a manufacturing plant. Analyze these equipment requisition patterns and identify inventory risks. For each piece of equipment with multiple repair requests, explain what it means and what the plant should consider stocking. Be concise and actionable.

Equipment repair frequency (last 90 days):
{stats_text}
{critical_text}
"""

    messages = [
        {"role": "system", "content": "You are an expert manufacturing consultant."},
        {"role": "user", "content": prompt}
    ]

    async for chunk in llm_client.stream_chat(messages):
        if chunk:
            yield f"data: {json.dumps({'chunk': chunk})}\n\n"

    yield f"data: {json.dumps({'done': True})}\n\n"

