from sqlmodel import SQLModel, create_engine, Session, select, func
from .config import get_settings
import os
from datetime import datetime, timedelta

settings = get_settings()

# Ensure data directory exists
data_dir = os.path.dirname(settings.database_url.replace("sqlite:///", ""))
if data_dir and not os.path.exists(data_dir):
    os.makedirs(data_dir, exist_ok=True)

connect_args = {"check_same_thread": False}
engine = create_engine(
    settings.database_url, 
    echo=False, 
    connect_args=connect_args
)

def create_db_and_tables():
    # SQLite pragmas for performance and safety
    with engine.connect() as conn:
        conn.exec_driver_sql("PRAGMA journal_mode=WAL;")
        conn.exec_driver_sql("PRAGMA foreign_keys=ON;")
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session

def seed_admin():
    from models.user import User
    from core.auth import get_password_hash
    
    with Session(engine) as session:
        statement = select(User)
        result = session.exec(statement).first()
        if not result:
            admin_user = User(
                username=settings.admin_username,
                password_hash=get_password_hash(settings.admin_password),
                role="admin"
            )
            session.add(admin_user)
            session.commit()

def seed_requisitions():
    from models.requisition import Requisition, RequisitionStatus, RequisitionPriority, RequisitionCategory
    
    with Session(engine) as session:
        # Check if requisitions already exist
        count = session.exec(select(func.count(Requisition.id))).one()
        if count > 0:
            return

        now = datetime.utcnow()
        requisitions = [
            # Coater 3 Pattern: Motor/Bearing Issues
            Requisition(
                title="Strange vibration in Coater 3 drive motor",
                description="Operators reporting unusual vibration and heat from the main drive motor assembly during high-speed runs.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="J. Miller",
                assigned_to="Mike Tech",
                resolution_notes="Replaced drive-side bearing. Found significant pitting on the inner race. Lubrication system checked.",
                created_at=now - timedelta(days=450),
                resolved_at=now - timedelta(days=448)
            ),
            Requisition(
                title="Coater 3 main drive overheating",
                description="Thermal sensors tripping on Coater 3 main drive. Machine forced to run at 60% capacity to avoid shutdown.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Maintenance",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="A. Chen",
                assigned_to="Mike Tech",
                resolution_notes="Motor coupling was misaligned by 0.008 inches. Realigned and replaced worn coupling spider.",
                created_at=now - timedelta(days=330),
                resolved_at=now - timedelta(days=329)
            ),
            Requisition(
                title="Coater 3 bearing noise - unwind 2",
                description="Grinding sound audible from the unwind 2 shaft assembly. Suspected bearing failure.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="J. Miller",
                assigned_to="Sarah Eng",
                resolution_notes="Replaced spherical roller bearing on unwind 2 shaft. Old bearing showed signs of contamination.",
                created_at=now - timedelta(days=210),
                resolved_at=now - timedelta(days=209)
            ),
            Requisition(
                title="Coater 3 drive motor failure",
                description="Complete loss of power to Coater 3 main drive. No restart possible.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Maintenance",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.CRITICAL,
                status=RequisitionStatus.RESOLVED,
                submitted_by="M. Tech",
                assigned_to="External Vendor",
                resolution_notes="Full motor replacement performed. Winding insulation failure confirmed by vendor due to chronic overheating and vibration stress.",
                created_at=now - timedelta(days=90),
                resolved_at=now - timedelta(days=85)
            ),
            Requisition(
                title="Coater 3 unusual hum from main drive",
                description="New vibration pattern detected in main drive. Similar to the failure 3 months ago but lower frequency.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.OPEN,
                submitted_by="J. Miller",
                created_at=now - timedelta(days=1)
            ),

            # Slitter 1 Pattern: Knife/Blade Wear
            Requisition(
                title="Slitter 1 edge quality degradation",
                description="Edge fraying observed on 2.0 mil PET label stock. Knives appear to be tearing rather than cutting.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Finishing",
                equipment_tag="Slitter 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="S. Roberts",
                assigned_to="Tom M.",
                resolution_notes="Replaced all worn circular knives in set A. Cleaned adhesive buildup from bottom anvil shaft.",
                created_at=now - timedelta(days=420),
                resolved_at=now - timedelta(days=419)
            ),
            Requisition(
                title="Burrs on finished rolls Slitter 1",
                description="Customer complaint regarding burrs on roll edges. Inspecting Slitter 1 knife setup.",
                category=RequisitionCategory.MAINTENANCE,
                department="QC",
                equipment_tag="Slitter 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="L. Quinn",
                assigned_to="Tom M.",
                resolution_notes="Sharpened circular blade set B. Re-set blade overlap to 0.015\" and checked lateral tension.",
                created_at=now - timedelta(days=270),
                resolved_at=now - timedelta(days=269)
            ),
            Requisition(
                title="Slitter 1 blade scoring on web",
                description="Visible score lines appearing in the center of the web. Not a slit line.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Finishing",
                equipment_tag="Slitter 1",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="S. Roberts",
                assigned_to="Sarah Eng",
                resolution_notes="Found chipped carbide blade in position 4. Replaced entire knife holder assembly due to spring fatigue.",
                created_at=now - timedelta(days=120),
                resolved_at=now - timedelta(days=119)
            ),
            Requisition(
                title="Slitter 1 dull blades after PET run",
                description="Edge quality dropping after long run of abrasive matte PET stock. Knives need rotation or replacement.",
                category=RequisitionCategory.MAINTENANCE,
                department="Finishing",
                equipment_tag="Slitter 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.OPEN,
                submitted_by="S. Roberts",
                created_at=now - timedelta(days=2)
            ),

            # Laminator 1: Nip Roller Issues
            Requisition(
                title="Air bubbles in laminate - Laminator 1",
                description="Persistent air entrapment between film layers. Nip pressure seems inconsistent across the web width.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Lamination",
                equipment_tag="Laminator 1",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="D. White",
                assigned_to="Sarah Eng",
                resolution_notes="Nip roller pressure uneven. Found leaking pneumatic cylinder on operator side. Replaced seal kit and recalibrated pressure.",
                created_at=now - timedelta(days=365),
                resolved_at=now - timedelta(days=363)
            ),
            Requisition(
                title="Wrinkling on web - Laminator 1",
                description="Diagonal wrinkles appearing on the lamination interface. Suspected adhesive buildup on nip rollers.",
                category=RequisitionCategory.MAINTENANCE,
                department="Lamination",
                equipment_tag="Laminator 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="D. White",
                assigned_to="Mike Tech",
                resolution_notes="Extensive cleaning of adhesive buildup from secondary nip rollers. Adjusted nip gap settings for 1.5 mil liner.",
                created_at=now - timedelta(days=180),
                resolved_at=now - timedelta(days=180)
            ),

            # Supply Orders
            Requisition(
                title="Order: Hot melt adhesive (HM-42)",
                description="Bulk refill for Mixer A. Need 500kg of high-temp adhesive resin.",
                category=RequisitionCategory.SUPPLY_ORDER,
                department="Purchasing",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="K. Logistics",
                assigned_to="Purchasing",
                resolution_notes="PO# 99281 issued and received.",
                created_at=now - timedelta(days=240),
                resolved_at=now - timedelta(days=235)
            ),
            Requisition(
                title="Order: Silicone release liner 50lb",
                description="Stock replenishment for Coater 2 upcoming production run.",
                category=RequisitionCategory.SUPPLY_ORDER,
                department="Purchasing",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="K. Logistics",
                assigned_to="Purchasing",
                resolution_notes="Delivered to Warehouse B.",
                created_at=now - timedelta(days=150),
                resolved_at=now - timedelta(days=145)
            ),
            Requisition(
                title="Order: Nitrile gloves (Large)",
                description="Safety stock replenishment for production floor.",
                category=RequisitionCategory.SUPPLY_ORDER,
                department="Safety",
                priority=RequisitionPriority.LOW,
                status=RequisitionStatus.RESOLVED,
                submitted_by="P. Safety",
                assigned_to="Purchasing",
                resolution_notes="Received 20 boxes.",
                created_at=now - timedelta(days=30),
                resolved_at=now - timedelta(days=28)
            ),
            Requisition(
                title="Refill: UV curing ink - Cyan",
                description="Low ink alert on digital print station. Need 5L cyan ink.",
                category=RequisitionCategory.SUPPLY_ORDER,
                department="Printing",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.OPEN,
                submitted_by="J. Print",
                created_at=now - timedelta(days=3)
            ),
            Requisition(
                title="Order: Replacement doctor blades for Coater 1",
                description="Stocking up on stainless steel doctor blades (0.006\").",
                category=RequisitionCategory.SUPPLY_ORDER,
                department="Maintenance",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.OPEN,
                submitted_by="Mike Tech",
                created_at=now - timedelta(days=5)
            ),

            # Safety
            Requisition(
                title="Machine guard damaged on Mixer A",
                description="Safety interlock guard on main impeller has a cracked weld. Immediate safety hazard.",
                category=RequisitionCategory.SAFETY,
                department="Safety",
                equipment_tag="Mixer A",
                priority=RequisitionPriority.CRITICAL,
                status=RequisitionStatus.OPEN,
                submitted_by="P. Safety",
                assigned_to="Mike Tech",
                created_at=now - timedelta(hours=4)
            ),
            Requisition(
                title="Emergency stop on Slitter 2 sticking",
                description="E-stop button at the rewind station doesn't always pop back out after being engaged.",
                category=RequisitionCategory.SAFETY,
                department="Safety",
                equipment_tag="Slitter 2",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="S. Roberts",
                assigned_to="Sarah Eng",
                resolution_notes="Cleaned switch contacts and replaced actuator spring. Tested and verified 10/10 cycles.",
                created_at=now - timedelta(days=300),
                resolved_at=now - timedelta(days=299)
            ),

            # General Operations
            Requisition(
                title="Corona treater sparking",
                description="Excessive ozone smell and visible blue sparking from the electrode bar on Coater 1.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Production",
                equipment_tag="Coater 1",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="A. Chen",
                assigned_to="Mike Tech",
                resolution_notes="Found failed ceramic insulator. Replaced insulator and recalibrated air gap to electrode.",
                created_at=now - timedelta(days=390),
                resolved_at=now - timedelta(days=388)
            ),
            Requisition(
                title="Web tension fluctuation on unwind",
                description="Coater 2 showing +/- 5% tension variance. Affecting coating weight consistency.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Coater 2",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="A. Chen",
                assigned_to="Sarah Eng",
                resolution_notes="PID loop tuning performed. Found load cell cable was shielding was frayed; replaced cable.",
                created_at=now - timedelta(days=330),
                resolved_at=now - timedelta(days=328)
            ),
            Requisition(
                title="Zone 3 thermocouple failure",
                description="Oven 1 Zone 3 reporting fixed 0C temperature. Controller in alarm.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Maintenance",
                equipment_tag="Oven 1",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.RESOLVED,
                submitted_by="M. Tech",
                assigned_to="Mike Tech",
                resolution_notes="Replaced Type J thermocouple. Wiring harness checked for shorts.",
                created_at=now - timedelta(days=240),
                resolved_at=now - timedelta(days=239)
            ),
            Requisition(
                title="Web break sensor erratic",
                description="Coater 3 nuisance stops. Optical sensor triggered by dust accumulation.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Coater 3",
                priority=RequisitionPriority.LOW,
                status=RequisitionStatus.RESOLVED,
                submitted_by="J. Miller",
                assigned_to="Tom M.",
                resolution_notes="Cleaned optics and adjusted sensitivity threshold. Added weekly cleaning task to PM list.",
                created_at=now - timedelta(days=180),
                resolved_at=now - timedelta(days=180)
            ),
            Requisition(
                title="Rewind clutch slipping",
                description="Slitter 2 unable to maintain tension on heavy rolls. Rewind clutch heating up.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Finishing",
                equipment_tag="Slitter 2",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="S. Roberts",
                assigned_to="Sarah Eng",
                resolution_notes="Replaced friction plates in the magnetic particle clutch. Verified torque output.",
                created_at=now - timedelta(days=150),
                resolved_at=now - timedelta(days=148)
            ),
            Requisition(
                title="Seal leak on main impeller",
                description="Adhesive leaking from the gearbox interface on Mixer A.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Compounding",
                equipment_tag="Mixer A",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.RESOLVED,
                submitted_by="G. Mixer",
                assigned_to="Mike Tech",
                resolution_notes="Replaced mechanical seal and changed gearbox oil. Seal failed due to abrasive filler in HM-42.",
                created_at=now - timedelta(days=120),
                resolved_at=now - timedelta(days=118)
            ),
            Requisition(
                title="Exhaust fan vibration",
                description="Excessive noise from the main exhaust stack on Coater 2.",
                category=RequisitionCategory.MAINTENANCE,
                department="Maintenance",
                equipment_tag="Coater 2",
                priority=RequisitionPriority.LOW,
                status=RequisitionStatus.OPEN,
                submitted_by="A. Chen",
                created_at=now - timedelta(days=7)
            ),
            Requisition(
                title="Oven 1 belt tracking issues",
                description="Conveyor belt drifting towards the operator side in the final cooling zone.",
                category=RequisitionCategory.MAINTENANCE,
                department="Production",
                equipment_tag="Oven 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.IN_PROGRESS,
                submitted_by="M. Tech",
                assigned_to="Tom M.",
                created_at=now - timedelta(days=3)
            ),
            Requisition(
                title="Static bar not discharging",
                description="High static readings (25kV+) on Laminator 2 rewind. Operators getting shocks.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Lamination",
                equipment_tag="Laminator 2",
                priority=RequisitionPriority.HIGH,
                status=RequisitionStatus.OPEN,
                submitted_by="D. White",
                created_at=now - timedelta(days=2)
            ),
            Requisition(
                title="Waste windup motor stalling",
                description="Edge trim waste windup on Slitter 1 stalling during thick film runs.",
                category=RequisitionCategory.EQUIPMENT_REPAIR,
                department="Finishing",
                equipment_tag="Slitter 1",
                priority=RequisitionPriority.MEDIUM,
                status=RequisitionStatus.IN_PROGRESS,
                submitted_by="S. Roberts",
                assigned_to="Mike Tech",
                created_at=now - timedelta(days=1)
            )
        ]

        session.add_all(requisitions)
        session.commit()

