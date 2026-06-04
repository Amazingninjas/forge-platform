from datetime import datetime, timedelta, date, time
from itertools import product as iproduct
from sqlmodel import Session, select
from models.machine import Machine, MachineType
from models.order import Order, Job, JobType, JobStatus, OrderStatus, ConflictReport

WORK_START_HOUR = 6  # 6:00 AM shift start


def calculate_slitting_plan(cuts: list[dict], master_roll_width: float, is_laminate_to_liner: bool = False) -> dict:
    """
    Greedy mixed-width slitting optimizer. Maximizes usable width per pass using exhaustive
    pattern search. Runs the best pattern until one cut is exhausted, then repeats.
    Leftover width after cuts = offcut going to finished goods stock.
    
    cuts: list of {'cut_width_inches': float, 'quantity_feet': float}
    Returns: {'phases': list[dict], 'total_master_roll_feet': float}
    """
    trim = 0.0 if is_laminate_to_liner else 1.0
    usable_width = master_roll_width - trim
    remaining_feet = {i: c['quantity_feet'] for i, c in enumerate(cuts)}
    cut_widths = [c['cut_width_inches'] for c in cuts]
    phases = []
    total_master_roll_feet = 0.0

    for _ in range(500):
        active_indices = [i for i in remaining_feet if remaining_feet[i] > 0.01]
        if not active_indices:
            break
        active_widths = [cut_widths[i] for i in active_indices]
        max_counts = [int(usable_width / w) for w in active_widths]

        best_counts = None
        best_width_used = 0.0
        for counts in iproduct(*[range(m + 1) for m in max_counts]):
            if not any(counts):
                continue
            width_used = sum(c * w for c, w in zip(counts, active_widths))
            if width_used <= usable_width and width_used > best_width_used:
                best_width_used = width_used
                best_counts = counts

        if best_counts is None:
            break

        pattern = [
            {'cut_width': cut_widths[idx], 'count': cnt, '_idx': idx}
            for idx, cnt in zip(active_indices, best_counts) if cnt > 0
        ]
        limiting_feet = min(remaining_feet[p['_idx']] / p['count'] for p in pattern)
        for p in pattern:
            remaining_feet[p['_idx']] = max(0.0, remaining_feet[p['_idx']] - limiting_feet * p['count'])

        offcut_width = usable_width - best_width_used
        phases.append({
            'pattern': [{'cut_width': p['cut_width'], 'count': p['count']} for p in pattern],
            'master_roll_feet': limiting_feet,
            'offcut_width': offcut_width,
        })
        total_master_roll_feet += limiting_feet

    return {'phases': phases, 'total_master_roll_feet': total_master_roll_feet}


def _work_start(day: date, machine: Machine) -> datetime:
    return datetime.combine(day, time(WORK_START_HOUR, 0))


def _work_end(day: date, machine: Machine) -> datetime:
    return _work_start(day, machine) + timedelta(hours=machine.hours_per_shift)


def _next_work_day(from_date: date) -> date:
    day = from_date + timedelta(days=1)
    while day.weekday() >= 4:  # Fri=4, Sat=5, Sun=6 — 4×10 Mon–Thu
        day += timedelta(days=1)
    return day


def _snap_to_work(dt: datetime, machine: Machine) -> datetime:
    """Snap a datetime to the next valid work start if outside work hours."""
    day = dt.date()
    while day.weekday() >= 4:  # skip Fri/Sat/Sun
        day += timedelta(days=1)

    ws = _work_start(day, machine)
    we = _work_end(day, machine)

    if day > dt.date():
        return ws
    if dt >= we:
        return _work_start(_next_work_day(day), machine)
    if dt < ws:
        return ws
    return dt


def _find_earliest_slot(machine: Machine, duration_hours: float,
                        earliest_start: datetime, machine_jobs: list[Job]) -> datetime:
    """Return the earliest datetime a job of duration_hours can start on this machine."""
    candidate = _snap_to_work(earliest_start, machine)
    sorted_jobs = sorted(machine_jobs, key=lambda j: j.scheduled_start)

    for job in sorted_jobs:
        # Gap must clear changeover before the existing job starts
        gap_end = job.scheduled_start - timedelta(minutes=machine.changeover_minutes)
        candidate_end = candidate + timedelta(hours=duration_hours)

        if candidate_end <= gap_end:
            # Verify it fits within the work day
            we = _work_end(candidate.date(), machine)
            if candidate_end <= we:
                return candidate

        # Doesn't fit before this job — jump past it (plus changeover)
        candidate = _snap_to_work(
            job.scheduled_end + timedelta(minutes=machine.changeover_minutes),
            machine
        )

    # Past all existing jobs — find a work day slot that fits
    while True:
        we = _work_end(candidate.date(), machine)
        if candidate + timedelta(hours=duration_hours) <= we:
            return candidate
        if duration_hours > machine.hours_per_shift:
            return candidate  # spans multiple shifts — start at earliest available
        candidate = _work_start(_next_work_day(candidate.date()), machine)


def _job_sequence(product_spec: str, is_laminate_to_liner: bool = False) -> list[JobType]:
    if is_laminate_to_liner:
        return [JobType.SLITTING]
    spec = product_spec.lower()
    sequence = [JobType.COATING]
    if any(w in spec for w in ('lam', 'laminate', 'laminated', 'laminating')):
        sequence.append(JobType.LAMINATING)
    sequence.append(JobType.SLITTING)
    return sequence


