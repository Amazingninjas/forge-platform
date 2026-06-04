import client from './client'

export const login = async (username: string, password: string) => {
  const formData = new FormData()
  formData.append('username', username)
  formData.append('password', password)
  
  const response = await client.post('/auth/login', formData)
  return response.data
}

export const getMe = async () => {
  const response = await client.get('/auth/me')
  return response.data
}
