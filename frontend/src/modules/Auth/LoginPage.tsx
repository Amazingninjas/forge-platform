import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Hammer, Loader2, AlertCircle } from 'lucide-react'
import { login as apiLogin } from '../../api/auth'

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    
    try {
      const data = await apiLogin(username, password)
      localStorage.setItem('token', data.access_token)
      navigate('/scheduler')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed. Please check credentials.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 px-4">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600" />
      
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-block bg-amber-500 p-4 rounded-2xl shadow-[0_0_40px_rgba(245,158,11,0.2)] mb-6">
            <Hammer className="w-12 h-12 text-slate-950" />
          </div>
          <h1 className="text-4xl font-black text-slate-100 tracking-tight mb-2 italic">FORGE</h1>
          <p className="text-slate-400 font-medium">Manufacturing Intelligence Platform</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg flex items-center gap-3 text-sm">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-slate-100 focus:outline-none focus:border-amber-500 transition-colors"
                placeholder="Enter username"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-300 mb-2 uppercase tracking-wide">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-slate-100 focus:outline-none focus:border-amber-500 transition-colors"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-3.5 rounded-lg shadow-[0_0_20px_rgba(245,158,11,0.2)] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'SIGN IN'
              )}
            </button>
          </form>
        </div>
        
        <p className="mt-8 text-center text-slate-500 text-xs font-medium tracking-widest uppercase">
          &copy; 2024 Forge Industrial Systems
        </p>
      </div>
    </div>
  )
}

export default LoginPage