_MACHINE_TYPE_MAP: dict[JobType, MachineType] = {
    JobType.COATING: MachineType.COATER,
    JobType.LAMINATING: MachineType.LAMINATOR,
    JobType.SLITTING: MachineType.SLITTER,
}


def schedule_order(order: Order, session: Session) -> tuple[list[Job], list[ConflictReport]]:
    """
    Compute a schedule for order. Returns (jobs_to_create, conflicts).
    Does NOT commit to DB — caller is responsible.
    """
    conflicts: list[ConflictReport] = []
    new_jobs: list[Job] = []

    # All existing non-complete jobs across all orders (they hold machine time)
    existing_jobs = session.exec(
        select(Job).where(Job.status != JobStatus.COMPLETE)
    ).all()

    # Working copy — grows as we place new jobs so they block later steps
    all_jobs: list[Job] = list(existing_jobs)

    sequence = _job_sequence(order.product_spec, order.is_laminate_to_liner)
    previous_end = datetime.utcnow()

    for seq_num, job_type in enumerate(sequence):
        machine_type = _MACHINE_TYPE_MAP[job_type]
        machines = session.exec(
            select(Machine).where(
                Machine.type == machine_type,
                Machine.is_active == True,
                Machine.feet_per_min > 0,
            )
        ).all()

        if not machines:
            conflicts.append(ConflictReport(
                order_id=order.id or 0,
                message=f"No active {machine_type.value} with configured throughput — cannot schedule {order.customer}",
                severity="critical",
            ))
            return [], conflicts

        # Filter by width compatibility
        compatible_machines = [m for m in machines if m.max_width_inches >= order.master_roll_width_inches]
        if not compatible_machines:
            conflicts.append(ConflictReport(
                order_id=order.id or 0,
                message=f"No active {machine_type.value} can handle {order.master_roll_width_inches}\" master roll — cannot schedule {order.customer}",
                severity="critical",
            ))
            return [], conflicts
        
        machines = compatible_machines

        # Pick the machine that gives the earliest start
        best_start: datetime | None = None
        best_machine: Machine | None = None
        best_duration: float = 0.0

        for machine in machines:
            msi_per_hour = machine.feet_per_min * 60 * order.master_roll_width_inches / 1000
            dur = order.quantity_msi / msi_per_hour if msi_per_hour > 0 else 0
            m_jobs = [j for j in all_jobs if j.machine_id == machine.id]
            slot = _find_earliest_slot(machine, dur, previous_end, m_jobs)
            if best_start is None or slot < best_start:
                best_start = slot
                best_machine = machine
                best_duration = dur

        assert best_machine is not None and best_start is not None
        job_end = best_start + timedelta(hours=best_duration)

        job = Job(
            order_id=order.id or 0,
            machine_id=best_machine.id or 0,
            job_type=job_type,
            seq_number=seq_num,
            scheduled_start=best_start,
            scheduled_end=job_end,
            duration_hours=best_duration,
            status=JobStatus.SCHEDULED,
        )
        new_jobs.append(job)
        all_jobs.append(job)
        previous_end = job_end + timedelta(minutes=best_machine.changeover_minutes)

    if new_jobs:
        final_end = new_jobs[-1].scheduled_end
        due_dt = datetime.combine(order.due_date, time(23, 59))
        if final_end > due_dt:
            days_late = (final_end.date() - order.due_date).days
            conflicts.append(ConflictReport(
                order_id=order.id or 0,
                message=(
                    f"{order.customer}: Cannot ship by {order.due_date}. "
                    f"Earliest completion {final_end.strftime('%b %d')} "
                    f"({days_late} day{'s' if days_late != 1 else ''} late)"
                ),
                severity="high",
            ))

    return new_jobs, conflicts


def get_schedule_conflicts(session: Session) -> list[ConflictReport]:
    """Scan all active orders and return current conflicts."""
    active = session.exec(
        select(Order).where(
            Order.status.in_([
                OrderStatus.PENDING, OrderStatus.SCHEDULED,
                OrderStatus.IN_PROGRESS, OrderStatus.AT_RISK,
            ])
        )
    ).all()

    conflicts: list[ConflictReport] = []
    now = datetime.utcnow()

    for order in active:
        jobs = session.exec(select(Job).where(Job.order_id == order.id)).all()
        if not jobs:
            continue

        incomplete = [j for j in jobs if j.status != JobStatus.COMPLETE]
        if not incomplete:
            continue

        last = max(incomplete, key=lambda j: j.scheduled_end)
        due_dt = datetime.combine(order.due_date, time(23, 59))

        if last.scheduled_end > due_dt:
            days_late = (last.scheduled_end.date() - order.due_date).days
            conflicts.append(ConflictReport(
                order_id=order.id,
                message=(
                    f"{order.customer}: Will miss {order.due_date} — "
                    f"last job ends {last.scheduled_end.strftime('%b %d %H:%M')} "
                    f"({days_late}d late)"
                ),
                severity="high",
            ))
        elif 0 < (due_dt - last.scheduled_end).total_seconds() < 86400:
            hours_margin = int((due_dt - last.scheduled_end).total_seconds() / 3600)
            conflicts.append(ConflictReport(
                order_id=order.id,
                message=f"{order.customer}: At risk — only {hours_margin}hrs margin before {order.due_date}",
                severity="medium",
            ))

    return conflicts
