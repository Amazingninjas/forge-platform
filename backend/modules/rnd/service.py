import json
from typing import AsyncGenerator, List, Dict, Any
from core.llm import llm_client
from core.vectorstore import vector_store

async def answer_rnd_query(question: str) -> AsyncGenerator[str, None]:
    # 1. Embed the question
    query_embedding = await llm_client.get_embeddings(question)
    
    # 2. Search ChromaDB
    results = vector_store.query_collection('rnd_documents', query_embedding, n_results=5)
    
    # 3. If no results, yield JSON chunk and return
    if not results:
        yield f"data: {json.dumps({'chunk': 'No relevant documents found in the R&D library.'})}\n\n"
        yield f"data: {json.dumps({'done': True})}\n\n"
        return

    # 4. Build context string from results
    context_blocks = []
    sources = []
    seen_sources = set()

    for res in results:
        meta = res['metadata']
        context_blocks.append(f"[Source: {meta['filename']}, Page: {meta['page']}]\n{res['text']}")
        
        source_key = (meta['filename'], meta['doc_type'], meta.get('page'))
        if source_key not in seen_sources:
            sources.append({
                "filename": meta['filename'],
                "doc_type": meta['doc_type'],
                "page": meta.get('page')
            })
            seen_sources.add(source_key)

    context_string = "RELEVANT DOCUMENTS:\n" + "\n\n".join(context_blocks)

    # 5. System prompt
    system_prompt = (
        'You are Forge Assistant, the R&D knowledge base. You answer questions about '
        'manufacturing trials, coating processes, RCA reports, and technical specifications. '
        'Answer using ONLY the provided document context. Cite sources by filename. '
        'Be concise and technical.'
    )
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"{context_string}\n\nQUESTION: {question}"}
    ]

    # 7. Stream the LLM response
    async for chunk in llm_client.stream_chat(messages):
        if chunk:
            yield f"data: {json.dumps({'chunk': chunk})}\n\n"

    # 8. Yield sources
    yield f"data: {json.dumps({'sources': sources})}\n\n"

    # 9. Done
    yield f"data: {json.dumps({'done': True})}\n\n"
