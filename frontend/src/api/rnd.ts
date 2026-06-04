import client from './client'

export interface RndDocument {
  id: number
  filename: string
  file_path: string
  doc_type: 'rnd' | 'rca'
  chunk_count: number
  status: 'processing' | 'ready' | 'error'
  uploaded_at: string
}

export interface Source {
  filename: string
  doc_type: string
  page?: number
}

export const uploadDocument = async (file: File, docType: string): Promise<RndDocument> => {
  const formData = new FormData()
  formData.append('file', file)
  
  const token = localStorage.getItem('token')
  
  const response = await fetch(`/api/rnd/upload?doc_type=${docType}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  })
  
  if (!response.ok) {
    throw new Error('Upload failed')
  }
  
  return response.json()
}

export const getDocuments = async (): Promise<RndDocument[]> => {
  const response = await client.get('/rnd/documents')
  return response.data
}

export const deleteDocument = async (id: number): Promise<void> => {
  await client.delete(`/rnd/documents/${id}`)
}

export const streamRndQuery = (
  question: string,
  onChunk: (text: string) => void,
  onSources: (sources: Source[]) => void,
  onDone: () => void
) => {
  const token = localStorage.getItem('token')
  
  fetch('/api/rnd/query', {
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
        if (done) {
          onDone()
          return
        }
        
        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.chunk) {
                onChunk(data.chunk)
              }
              if (data.sources) {
                onSources(data.sources)
              }
              if (data.done) {
                onDone()
                return
              }
            } catch (e) {
              console.error('Error parsing SSE data', e)
            }
          }
        }
        read()
      })
    }
    read()
  }).catch(error => {
    console.error('SSE Error:', error)
    onDone()
  })
}
