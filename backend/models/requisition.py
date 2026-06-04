from typing import Optional
from enum import Enum
from datetime import datetime
from sqlmodel import SQLModel, Field

class RequisitionCategory(str, Enum):
    EQUIPMENT_REPAIR = "equipment_repair"
    SUPPLY_ORDER = "supply_order"
    SAFETY = "safety"
    MAINTENANCE = "maintenance"
    OTHER = "other"

class RequisitionStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"

class RequisitionPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class RequisitionBase(SQLModel):
    title: str
    description: str
    category: RequisitionCategory
    department: str
    equipment_tag: str = ""
    priority: RequisitionPriority = RequisitionPriority.MEDIUM
    status: RequisitionStatus = RequisitionStatus.OPEN
    submitted_by: str
    assigned_to: str = ""
    resolution_notes: str = ""

class Requisition(RequisitionBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    resolved_at: Optional[datetime] = None

class RequisitionCreate(RequisitionBase):
    pass

class RequisitionUpdate(SQLModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[RequisitionCategory] = None
    department: Optional[str] = None
    equipment_tag: Optional[str] = None
    priority: Optional[RequisitionPriority] = None
    status: Optional[RequisitionStatus] = None
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = None
    updated_at: Optional[datetime] = None

class RequisitionResponse(RequisitionBase):
    id: int
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
