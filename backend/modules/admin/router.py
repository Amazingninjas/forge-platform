from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from typing import List
from core.database import get_session
from core.auth import get_current_user, get_password_hash
from core.llm import llm_client
from core.vectorstore import vector_store
from core.config import get_settings
from models.user import User, UserResponse, UserCreate
from models.machine import Machine, MachineCreate, MachineResponse, MachineUpdate

router = APIRouter(prefix="/admin", tags=["admin"])
settings = get_settings()

def check_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required")
    return current_user

# Machine Management
@router.get("/machines", response_model=List[MachineResponse])
async def list_machines(session: Session = Depends(get_session), _ = Depends(check_admin)):
    return session.exec(select(Machine)).all()

@router.post("/machines", response_model=MachineResponse)
async def create_machine(machine: MachineCreate, session: Session = Depends(get_session), _ = Depends(check_admin)):
    db_machine = Machine.model_validate(machine)
    session.add(db_machine)
    session.commit()
    session.refresh(db_machine)
    return db_machine

@router.get("/machines/{id}", response_model=MachineResponse)
async def get_machine(id: int, session: Session = Depends(get_session), _ = Depends(check_admin)):
    machine = session.get(Machine, id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    return machine

@router.put("/machines/{id}", response_model=MachineResponse)
async def update_machine(id: int, machine_update: MachineUpdate, session: Session = Depends(get_session), _ = Depends(check_admin)):
    db_machine = session.get(Machine, id)
    if not db_machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    
    update_data = machine_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_machine, key, value)
    
    session.add(db_machine)
    session.commit()
    session.refresh(db_machine)
    return db_machine

@router.delete("/machines/{id}")
async def delete_machine(id: int, session: Session = Depends(get_session), _ = Depends(check_admin)):
    machine = session.get(Machine, id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    session.delete(machine)
    session.commit()
    return {"ok": True}

# User Management
@router.get("/users", response_model=List[UserResponse])
async def list_users(session: Session = Depends(get_session), _ = Depends(check_admin)):
    return session.exec(select(User)).all()

@router.post("/users", response_model=UserResponse)
async def create_user(user: UserCreate, session: Session = Depends(get_session), _ = Depends(check_admin)):
    db_user = User(
        username=user.username,
        role=user.role,
        password_hash=get_password_hash(user.password)
    )
    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user

@router.get("/status")
async def get_system_status(_ = Depends(check_admin)):
    return {
        "ollama": await llm_client.health_check(),
        "chromadb": vector_store.health_check(),
        "model": settings.ollama_model,
        "db_path": settings.database_url
    }
