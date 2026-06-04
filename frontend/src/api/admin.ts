import client from './client'

export const getMachines = async () => {
  const response = await client.get('/admin/machines')
  return response.data
}

export const createMachine = async (machine: any) => {
  const response = await client.post('/admin/machines', machine)
  return response.data
}

export const updateMachine = async ({ id, ...machine }: any) => {
  const response = await client.put(`/admin/machines/${id}`, machine)
  return response.data
}

export const getUsers = async () => {
  const response = await client.get('/admin/users')
  return response.data
}

export const createUser = async (user: any) => {
  const response = await client.post('/admin/users', user)
  return response.data
}

export const getStatus = async () => {
  const response = await client.get('/admin/status')
  return response.data
}
