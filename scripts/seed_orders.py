#!/usr/bin/env python3
"""
First-boot demo setup script for Forge AI Platform.

Run once after starting the server on a fresh database. Does three things:
  1. Creates 6 demo orders through the real scheduler/optimizer
  2. Embeds all 28 requisitions into ChromaDB (powers Similar Past Issues)
  3. Embeds all 6 knowledge hub entries into ChromaDB (powers Knowledge query)

Usage: python3 scripts/seed_orders.py
"""
import requests
import os
import time
from datetime import date, timedelta

BASE = "http://localhost:8080"

def login():
    r = requests.post(f"{BASE}/auth/login", data={"username": "admin", "password": "forge2024"})
    r.raise_for_status()
    return r.json()["access_token"]

def create_order(token, payload):
    r = requests.post(
        f"{BASE}/scheduler/orders",
        json=payload,
        headers={"Authorization": f"Bearer {token}"}
    )
    if r.status_code == 200:
        o = r.json()
        cuts = ", ".join(f"{c['cut_width_inches']}\" x {c['quantity_feet']}ft" for c in o["cuts"])
        print(f"  ✓ #{o['id']} {o['customer']} — {o['product_spec']} [{cuts}] {round(o['quantity_msi'],1)} MSI")
    else:
        print(f"  ✗ FAILED ({r.status_code}): {r.text[:120]}")

def embed_all(token):
    print("=== Embedding requisitions into ChromaDB ===")
    r = requests.post(f"{BASE}/requisitions/embed-all", headers={"Authorization": f"Bearer {token}"})
    d = r.json()
    print(f"  requisitions: {d['embedded']} embedded, {d['errors']} errors")

    print("=== Embedding knowledge entries into ChromaDB ===")
    r = requests.post(f"{BASE}/knowledge/embed-all", headers={"Authorization": f"Bearer {token}"})
    d = r.json()
    print(f"  knowledge: {d['embedded']} embedded, {d['errors']} errors\n")

def seed_rnd_documents(token):
    print("=== Seeding R&D document library ===")
    
    # Check if already seeded
    r = requests.get(f"{BASE}/rnd/documents", headers={"Authorization": f"Bearer {token}"})
    if r.status_code == 200 and len(r.json()) > 0:
        print("  R&D documents already seeded, skipping\n")
        return

    docs_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rnd_documents')
    files_to_upload = [
        ("HM42_PSA_Coating_Trial_2024Q3.txt", "rnd"),
        ("Thin_PET_LineSpeed_Optimization_2025Q1.txt", "rnd"),
        ("RCA-2024-07_CoatingWeight_Variation_Coater3.txt", "rca"),
        ("RCA-2024-11_Delamination_3M_Industrial.txt", "rca"),
        ("RCA-2025-02_EdgeQuality_Slitter1.txt", "rca")
    ]

    for filename, doc_type in files_to_upload:
        filepath = os.path.join(docs_dir, filename)
        if not os.path.exists(filepath):
            print(f"  ✗ file not found: {filename}")
            continue

        with open(filepath, 'rb') as f:
            files = {'file': (filename, f, 'text/plain')}
            r = requests.post(
                f"{BASE}/rnd/upload",
                params={"doc_type": doc_type},
                files=files,
                headers={"Authorization": f"Bearer {token}"}
            )
            if r.status_code == 200:
                print(f"  ✓ {filename} ({doc_type})")
            else:
                print(f"  ✗ {filename} FAILED ({r.status_code}): {r.text[:100]}")

    print("  Waiting for document processing...")
    start_time = time.time()
    while time.time() - start_time < 30:
        r = requests.get(f"{BASE}/rnd/documents", headers={"Authorization": f"Bearer {token}"})
        if r.status_code == 200:
            docs = r.json()
            if all(d.get('status') == 'ready' for d in docs) and len(docs) >= len(files_to_upload):
                print("  ✓ All documents READY\n")
                return
        time.sleep(2)
    print("  ! Timeout waiting for READY status\n")

