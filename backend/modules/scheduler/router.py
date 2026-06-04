from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select
from typing import List
from datetime import datetime
import json
import csv
import io

from core.database import get_session
from core.auth import get_current_user
from models.user import User
from models.order import Order, OrderCreate, OrderResponse, OrderStatus, Job, ShippingWindow, ConflictReport, OrderCut
from .engine import schedule_order, get_schedule_conflicts, calculate_slitting_plan
from .service import explain_conflicts, answer_schedule_query

router = APIRouter(prefix="/scheduler", tags=["scheduler"])

@router.get("/orders", response_model=List[OrderResponse])
async def list_orders(session: Session = Depends(get_session), _ = Depends(get_current_user)):
    return session.exec(select(Order).order_by(Order.due_date.asc())).all()

@router.post('/orders', response_model=OrderResponse)
async def create_order(order_data: OrderCreate, session: Session = Depends(get_session), _ = Depends(get_current_user)):
    # Validate cuts
    if not order_data.cuts:
        raise HTTPException(status_code=400, detail='At least one cut line is required')

    trim = 0.0 if order_data.is_laminate_to_liner else 1.0
    usable_width = order_data.master_roll_width_inches - trim

    for cut in order_data.cuts:
        if cut.quantity_feet <= 0:
            raise HTTPException(status_code=400, detail='Cut quantity must be greater than zero')
        if not order_data.is_laminate_to_liner and cut.cut_width_inches < 1.75:
            raise HTTPException(status_code=400, detail=f'{cut.cut_width_inches}" cuts are below the 1.75" minimum for Slitter 1')
        if cut.cut_width_inches > usable_width:
            raise HTTPException(status_code=400, detail=f'{cut.cut_width_inches}" cut does not fit in {usable_width}" usable width ({order_data.master_roll_width_inches}" roll minus {trim}" trim)')

    # Calculate slitting plan to derive master roll quantity_msi
    plan = calculate_slitting_plan(
        [{'cut_width_inches': c.cut_width_inches, 'quantity_feet': c.quantity_feet} for c in order_data.cuts],
        order_data.master_roll_width_inches,
        order_data.is_laminate_to_liner,
    )
    total_master_roll_feet = plan['total_master_roll_feet']
    quantity_msi = total_master_roll_feet * 12 * order_data.master_roll_width_inches / 1000

    # Create order (flush to get ID without committing)
    db_order = Order(
        customer=order_data.customer,
        product_spec=order_data.product_spec,
        master_roll_width_inches=order_data.master_roll_width_inches,
        is_laminate_to_liner=order_data.is_laminate_to_liner,
        due_date=order_data.due_date,
        priority=order_data.priority,
        notes=order_data.notes or '',
        quantity_msi=quantity_msi,
    )
    session.add(db_order)
    session.flush()
    session.refresh(db_order)

    # Create cut records
    for cut_data in order_data.cuts:
        cut_msi = cut_data.quantity_feet * 12 * cut_data.cut_width_inches / 1000
        cuts_per_pass = int(usable_width / cut_data.cut_width_inches)
        session.add(OrderCut(
            order_id=db_order.id,
            cut_width_inches=cut_data.cut_width_inches,
            quantity_feet=cut_data.quantity_feet,
            quantity_msi=cut_msi,
            cuts_per_pass=cuts_per_pass,
        ))
    session.flush()

    # Schedule
    try:
        new_jobs, conflicts = schedule_order(db_order, session)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f'Scheduling error: {str(e)}')

    for job in new_jobs:
        job.order_id = db_order.id
        session.add(job)

    if new_jobs:
        last_job = max(new_jobs, key=lambda j: j.scheduled_end)
        session.add(ShippingWindow(
            order_id=db_order.id,
            scheduled_ship_date=last_job.scheduled_end.date(),
            carrier='TBD',
            status='scheduled',
        ))

    db_order.status = OrderStatus.SCHEDULED if new_jobs else OrderStatus.PENDING
    session.add(db_order)
    session.commit()
    session.refresh(db_order)
    return OrderResponse.model_validate(db_order)