def seed_machines():
    from models.machine import Machine, MachineType
    
    with Session(engine) as session:
        # Check if machines already exist
        count = session.exec(select(func.count(Machine.id))).one()
        if count > 0:
            return

        machines = [
            Machine(name='Coater 1', type=MachineType.COATER, feet_per_min=75.0, max_width_inches=24.0, notes='Primary PSM coater, solvent-based'),
            Machine(name='Coater 2', type=MachineType.COATER, feet_per_min=80.0, max_width_inches=24.0, notes='Hot-melt coater'),
            Machine(name='Coater 3', type=MachineType.COATER, feet_per_min=85.0, max_width_inches=24.0, notes='High-speed PSM coater, pending bearing inspection'),
            Machine(name='Laminator 1', type=MachineType.LAMINATOR, feet_per_min=100.0, max_width_inches=24.0, notes='Primary liner laminator'),
            Machine(name='Laminator 2', type=MachineType.LAMINATOR, feet_per_min=95.0, max_width_inches=24.0, notes='Secondary laminator, static bar replaced recently'),
            Machine(name='Slitter 1', type=MachineType.SLITTER, feet_per_min=220.0, max_width_inches=24.0, notes='Primary slitter, 1.75" minimum cut width'),
            Machine(name='Slitter 2', type=MachineType.SLITTER, feet_per_min=200.0, max_width_inches=24.0, notes='Laminate-to-liner slitter'),
        ]

        session.add_all(machines)
        session.commit()

