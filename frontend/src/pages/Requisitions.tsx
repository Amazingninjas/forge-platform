import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, ClipboardList, Filter, Clock, CheckCircle, AlertCircle, Wrench } from 'lucide-react'
import { getRequisitions, Requisition } from '../api/requisitions'
import RequisitionForm from '../components/requisitions/RequisitionForm'
import RequisitionDetail from '../components/requisitions/RequisitionDetail'
import InsightsPanel from '../components/requisitions/InsightsPanel'

const Requisitions: React.FC = () => {
  const [activeStatus, setActiveStatus] = useState<string>('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [selectedReq, setSelectedReq] = useState<Requisition | null>(null)

  const { data: requisitions, isLoading } = useQuery({
    queryKey: ['requisitions', activeStatus],
    queryFn: () => getRequisitions({ status: activeStatus === 'all' ? undefined : activeStatus })
  })

  const statusTabs = [
    { id: 'all', label: 'All' },
    { id: 'open', label: 'Open' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'resolved', label: 'Resolved' }
  ]

  const getPriorityColor = (p: string) => {
    switch (p) {
      case 'critical': return 'bg-red-500/10 text-red-500 border-red-500/20'
      case 'high': return 'bg-orange-500/10 text-orange-500 border-orange-500/20'
      case 'medium': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
      default: return 'bg-green-500/10 text-green-500 border-green-500/20'
    }
  }

  return (
    <div className="flex gap-8 h-[calc(100vh-160px)]">
      {/* Main List Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-black text-slate-100 flex items-center gap-3">
              <ClipboardList className="text-amber-500 w-8 h-8" />
              REQUISITIONS
            </h1>
            <p className="text-slate-500 mt-1 font-medium">Digital work orders and supply requests</p>
          </div>
          <button
            onClick={() => setIsFormOpen(true)}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-5 h-5" />
            New Requisition
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-1 bg-slate-900/50 p-1 rounded-xl border border-slate-800 mb-6 w-fit">
          {statusTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveStatus(tab.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                activeStatus === tab.id 
                  ? 'bg-slate-800 text-amber-500 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Table/List */}
        <div className="flex-1 overflow-y-auto bg-slate-900/30 border border-slate-800 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="h-full flex items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500" />
            </div>
          ) : requisitions?.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <ClipboardList className="w-16 h-16 opacity-10" />
              <p className="text-lg font-medium">No requisitions found.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 z-10">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Title & Category</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Department</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Equipment</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Priority</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Submitted By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {requisitions?.map(req => (
                  <tr 
                    key={req.id} 
                    onClick={() => setSelectedReq(req)}
                    className="hover:bg-amber-500/5 cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-200 group-hover:text-amber-500 transition-colors">{req.title}</div>
                      <div className="text-[10px] uppercase font-black text-slate-500 mt-0.5 tracking-tight">{req.category.replace('_', ' ')}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-400 font-medium">{req.department}</td>
                    <td className="px-6 py-4">
                      {req.equipment_tag ? (
                        <div className="flex items-center gap-1.5 text-slate-300 bg-slate-800/50 px-2 py-1 rounded border border-slate-700 w-fit text-xs font-bold">
                          <Wrench className="w-3 h-3 text-amber-500" />
                          {req.equipment_tag}
                        </div>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${getPriorityColor(req.priority)}`}>
                        {req.priority}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {req.status === 'open' && <AlertCircle className="w-4 h-4 text-slate-500" />}
                        {req.status === 'in_progress' && <Clock className="w-4 h-4 text-amber-500 animate-pulse" />}
                        {req.status === 'resolved' && <CheckCircle className="w-4 h-4 text-green-500" />}
                        <span className={`text-sm font-bold capitalize ${
                          req.status === 'resolved' ? 'text-green-500' : 
                          req.status === 'in_progress' ? 'text-amber-500' : 'text-slate-400'
                        }`}>
                          {req.status.replace('_', ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-slate-300 font-medium">{req.submitted_by}</div>
                      <div className="text-[10px] text-slate-500">{new Date(req.created_at).toLocaleDateString()}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Side Intelligence Panel */}
      <div className="w-80 flex-shrink-0">
        <InsightsPanel />
      </div>

      {/* Modals */}
      <RequisitionForm 
        isOpen={isFormOpen} 
        onClose={() => setIsFormOpen(false)} 
      />
      <RequisitionDetail 
        requisition={selectedReq} 
        onClose={() => setSelectedReq(null)} 
      />
    </div>
  )
}

export default Requisitions
