import client from './client'

export interface Requisition {
  id: number
  title: string
  description: string
  category: 'equipment_repair' | 'supply_order' | 'safety' | 'maintenance' | 'other'
  department: string
  equipment_tag: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  status: 'open' | 'in_progress' | 'resolved'
  submitted_by: string
  assigned_to: string
  resolution_notes: string
  created_at: string
  updated_at: string
  resolved_at: string | null
}

export interface SimilarRequisition {
  id: number
  title: string
  equipment_tag: string
  category: string
  status: string
  resolution_notes: string
  resolved_at: string | null
  similarity_score: number
}

export interface RequisitionCreate {
  title: string
  description: string
  category: string
  department: string
  equipment_tag?: string
  priority: string
  submitted_by: string
}

export interface RequisitionUpdate {
  status?: string
  assigned_to?: string
  resolution_notes?: string
}

export const getRequisitions = async (params?: { status?: string, category?: string }) => {
  const resp = await client.get<Requisition[]>('/requisitions/', { params })
  return resp.data
}

export const getRequisition = async (id: number) => {
  const resp = await client.get<Requisition>(`/requisitions/${id}`)
  return resp.data
}

export const getSimilarRequisitions = async (id: number): Promise<SimilarRequisition[]> => {
  const resp = await client.get<SimilarRequisition[]>(`/requisitions/${id}/similar`)
  return resp.data
}

export const createRequisition = async (data: RequisitionCreate) => {
  const resp = await client.post<Requisition>('/requisitions/', data)
  return resp.data
}

export const updateRequisition = async (id: number, data: RequisitionUpdate) => {
  const resp = await client.patch<Requisition>(`/requisitions/${id}`, data)
  return resp.data
}

export const deleteRequisition = async (id: number) => {
  const resp = await client.delete(`/requisitions/${id}`)
  return resp.data
}

export const streamRequisitionInsights = (
  onChunk: (text: string) => void,
  onDone: () => void
) => {
  const token = localStorage.getItem('token')
  fetch('/api/requisitions/insights', {
    headers: {
      'Authorization': `Bearer ${token}`
    }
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
