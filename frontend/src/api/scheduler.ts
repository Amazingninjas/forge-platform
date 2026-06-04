import client from './client'

export interface OrderCut {
  id: number
  cut_width_inches: number
  quantity_feet: number
  quantity_msi: number
  cuts_per_pass: number
}

export interface Job {
  id: number
  order_id: number
  machine_id: number
  job_type: string
  seq_number: number
  scheduled_start: string | null
  scheduled_end: string | null
  duration_hours: number
  status: string
  notes: string
}

export interface ShippingWindow {
  id: number
  order_id: number
  scheduled_ship_date: string
  carrier: string
  status: string
}

export interface Order {
  id: number
  customer: string
  product_spec: string
  master_roll_width_inches: number
  is_laminate_to_liner: boolean
  quantity_msi: number
  due_date: string
  priority: number
  status: string
  notes: string
  created_at: string
  jobs: Job[]
  shipping: ShippingWindow | null
  cuts: OrderCut[]
}

export interface Conflict {
  order_id: number
  message: string
  severity: string
}

export interface CutLineCreate {
  cut_width_inches: number
  quantity_feet: number
}

export interface OrderCreate {
  customer: string
  product_spec: string
  master_roll_width_inches: number
  is_laminate_to_liner: boolean
  due_date: string
  priority: number
  notes: string
  cuts: CutLineCreate[]
}

export const getOrders = async (): Promise<Order[]> => {
  const response = await client.get('/scheduler/orders')
  return response.data
}

export const createOrder = async (data: OrderCreate): Promise<Order> => {
  const response = await client.post('/scheduler/orders', data)
  return response.data
}

export const getOrder = async (id: number): Promise<Order> => {
  const response = await client.get(`/scheduler/orders/${id}`)
  return response.data
}

export const updateOrderStatus = async (id: number, status: string): Promise<Order> => {
  const response = await client.put(`/scheduler/orders/${id}/status`, { status })
  return response.data
}

export const deleteOrder = async (id: number): Promise<void> => {
  await client.delete(`/scheduler/orders/${id}`)
}

export const getSchedule = async (): Promise<{ orders: Order[], conflicts: Conflict[] }> => {
  const response = await client.get('/scheduler/schedule')
  return response.data
}

export const exportScheduleCsv = async (): Promise<void> => {
  const token = localStorage.getItem('token')
  const response = await fetch('/api/scheduler/schedule/export', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  if (!response.ok) throw new Error('Export failed')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `forge_schedule_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export const streamScheduleQuery = (
  question: string,
  onChunk: (text: string) => void,
  onDone: () => void
) => {
  const token = localStorage.getItem('token')
  fetch('/api/scheduler/schedule/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ question })
  }).then(response => {
    const reader = response.body?.getReader()
    const decoder = new TextDecoder()
    if (!reader) return
    function read() {
      reader!.read().then(({ done, value }) => {
        if (done) { onDone(); return }
        const chunk = decoder.decode(value, { stream: true })
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.chunk) onChunk(data.chunk)
            } catch {}
          }
        }
        read()
      })
    }
    read()
  }).catch(() => onDone())
}
