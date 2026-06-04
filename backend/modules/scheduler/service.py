from typing import AsyncGenerator, List
from sqlmodel import Session, select
from core.llm import llm_client
from models.order import Order, Job, OrderStatus, JobStatus, ConflictReport
from models.machine import Machine

def build_schedule_context(session: Session) -> str:
    """Queries all active orders + jobs + machines and formats them as a clear text summary."""
    active_orders = session.exec(
        select(Order).where(Order.status != OrderStatus.COMPLETE)
    ).all()
    
    machines = session.exec(select(Machine).where(Machine.is_active == True)).all()
    machine_map = {m.id: m.name for m in machines}
    
    context = "CURRENT PRODUCTION SCHEDULE STATE:\n\n"
    
    context += "MACHINES:\n"
    for m in machines:
        context += f"- {m.name} ({m.type.value}): {m.feet_per_min} ft/min line speed, {m.hours_per_shift} hrs/shift (MSI/hr varies by product width)\n"
    
    context += "\nACTIVE ORDERS:\n"
    for o in active_orders:
        jobs = session.exec(select(Job).where(Job.order_id == o.id)).all()
        job_summary = []
        for j in sorted(jobs, key=lambda x: x.seq_number):
            m_name = machine_map.get(j.machine_id, "Unknown Machine")
            start = j.scheduled_start.strftime("%Y-%m-%d %H:%M") if j.scheduled_start else "TBD"
            end = j.scheduled_end.strftime("%Y-%m-%d %H:%M") if j.scheduled_end else "TBD"
            job_summary.append(f"{j.job_type.value} on {m_name} ({start} -> {end})")
        
        context += f"Order ID {o.id}: {o.customer} - {o.product_spec} ({o.quantity_msi:.1f} MSI, {o.master_roll_width_inches}\" master roll)\n"
        context += f"  Due: {o.due_date}, Priority: {o.priority}, Status: {o.status.value}\n"
        if job_summary:
            context += "  Jobs: " + ", ".join(job_summary) + "\n"
        else:
            context += "  Jobs: None scheduled yet\n"
    
    return context

async def explain_conflicts(conflicts: list[ConflictReport], session: Session) -> str:
    """Builds a system prompt and asks the LLM to explain conflicts in plain English."""
    if not conflicts:
        return "The schedule is currently clear of any detected conflicts or delays."
        
    schedule_context = build_schedule_context(session)
    
    system_prompt = (
        "You are an expert Production Manager for a manufacturing facility. "
        "Review the current schedule and the detected conflicts below. "
        "Explain the conflicts in plain English as you would to a plant manager. "
        "Keep the response under 150 words, actionable, and free of technical jargon. "
        "Focus on WHY the delays are happening and WHAT the impact is."
    )
    
    user_content = f"{schedule_context}\n\nDETECTED CONFLICTS:\n"
    for c in conflicts:
        user_content += f"- {c.message} (Severity: {c.severity})\n"
        
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content}
    ]
    
    return await llm_client.chat_completion(messages)

async def answer_schedule_query(question: str, session: Session) -> AsyncGenerator[str, None]:
    """Builds context and streams an LLM response to a natural language question about the schedule."""
    schedule_context = build_schedule_context(session)
    
    system_prompt = (
        "You are 'Forge Assistant', the AI production scheduler. "
        "Use the following schedule state to answer the user's question. "
        "Be concise, professional, and highlight specific machines or orders when relevant. "
        "If the user asks about fitting a new order, check the machine throughputs and existing job loads."
    )
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"{schedule_context}\n\nUSER QUESTION: {question}"}
    ]
    
    async for chunk in llm_client.stream_chat(messages):
        yield chunk