def seed_knowledge():
    from models.knowledge import KnowledgeEntry, CaptureMethod, KnowledgeStatus
    
    with Session(engine) as session:
        # Check if knowledge already exists
        count = session.exec(select(func.count(KnowledgeEntry.id))).one()
        if count > 0:
            return

        now = datetime.utcnow()
        entries = [
            KnowledgeEntry(
                source_person='J. Miller',
                capture_method=CaptureMethod.VOICE,
                topic='Wide web tension control on Coater 2',
                machine_id=2,
                material='2.0mil PET',
                chunk_count=4,
                status=KnowledgeStatus.READY,
                raw_transcript='When running wide rolls on Coater 2, keep your unwind tension between 8 and 12 PLI. If you go above 14 PLI the web starts to neck down and you lose coating width on the edges. I usually start at 10 PLI and watch the tension gauge for the first 50 feet. Also check that the load cell is reading clean — if it is fluctuating more than half a pound you got a dirty roller. Wipe down the idlers before the run.',
                captured_at=now - timedelta(days=180)
            ),
            KnowledgeEntry(
                source_person='Mike Tech',
                capture_method=CaptureMethod.TEXT,
                topic='Adhesive changeover from solvent to hot-melt on Coater 1',
                machine_id=1,
                material='HM-42 adhesive',
                chunk_count=5,
                status=KnowledgeStatus.READY,
                raw_transcript='Changeover from solvent-based to hot-melt on Coater 1: First drain the solvent pan completely and run a dry wipe pass. Let the oven zones come down to 80F before you open the pan area — solvent fumes can ignite near the hot zones. Flush the pan with MEK before the HM changeover. For HM-42 specifically, preheat the pan to 275F before you introduce the adhesive bead. Cold HM-42 will skin over and clog the doctor blade gap. Target coat weight for most specs is 20-22 grams per square meter. Verify with a transfer test on a short sample before committing to the production roll.',
                captured_at=now - timedelta(days=150)
            ),
            KnowledgeEntry(
                source_person='A. Chen',
                capture_method=CaptureMethod.VOICE,
                topic='Diagnosing coating weight variation across web width on Coater 3',
                machine_id=3,
                material='PSM film',
                chunk_count=3,
                status=KnowledgeStatus.READY,
                raw_transcript='If you are seeing coating weight variation across the width on Coater 3, first check the doctor blade gap at both ends with feeler gauges. It should be within 0.001 inches end to end. If the gap is good, look at the pan level — HM level in the pan affects pickup on the applicator roll. Low pan level causes light coating on the drive side. Also check the speed ratio between the applicator roll and the web. We run the applicator about 5 percent faster than web speed for most PSM specs. If that ratio drifts, weight goes off. The ratio is set on the HMI on the operator panel.',
                captured_at=now - timedelta(days=120)
            ),
            KnowledgeEntry(
                source_person='S. Roberts',
                capture_method=CaptureMethod.TEXT,
                topic='Knife setup and changeover for thin film on Slitter 1',
                machine_id=6,
                material='1.5mil PET',
                chunk_count=4,
                status=KnowledgeStatus.READY,
                raw_transcript='For thin films under 2 mil on Slitter 1, use the razor-in-groove setup rather than the circular knife setup. Circular knives on thin film cause edge curl and delamination on PSA products. Groove depth should be set to half the film thickness. Check each groove before the run — adhesive buildup in the grooves is the number one cause of edge quality complaints. Clean grooves with MEK on a cotton swab. After setup, run the first 10 feet slow (under 50 FPM) and inspect edges under the light box before going to full speed. Blade life on thin film is roughly 40 to 50 rolls before you see edge quality drop.',
                captured_at=now - timedelta(days=90)
            ),
            KnowledgeEntry(
                source_person='D. White',
                capture_method=CaptureMethod.VOICE,
                topic='Nip pressure calibration for lamination on Laminator 1',
                machine_id=4,
                material='2mil PET to liner',
                chunk_count=3,
                status=KnowledgeStatus.READY,
                raw_transcript='For nip pressure on Laminator 1, we set 40 PSI for standard 2 mil PET to liner. For thicker substrates above 4 mil you can go up to 50 but watch the nip roll deflection — if it is bowing in the middle you are running too much pressure and you will get light bond in the center. The best way to confirm even nip is the carbon paper test: run a strip of carbon paper through at zero speed and check the impression. It should be even edge to edge. If you see a light band in the center the roll needs to go to the machine shop for grinding. Do this check any time you put the machine back after a nip roller swap.',
                captured_at=now - timedelta(days=60)
            ),
            KnowledgeEntry(
                source_person='L. Quinn',
                capture_method=CaptureMethod.TEXT,
                topic='First article inspection checklist for new product runs',
                machine_id=None,
                material='',
                chunk_count=5,
                status=KnowledgeStatus.READY,
                raw_transcript='First article inspection procedure before releasing any new product run to the customer: 1) Pull a 3-foot sample from the head of the roll and a 3-foot sample from the tail. 2) Measure coat weight on both samples using the analytical balance — must be within spec tolerance. 3) Check adhesion to stainless steel using the PSTC-1 peel test at 180 degrees. 4) Inspect release liner for defects under the 10x loupe — look for pinholes, gel spots, and knife marks. 5) Check roll geometry: roll must be wound within 0.125 inches of square on both flanges. 6) Measure OD and core ID and log in the traveler. 7) Sign the traveler and QC stamp before the roll goes to shipping. Do NOT release any roll that fails steps 2, 3, or 4 without a disposition from Engineering.',
                captured_at=now - timedelta(days=30)
            ),
        ]

        session.add_all(entries)
        session.commit()
