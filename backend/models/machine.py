from typing import Optional
from enum import Enum
from sqlmodel import SQLModel, Field
from datetime import datetime

class MachineType(str, Enum):
    COATER = "coater"
    LAMINATOR = "laminator"
    SLITTER = "slitter"

class MachineBase(SQLModel):
    name: str
    type: MachineType
    hours_per_shift: float = 10.0
    changeover_minutes: int = 30
    feet_per_min: float = 100.0
    max_width_inches: float = 60.0
    notes: str = ""
    is_active: bool = True

class Machine(MachineBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MachineCreate(MachineBase):
    pass

class MachineUpdate(SQLModel):
    name: Optional[str] = None
    type: Optional[MachineType] = None
    hours_per_shift: Optional[float] = None
    changeover_minutes: Optional[int] = None
    feet_per_min: Optional[float] = None
    max_width_inches: Optional[float] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

class MachineResponse(MachineBase):
    id: int
    created_at: datetime
