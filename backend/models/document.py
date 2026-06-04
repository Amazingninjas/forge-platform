from typing import Optional
from enum import Enum
from sqlmodel import SQLModel, Field
from datetime import datetime

class DocType(str, Enum):
    RND = "rnd"
    RCA = "rca"

class DocStatus(str, Enum):
    PROCESSING = "processing"
    READY = "ready"
    ERROR = "error"

class DocumentBase(SQLModel):
    filename: str
    file_path: str
    doc_type: DocType
    chunk_count: int = 0
    uploaded_by: int = Field(foreign_key="user.id")
    status: DocStatus = DocStatus.PROCESSING

class Document(DocumentBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)

class DocumentResponse(DocumentBase):
    id: int
    uploaded_at: datetime
