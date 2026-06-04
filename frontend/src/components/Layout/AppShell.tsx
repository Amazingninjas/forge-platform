import React from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { Hammer, Calendar, Search, BookOpen, Settings, LogOut, ClipboardList, Database } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getMe } from '../../api/auth'
import client from '../../api/client'

const AppShell: React.FC = () => {
  const navigate = useNavigate()
  const { data: user } = useQuery({ queryKey: ['me'], queryFn: getMe })
  
  const { data: health } = useQuery({ 
    queryKey: ['health'], 
    queryFn: async () => {
      const resp = await client.get('/health')
      return resp.data
    },
    refetchInterval: 30000
  })

  const handleLogout = () => {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const navItems = [
    { to: '/scheduler', icon: <Calendar className="w-5 h-5" />, label: 'Scheduler' },
    { to: '/rnd', icon: <Search className="w-5 h-5" />, label: 'R&D Search' },
    { to: '/knowledge', icon: <BookOpen className="w-5 h-5" />, label: 'Knowledge Hub' },
    { to: '/scheduler-kb', icon: <Database className="w-5 h-5" />, label: 'Scheduler KB' },
    { to: '/requisitions', icon: <ClipboardList className="w-5 h-5" />, label: 'Requisitions' },
  ]

  if (user?.role === 'admin') {
    navItems.push({ to: '/admin', icon: <Settings className="w-5 h-5" />, label: 'Admin' })
  }

  const isHealthy = health?.ollama && health?.chromadb

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between px-6 sticky top-0 z-10 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="bg-amber-500 p-1.5 rounded-lg shadow-[0_0_15px_rgba(245,158,11,0.3)]">
            <Hammer className="w-6 h-6 text-slate-950" />
          </div>
          <span className="font-bold text-xl tracking-tight">FORGE</span>
        </div>

        <nav className="flex items-center gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `
                flex items-center gap-2 px-4 py-2 rounded-md transition-all duration-200
                ${isActive 
                  ? 'bg-amber-500/10 text-amber-500' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}
              `}
            >
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{user?.role}</span>
            <span className="text-sm font-medium text-slate-200">{user?.username}</span>
          </div>
          <div className="flex items-center gap-2 pl-4 border-l border-slate-800">
            <div 
              className={`w-2.5 h-2.5 rounded-full shadow-[0_0_8px] ${isHealthy ? 'bg-green-500 shadow-green-500/50' : 'bg-red-500 shadow-red-500/50'}`} 
              title={isHealthy ? 'Systems Online' : 'System Issues Detected'}
            />
            <button 
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-amber-500 transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-8">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default AppShell
