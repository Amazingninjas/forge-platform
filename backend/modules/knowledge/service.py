import json
from typing import AsyncGenerator
from core.llm import llm_client
from core.vectorstore import vector_store

async def answer_knowledge_query(question: str) -> AsyncGenerator[str, None]:
    query_embedding = await llm_client.get_embeddings(question)
    results = vector_store.query_collection('knowledge_base', query_embedding, n_results=5)

    if not results:
        yield f"data: {json.dumps({'chunk': 'No relevant knowledge found in the knowledge base.'})}\n\n"
        yield f"data: {json.dumps({'done': True})}\n\n"
        return

    context_blocks = []
    sources = []
    seen = set()

    for res in results:
        meta = res['metadata']
        context_blocks.append(
            f"[Source: {meta['source_person']}, Topic: {meta['topic']}, Machine: {meta.get('machine', 'N/A')}]\n{res['text']}"
        )
        key = (meta['source_person'], meta['topic'], meta.get('machine', ''))
        if key not in seen:
            sources.append({
                'source_person': meta['source_person'],
                'topic': meta['topic'],
                'machine': meta.get('machine', '')
            })
            seen.add(key)

    context_string = "RELEVANT KNOWLEDGE ENTRIES:\n" + "\n\n".join(context_blocks)

    system_prompt = (
        'You are Forge Assistant, the factory knowledge base. You answer questions about '
        'manufacturing procedures, machine operations, process tips, and troubleshooting knowledge '
        'captured from experienced operators. Answer using ONLY the provided knowledge context. '
        'Attribute knowledge to the source person when relevant. Be practical and direct.'
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"{context_string}\n\nQUESTION: {question}"}
    ]

    async for chunk in llm_client.stream_chat(messages):
        if chunk:
            yield f"data: {json.dumps({'chunk': chunk})}\n\n"

    yield f"data: {json.dumps({'sources': sources})}\n\n"
    yield f"data: {json.dumps({'done': True})}\n\n"
