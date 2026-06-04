import json
import asyncio
from typing import Optional
from sqlmodel import Session
from core.llm import llm_client
from core.vectorstore import vector_store
from models.knowledge import KnowledgeEntry, KnowledgeStatus

_whisper_model = None

def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel
        _whisper_model = WhisperModel('small', device='cpu', compute_type='int8')
    return _whisper_model

def transcribe_audio(file_path: str) -> str:
    """Synchronous - called via asyncio.to_thread in async context."""
    model = get_whisper_model()
    segments, _ = model.transcribe(file_path)
    return ' '.join([seg.text.strip() for seg in segments])

async def structure_with_llm(transcript: str) -> dict:
    """Ask LLM to extract structured metadata from transcript."""
    template = {
        "topic": "brief topic label under 50 chars",
        "material": "any substrate or material mentioned, empty string if none",
        "machine": "any machine mentioned like coater/laminator/slitter, empty string if none",
        "summary": "2-3 sentence structured summary of the key knowledge"
    }
    messages = [
        {
            "role": "system",
            "content": "You are an expert at structuring manufacturing knowledge. Extract key information from the transcript. Respond ONLY with valid JSON, no other text, no markdown."
        },
        {
            "role": "user",
            "content": f"Transcript: {transcript}\n\nExtract and return ONLY this JSON structure:\n{json.dumps(template)}"
        }
    ]
    try:
        response = await llm_client.chat_completion(messages)
        # Strip any markdown code fences if present
        response = response.strip()
        if response.startswith('```'):
            lines = response.split('\n')
            if lines[0].startswith('```json'):
                 response = '\n'.join(lines[1:-1])
            else:
                 response = '\n'.join(lines[1:-1])
        return json.loads(response)
    except Exception:
        return {
            "topic": "Unknown",
            "material": "",
            "machine": "",
            "summary": transcript[:500]
        }

async def ingest_knowledge_entry(entry: KnowledgeEntry, text_content: str, session: Session) -> int:
    """
    Embed and store knowledge entry in ChromaDB. Updates entry status in DB.
    text_content is the raw transcript (voice) or direct text (text capture).
    """
    try:
        structure = await structure_with_llm(text_content)
        entry.raw_transcript = text_content
        entry.topic = structure.get('topic', '')
        entry.material = structure.get('material', '')

        # Chunk the text
        words = text_content.split()
        target_size = 400
        overlap = 50
        chunks = []
        chunk_idx = 0

        for i in range(0, len(words), target_size - overlap):
            chunk_words = words[i: i + target_size]
            chunk_text = ' '.join(chunk_words)

            embedding = await llm_client.get_embeddings(chunk_text)
            chunks.append({
                'id': f'knowledge_{entry.id}_c{chunk_idx}',
                'text': chunk_text,
                'embedding': embedding,
                'metadata': {
                    'entry_id': entry.id,
                    'source_person': entry.source_person,
                    'topic': entry.topic,
                    'machine': structure.get('machine', ''),
                    'material': entry.material,
                    'capture_method': entry.capture_method.value
                }
            })
            chunk_idx += 1
            if i + target_size >= len(words):
                break

        if chunks:
            vector_store.upsert_chunks('knowledge_base', chunks)

        entry.chunk_count = len(chunks)
        entry.status = KnowledgeStatus.READY
        session.add(entry)
        session.commit()
        return len(chunks)

    except Exception as e:
        entry.status = KnowledgeStatus.ERROR
        session.add(entry)
        session.commit()
        raise e
