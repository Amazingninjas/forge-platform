from typing import List, Optional
from sqlmodel import SQLModel, Field, JSON
from datetime import datetime
from enum import Enum
import json

class SessionStatus(str, Enum):
    PROCESSING = "processing"
    READY = "ready"
    ERROR = "error"

class SchedulerMaterialBase(SQLModel):
    name: str = Field(index=True, unique=True)
    aliases: str = Field(default="[]")  # Stored as JSON string
    material_type: str = "coating"  # "coating", "substrate", "both"
    notes: Optional[str] = None

class SchedulerMaterial(SchedulerMaterialBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

class SchedulerMaterialCreate(SchedulerMaterialBase):
    pass

class SchedulerMaterialResponse(SchedulerMaterialBase):
    id: int
    alias_list: List[str] = []

    @classmethod
    def from_orm(cls, obj):
        data = obj.dict()
        try:
            data["alias_list"] = json.loads(obj.aliases)
        except:
            data["alias_list"] = []
        return cls(**data)

class CoatingRuleBase(SQLModel):
    coating: str
    substrate: str
    can_coat: bool = True
    conditions: Optional[str] = None
    notes: Optional[str] = None
    approved: bool = False
    session_id: Optional[int] = Field(default=None, foreign_key="schedulerkbsession.id")

class CoatingRule(CoatingRuleBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

class CoatingRuleCreate(CoatingRuleBase):
    pass

class CoatingRuleResponse(CoatingRuleBase):
    id: int

class SchedulerKBSessionBase(SQLModel):
    source_person: str = "Ben"
    raw_text: str = ""
    status: SessionStatus = SessionStatus.PROCESSING
    rules_extracted: int = 0
    materials_extracted: int = 0

class SchedulerKBSession(SchedulerKBSessionBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

class SchedulerKBSessionCreate(SchedulerKBSessionBase):
    pass

class SchedulerKBSessionResponse(SchedulerKBSessionBase):
    id: int
    created_at: datetime
