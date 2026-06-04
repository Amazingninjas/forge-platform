import client from './client'

export interface KnowledgeEntry {
  id: number
  source_person: string
  capture_method: 'voice' | 'text'
  topic: string
  machine_id: number | null
  material: string
  raw_transcript: string
  chunk_count: number
  status: 'processing' | 'ready' | 'error'
  captured_at: string
}

export interface KnowledgeSource {
  source_person: string
  topic: string
  machine: string
}

export const captureVoice = async (sourcePerson: string, audioBlob: Blob): Promise<KnowledgeEntry> => {
  const formData = new FormData()
  formData.append('file', audioBlob, 'recording.webm')
  const token = localStorage.getItem('token')
  const response = await fetch(`/api/knowledge/capture/voice?source_person=${encodeURIComponent(sourcePerson)}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: formData
  })
  if (!response.ok) throw new Error('Voice capture failed')
  return response.json()
}

export const captureText = async (data: {
  source_person: string
  topic: string
  material: string
  content: string
}): Promise<KnowledgeEntry> => {
  const token = localStorage.getItem('token')
  const response = await fetch('/api/knowledge/capture/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(data)
  })
  if (!response.ok) throw new Error('Text capture failed')
  return response.json()
}

export const getEntries = async (filters?: { source_person?: string; topic?: string }): Promise<KnowledgeEntry[]> => {
  const params = new URLSearchParams()
  if (filters?.source_person) params.append('source_person', filters.source_person)
  if (filters?.topic) params.append('topic', filters.topic)
  const query = params.toString()
  const response = await client.get(`/knowledge/entries${query ? '?' + query : ''}`)
  return response.data
}

export const deleteEntry = async (id: number): Promise<void> => {
  await client.delete(`/knowledge/entries/${id}`)
}

export const streamKnowledgeQuery = (
  question: string,
  onChunk: (text: string) => void,
  onSources: (sources: KnowledgeSource[]) => void,
  onDone: () => void
): void => {
  const token = localStorage.getItem('token')
  fetch('/api/knowledge/query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ question })
  }).then(response => {
    const reader = response.body?.getReader()
    const decoder = new TextDecoder()
    if (!reader) return

    function read() {
      reader!.read().then(({ done, value }) => {
        if (done) { onDone(); return }
        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.chunk) onChunk(data.chunk)
              if (data.sources) onSources(data.sources)
              if (data.done) { onDone(); return }
            } catch (e) {
              console.error('SSE parse error', e)
            }
          }
        }
        read()
      })
    }
    read()
  }).catch(err => { console.error('SSE error', err); onDone() })
}
