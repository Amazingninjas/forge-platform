import json
from typing import List, Dict, Any
from sqlmodel import Session, select
from core.llm import llm_client
from core.vectorstore import vector_store
from models.scheduler_kb import SchedulerMaterial, CoatingRule, SchedulerKBSession, SessionStatus

KB_EXTRACT_MODEL = "qwen2.5:7b"

_whisper_model = None

def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel
        _whisper_model = WhisperModel('small', device='cpu', compute_type='int8')
    return _whisper_model

def transcribe_audio(file_path: str) -> str:
    model = get_whisper_model()
    segments, _ = model.transcribe(file_path)
    return ' '.join([seg.text.strip() for seg in segments])

def _strip_fences(text: str) -> str:
    text = text.strip()
    if text.startswith('```'):
        lines = text.split('\n')
        # Drop first line (```json or ```) and last line if it's a fence
        start = 1
        end = len(lines)
        if lines[-1].strip().startswith('```'):
            end = -1
        text = '\n'.join(lines[start:end]).strip()
    return text

async def structure_with_llm(text: str) -> dict:
    prompt = (
        "You are extracting coating compatibility data from a manufacturing expert's notes.\n"
        "Return ONLY a JSON object — no explanation, no markdown, no code fences.\n\n"
        "Rules for the JSON:\n"
        "- Each substrate must be its OWN separate rule entry (do not combine substrates)\n"
        "- \"can_coat\" is true if the coating works on that substrate, false if it does not\n"
        "- \"conditions\" captures any speed, temperature, or process constraints mentioned\n\n"
        "JSON structure:\n"
        "{\"materials\": [{\"name\": \"...\", \"aliases\": [\"...\"], \"type\": \"coating\", \"notes\": \"...\"}], "
        "\"rules\": [{\"coating\": \"...\", \"substrate\": \"...\", \"can_coat\": true, \"conditions\": \"...\", \"notes\": \"...\"}]}\n\n"
        f"Expert notes:\n{text}"
    )
    messages = [
        {"role": "system", "content": "You extract structured JSON from manufacturing notes. Output only valid JSON."},
        {"role": "user", "content": prompt}
    ]
    try:
        response = await llm_client.chat_completion(messages, model=KB_EXTRACT_MODEL)
        cleaned = _strip_fences(response)
        return json.loads(cleaned, strict=False)
    except Exception as e:
        raw = response[:200] if 'response' in dir() else 'no response'
        print(f"KB Extract Error: {e!r} | Raw: {raw}")
        return {"materials": [], "rules": []}

async def ingest_kb_session(session_obj: SchedulerKBSession, text: str, db_session: Session):
    try:
        data = await structure_with_llm(text)
        
        # 1. Materials
        materials_count = 0
        for m in data.get('materials', []):
            name = m.get('name')
            if not name: continue
            
            # Case-insensitive check
            stmt = select(SchedulerMaterial).where(SchedulerMaterial.name == name)
            existing = db_session.exec(stmt).first()
            
            new_aliases = m.get('aliases', [])
            if existing:
                try:
                    current_aliases = json.loads(existing.aliases)
                except:
                    current_aliases = []
                
                combined = list(set(current_aliases + new_aliases))
                existing.aliases = json.dumps(combined)
                db_session.add(existing)
            else:
                new_material = SchedulerMaterial(
                    name=name,
                    aliases=json.dumps(new_aliases),
                    material_type=m.get('type', 'coating'),
                    notes=m.get('notes')
                )
                db_session.add(new_material)
            materials_count += 1
            
        # 2. Rules
        rules_count = 0
        for r in data.get('rules', []):
            rule = CoatingRule(
                coating=r.get('coating'),
                substrate=r.get('substrate'),
                can_coat=r.get('can_coat', True),
                conditions=r.get('conditions'),
                notes=r.get('notes'),
                approved=False,
                session_id=session_obj.id
            )
            db_session.add(rule)
            rules_count += 1
            
        # 3. Vector store embedding
        words = text.split()
        target_size = 400
        overlap = 50
        chunks = []
        chunk_idx = 0

        for i in range(0, len(words), target_size - overlap):
            chunk_words = words[i: i + target_size]
            chunk_text = ' '.join(chunk_words)

            embedding = await llm_client.get_embeddings(chunk_text)
            chunks.append({
                'id': f'scheduler_{session_obj.id}_c{chunk_idx}',
                'text': chunk_text,
                'embedding': embedding,
                'metadata': {
                    'session_id': session_obj.id,
                    'source_person': session_obj.source_person,
                    'type': 'scheduler_context'
                }
            })
            chunk_idx += 1
            if i + target_size >= len(words):
                break

        if chunks:
            vector_store.upsert_chunks('scheduler_context', chunks)
            
        session_obj.rules_extracted = rules_count
        session_obj.materials_extracted = materials_count
        session_obj.status = SessionStatus.READY
        session_obj.raw_text = text
        db_session.add(session_obj)
        db_session.commit()
        
    except Exception as e:
        print(f"Error ingesting KB session: {e}")
        session_obj.status = SessionStatus.ERROR
        db_session.add(session_obj)
        db_session.commit()