def main():
    token = login()

    # Embed seed data into ChromaDB first (RAG won't work until this runs)
    embed_all(token)
    
    # Seed R&D documents
    seed_rnd_documents(token)

    print("Creating demo orders...\n")

    today = date.today()

    orders = [
        # Order 1: Standard multi-cut 12" roll, high priority, due soon
        {
            "customer": "Chemours",
            "product_spec": "2.0mil PET / HM-42 PSA",
            "master_roll_width_inches": 12,
            "is_laminate_to_liner": False,
            "due_date": str(today + timedelta(days=3)),
            "priority": 1,
            "notes": "Rush — customer expedited. Confirm coat weight before release.",
            "cuts": [
                {"cut_width_inches": 3.0, "quantity_feet": 2000},
                {"cut_width_inches": 4.0, "quantity_feet": 1500},
            ]
        },
        # Order 2: Wide 22" roll, mixed widths
        {
            "customer": "3M Industrial",
            "product_spec": "5.0mil PSM / Silicone release liner",
            "master_roll_width_inches": 22,
            "is_laminate_to_liner": False,
            "due_date": str(today + timedelta(days=5)),
            "priority": 2,
            "notes": "Silicone liner from Warehouse B bay 3.",
            "cuts": [
                {"cut_width_inches": 8.0, "quantity_feet": 3000},
                {"cut_width_inches": 5.0, "quantity_feet": 2500},
                {"cut_width_inches": 3.0, "quantity_feet": 1800},
            ]
        },
        # Order 3: Narrow 10" roll, four cuts
        {
            "customer": "Avery Dennison",
            "product_spec": "3.0mil Label Stock / HM-22 PSA",
            "master_roll_width_inches": 10,
            "is_laminate_to_liner": False,
            "due_date": str(today + timedelta(days=7)),
            "priority": 2,
            "notes": "Standard label stock. QC first article per SOP-14.",
            "cuts": [
                {"cut_width_inches": 2.0, "quantity_feet": 1000},
                {"cut_width_inches": 4.0, "quantity_feet": 1000},
            ]
        },
        # Order 4: Laminate-to-liner (Slitter 2), no trim
        {
            "customer": "tesa SE",
            "product_spec": "2.5mil Double-Sided Carrier / 157# liner",
            "master_roll_width_inches": 22,
            "is_laminate_to_liner": True,
            "due_date": str(today + timedelta(days=6)),
            "priority": 2,
            "notes": "L-T-L — goes to Slitter 2. Full-width usable.",
            "cuts": [
                {"cut_width_inches": 8.0, "quantity_feet": 4000},
                {"cut_width_inches": 6.0, "quantity_feet": 3000},
            ]
        },
        # Order 5: Standard 12" roll
        {
            "customer": "Brady Corporation",
            "product_spec": "4.0mil Thermal Transfer / HM-42 PSA",
            "master_roll_width_inches": 12,
            "is_laminate_to_liner": False,
            "due_date": str(today + timedelta(days=10)),
            "priority": 3,
            "notes": "Standard run. No rush.",
            "cuts": [
                {"cut_width_inches": 3.5, "quantity_feet": 2500},
                {"cut_width_inches": 2.0, "quantity_feet": 1500},
            ]
        },
        # Order 6: Large 22" order, lowest priority
        {
            "customer": "Nitto Denko",
            "product_spec": "1.5mil PET / Acrylic PSA",
            "master_roll_width_inches": 22,
            "is_laminate_to_liner": False,
            "due_date": str(today + timedelta(days=14)),
            "priority": 3,
            "notes": "Large blanket PO. Schedule around priority orders.",
            "cuts": [
                {"cut_width_inches": 5.0, "quantity_feet": 5000},
                {"cut_width_inches": 3.0, "quantity_feet": 4000},
                {"cut_width_inches": 2.0, "quantity_feet": 3000},
            ]
        },
    ]

    for o in orders:
        create_order(token, o)

    print("\nDone. Check http://localhost/scheduler to see the schedule.")

if __name__ == "__main__":
    main()
