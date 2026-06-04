import client from './client'

export interface Job {
  id: number
  order_id: number
  machine_id: number
  job_type: string
  seq_number: number
  scheduled_start: string | null
  scheduled_end: string | null
  duration_hours: float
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
  quantity_lbs: number
  due_date: string
  priority: number
  status: string
  notes: string
  created_at: string
  jobs: Job[]
  shipping: ShippingWindow | null
}

export interface Conflict {
  order_id: number
  message: string
  severity: string
}

export interface OrderCreate {
  customer: string
  product_spec: string
  quantity_lbs: number
  due_date: string
  priority?: number
  notes?: string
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

export const streamScheduleQuery = (
  question: string,
  onChunk: (text: string) => void,
  onDone: () => void
) => {
  const token = localStorage.getItem('token')
  
  fetch('/api/scheduler/schedule/query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': \`Bearer \${token}\`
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
