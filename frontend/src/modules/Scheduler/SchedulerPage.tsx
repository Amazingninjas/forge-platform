import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Plus, Calendar, Clock, BarChart3, Download } from 'lucide-react'
import { getSchedule, exportScheduleCsv } from '../../api/scheduler'
import OrderList from './OrderList'
import ConflictPanel from './ConflictPanel'
import NewOrderModal from './NewOrderModal'

const SchedulerPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { data: schedule, isLoading } = useQuery({ 
    queryKey: ['schedule'], 
    queryFn: getSchedule,
    refetchInterval: 30000 // Refresh every 30s
  })

  const conflictCount = schedule?.conflicts.length || 0

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white italic">Order Scheduler</h1>
          <p className="text-slate-400 mt-1 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            Real-time production allocation and machine scheduling.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => exportScheduleCsv().catch(console.error)}
            className="border border-slate-700 hover:border-slate-600 text-slate-400 hover:text-slate-200 font-bold px-4 py-3 rounded-xl transition-all flex items-center gap-2 uppercase tracking-tighter text-xs"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-6 py-3 rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 uppercase tracking-tighter"
          >
            <Plus className="w-5 h-5" /> New Production Order
          </button>
        </div>
      </div>

      {/* Conflict Alert Banner */}
      {conflictCount > 0 && (
        <div className="bg-red-500/10 border border-red-500/50 p-4 rounded-xl flex items-center gap-4 animate-pulse">
          <div className="bg-red-500 p-2 rounded-lg">
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h4 className="text-red-500 font-bold uppercase text-xs tracking-[0.2em]">Schedule Conflict Detected</h4>
            <p className="text-slate-200 text-sm">
              There are <span className="font-bold underline">{conflictCount}</span> active conflicts. {schedule?.conflicts[0].message}
            </p>
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Active Orders</div>
          <div className="text-2xl font-bold text-white">{schedule?.orders.length || 0}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Jobs Queued</div>
          <div className="text-2xl font-bold text-white">
            {schedule?.orders.reduce((acc, o) => acc + (o.jobs ?? []).filter(j => j.status !== 'complete').length, 0) || 0}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Conflicts</div>
          <div className={`text-2xl font-bold ${conflictCount > 0 ? 'text-red-500' : 'text-green-500'}`}>
            {conflictCount}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">System Load</div>
          <div className="text-2xl font-bold text-amber-500">84%</div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold uppercase tracking-widest text-slate-300">Production Queue</h2>
          </div>
          <OrderList />
        </div>
        
        <div className="lg:col-span-1 h-full">
           <ConflictPanel conflicts={schedule?.conflicts || []} />
        </div>
      </div>

      <NewOrderModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  )
}

export default SchedulerPage
