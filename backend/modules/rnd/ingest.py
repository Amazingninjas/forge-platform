import pdfplumber
from docx import Document as DocxDoc
import asyncio
import os
import json
from pathlib import Path
from typing import List, Tuple, Any, Dict
from sqlmodel import Session

from core.llm import llm_client
from core.vectorstore import vector_store
from models.document import Document, DocStatus

async def ingest_document(doc: Document, session: Session) -> int:
    try:
        pages: List[Tuple[int, str]] = []
        ext = Path(doc.file_path).suffix.lower()

        if ext == '.pdf':
            with pdfplumber.open(doc.file_path) as pdf:
                for i, page in enumerate(pdf.pages):
                    text = page.extract_text()
                    if text:
                        pages.append((i + 1, text))
        elif ext == '.docx':
            docx_doc = DocxDoc(doc.file_path)
            full_text = "\n".join([para.text for para in docx_doc.paragraphs])
            pages.append((1, full_text))
        elif ext in ['.txt', '.md']:
            with open(doc.file_path, 'r', encoding='utf-8') as f:
                pages.append((1, f.read()))
        else:
            raise ValueError(f"Unsupported file extension: {ext}")

        # Chunking: ~400 words per chunk, ~50 word overlap
        chunks: List[Dict[str, Any]] = []
        target_size = 400
        overlap = 50

        for page_num, page_text in pages:
            words = page_text.split()
            if not words:
                continue
                
            for i in range(0, len(words), target_size - overlap):
                chunk_words = words[i : i + target_size]
                chunk_text = " ".join(chunk_words)
                chunk_idx = len(chunks)
                
                embedding = await llm_client.get_embeddings(chunk_text)
                
                chunks.append({
                    "id": f"doc_{doc.id}_p{page_num}_c{chunk_idx}",
                    "text": chunk_text,
                    "embedding": embedding,
                    "metadata": {
                        "doc_id": doc.id,
                        "filename": doc.filename,
                        "doc_type": doc.doc_type.value,
                        "page": page_num,
                        "chunk_index": chunk_idx
                    }
                })
                
                if i + target_size >= len(words):
                    break

        if chunks:
            vector_store.upsert_chunks('rnd_documents', chunks)

        doc.status = DocStatus.READY
        doc.chunk_count = len(chunks)
        session.add(doc)
        session.commit()
        return len(chunks)

    except Exception as e:
        doc.status = DocStatus.ERROR
        session.add(doc)
        session.commit()
        raise e