@router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(order_id: int, session: Session = Depends(get_session), _ = Depends(get_current_user)):
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

@router.put("/orders/{order_id}/status", response_model=OrderResponse)
async def update_order_status(order_id: int, payload: dict, session: Session = Depends(get_session), _ = Depends(get_current_user)):
    db_order = session.get(Order, order_id)
    if not db_order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    status_str = payload.get("status")
    if not status_str:
        raise HTTPException(status_code=400, detail="Status required")
        
    db_order.status = OrderStatus(status_str)
    session.add(db_order)
    session.commit()
    session.refresh(db_order)
    return db_order

@router.delete("/orders/{order_id}")
async def delete_order(order_id: int, session: Session = Depends(get_session), _ = Depends(get_current_user)):
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # SQLModel should handle cascading if configured, but let's be explicit if needed
    # (ShippingWindow has foreign key, Jobs have foreign key)
    # Actually SQLModel Relationship(back_populates="...", cascade_delete=True) is preferred
    # But for safety in Phase 1:
    session.exec(select(Job).where(Job.order_id == order_id)).all()
    # If not cascading, we'd delete jobs here. Let's assume the DB schema or logic handles it
    # or just delete them manually to be sure.
    for j in session.exec(select(Job).where(Job.order_id == order_id)).all():
        session.delete(j)
    for c in session.exec(select(OrderCut).where(OrderCut.order_id == order_id)).all():
        session.delete(c)
    shipping = session.exec(select(ShippingWindow).where(ShippingWindow.order_id == order_id)).first()
    if shipping:
        session.delete(shipping)
    session.delete(order)
    session.commit()
    return {"ok": True}

@router.get("/schedule")
async def get_schedule(session: Session = Depends(get_session), _ = Depends(get_current_user)):
    orders = session.exec(select(Order).order_by(Order.due_date.asc())).all()
    conflicts = get_schedule_conflicts(session)
    return {
        "orders": [OrderResponse.model_validate(o) for o in orders],
        "conflicts": conflicts
    }

@router.get("/schedule/export")
async def export_schedule(session: Session = Depends(get_session), _ = Depends(get_current_user)):
    orders = session.exec(select(Order).order_by(Order.due_date.asc())).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Order ID", "Customer", "Product Spec", "Width (in)", "Qty (MSI)", "Due Date",
        "Priority", "Status", "Job Type", "Machine ID", "Job Start", "Job End", "Ship Date"
    ])

    for order in orders:
        ship_date = order.shipping.scheduled_ship_date if order.shipping else ""
        if order.jobs:
            for job in sorted(order.jobs, key=lambda j: j.seq_number):
                writer.writerow([
                    order.id, order.customer, order.product_spec, order.master_roll_width_inches, order.quantity_msi,
                    order.due_date, order.priority, order.status,
                    job.job_type, job.machine_id,
                    job.scheduled_start.strftime("%Y-%m-%d %H:%M") if job.scheduled_start else "",
                    job.scheduled_end.strftime("%Y-%m-%d %H:%M") if job.scheduled_end else "",
                    ship_date
                ])
        else:
            writer.writerow([
                order.id, order.customer, order.product_spec, order.master_roll_width_inches, order.quantity_msi,
                order.due_date, order.priority, order.status,
                "", "", "", "", ship_date
            ])

    output.seek(0)
    filename = f"forge_schedule_{datetime.utcnow().strftime('%Y%m%d_%H%M')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.post("/schedule/query")
async def query_schedule(payload: dict, session: Session = Depends(get_session), _ = Depends(get_current_user)):
    question = payload.get("question")
    if not question:
        raise HTTPException(status_code=400, detail="Question required")
    
    async def event_generator():
        async for chunk in answer_schedule_query(question, session):
            # Clean chunk for SSE
            yield f"data: {json.dumps({'chunk': chunk})}\n\n"
            
    return StreamingResponse(event_generator(), media_type="text/event-stream")
