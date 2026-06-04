from typing import Optional
from enum import Enum
from sqlmodel import SQLModel, Field
from datetime import datetime

class CaptureMethod(str, Enum):
    VOICE = "voice"
    TEXT = "text"

class KnowledgeStatus(str, Enum):
    PROCESSING = "processing"
    READY = "ready"
    ERROR = "error"

class KnowledgeEntryBase(SQLModel):
    source_person: str
    capture_method: CaptureMethod
    topic: str = ""
    machine_id: Optional[int] = Field(default=None, foreign_key="machine.id")
    material: str = ""
    raw_transcript: str = ""
    chunk_count: int = 0
    status: KnowledgeStatus = KnowledgeStatus.PROCESSING

class KnowledgeEntry(KnowledgeEntryBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    captured_at: datetime = Field(default_factory=datetime.utcnow)

class KnowledgeEntryCreate(KnowledgeEntryBase):
    pass

class KnowledgeEntryResponse(KnowledgeEntryBase):
    id: int
    captured_at: datetime
