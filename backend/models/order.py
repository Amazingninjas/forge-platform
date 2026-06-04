from typing import Optional, List
from enum import Enum
from sqlmodel import SQLModel, Field, Relationship
from datetime import datetime, date

class OrderStatus(str, Enum):
    PENDING = "pending"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETE = "complete"
    AT_RISK = "at_risk"

class JobStatus(str, Enum):
    PENDING = "pending"
    SCHEDULED = "scheduled"
    COMPLETE = "complete"

class JobType(str, Enum):
    COATING = "coating"
    LAMINATING = "laminating"
    SLITTING = "slitting"

class OrderBase(SQLModel):
    customer: str
    product_spec: str
    master_roll_width_inches: float
    is_laminate_to_liner: bool = False
    due_date: date
    priority: int = 2
    status: OrderStatus = OrderStatus.PENDING
    notes: str = ""

class Order(OrderBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    quantity_msi: float = 0.0  # backend-calculated from slitting plan
    created_at: datetime = Field(default_factory=datetime.utcnow)
    jobs: List["Job"] = Relationship(back_populates="order")
    shipping: Optional["ShippingWindow"] = Relationship(back_populates="order")
    cuts: List["OrderCut"] = Relationship()

class OrderCut(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="order.id")
    cut_width_inches: float
    quantity_feet: float
    quantity_msi: float
    cuts_per_pass: int = 0

class OrderCutCreate(SQLModel):
    cut_width_inches: float
    quantity_feet: float

class OrderCutResponse(SQLModel):
    id: int
    cut_width_inches: float
    quantity_feet: float
    quantity_msi: float
    cuts_per_pass: int

class JobBase(SQLModel):
    order_id: int = Field(foreign_key="order.id")
    machine_id: int = Field(foreign_key="machine.id")
    job_type: JobType
    seq_number: int
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    duration_hours: float
    status: JobStatus = JobStatus.PENDING
    notes: str = ""

class Job(JobBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    order: Order = Relationship(back_populates="jobs")

class ShippingWindowBase(SQLModel):
    order_id: int = Field(foreign_key="order.id", unique=True)
    scheduled_ship_date: date
    carrier: str = ""
    status: str = "pending"

class ShippingWindow(ShippingWindowBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    order: Order = Relationship(back_populates="shipping")

class OrderCreate(OrderBase):
    cuts: List[OrderCutCreate]

class JobResponse(JobBase):
    id: int

class ShippingWindowResponse(ShippingWindowBase):
    id: int

class OrderResponse(OrderBase):
    id: int
    quantity_msi: float
    created_at: datetime
    jobs: List[JobResponse] = []
    shipping: Optional[ShippingWindowResponse] = None
    cuts: List[OrderCutResponse] = []

class ConflictReport(SQLModel):
    order_id: int
    message: str
    severity: str
