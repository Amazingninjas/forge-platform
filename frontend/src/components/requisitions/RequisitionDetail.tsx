import React, { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { X, Loader2, CheckCircle, Clock, AlertCircle, ChevronDown, ChevronUp, History } from 'lucide-react'
import { Requisition, updateRequisition, getSimilarRequisitions, SimilarRequisition } from '../../api/requisitions'

interface Props {
  requisition: Requisition | null
  onClose: () => void
}

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' }
]

const SimilarRequisitionCard: React.FC<{ item: SimilarRequisition }> = ({ item }) => {
  const [expanded, setExpanded] = useState(false)
  
  return (
    <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-3 space-y-2">
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-slate-200">{item.title}</h4>
          <div className="flex gap-2 items-center">
            <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono uppercase">
              {item.equipment_tag}
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
              item.status === 'resolved' ? 'bg-green-500/10 text-green-500' : 'bg-amber-500/10 text-amber-500'
            }`}>
              {item.status}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-black text-amber-500 uppercase">Match</div>
          <div className="text-xs font-bold text-slate-300">{Math.round(item.similarity_score * 100)}%</div>
        </div>
      </div>
      
      {item.resolution_notes && (
        <div className="mt-2 pt-2 border-t border-slate-800/50">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Resolution</span>
            <button 
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="text-slate-500 hover:text-slate-300 transition-colors"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
          <p className={`text-xs text-slate-400 ${expanded ? '' : 'line-clamp-2'}`}>
            {item.resolution_notes}
          </p>
        </div>
      )}
    </div>
  )
}

const RequisitionDetail: React.FC<Props> = ({ requisition, onClose }) => {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')

  const { data: similarIssues, isLoading: isLoadingSimilar } = useQuery({
    queryKey: ['similar', requisition?.id],
    queryFn: () => getSimilarRequisitions(requisition!.id),
    enabled: !!requisition?.id
  })

  useEffect(() => {
    if (requisition) {
      setStatus(requisition.status)
      setAssignedTo(requisition.assigned_to)
      setResolutionNotes(requisition.resolution_notes)
    }
  }, [requisition])

  const mutation = useMutation({
    mutationFn: (data: any) => updateRequisition(requisition!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requisitions'] })
      onClose()
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    mutation.mutate({ status, assigned_to: assignedTo, resolution_notes: resolutionNotes })
  }

  if (!requisition) return null

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-800/30">
          <div>
            <h2 className="text-xl font-bold text-slate-100">{requisition.title}</h2>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">
              {requisition.category.replace('_', ' ')} • {requisition.department}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto">
          <div className="space-y-4">
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4">
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">Description</label>
              <p className="text-slate-300 text-sm whitespace-pre-wrap">{requisition.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-slate-500 block text-[10px] font-black uppercase tracking-wider mb-1">Equipment</span>
                <span className="text-slate-200 font-medium">{requisition.equipment_tag || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-black uppercase tracking-wider mb-1">Priority</span>
                <span className={`font-bold capitalize ${
                  requisition.priority === 'critical' ? 'text-red-500' :
                  requisition.priority === 'high' ? 'text-orange-500' :
                  requisition.priority === 'medium' ? 'text-yellow-500' : 'text-green-500'
                }`}>
                  {requisition.priority}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-black uppercase tracking-wider mb-1">Submitted By</span>
                <span className="text-slate-200">{requisition.submitted_by}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-black uppercase tracking-wider mb-1">Created At</span>
                <span className="text-slate-200">{new Date(requisition.created_at).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <hr className="border-slate-800" />

          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-amber-500 uppercase tracking-widest">Similar Past Issues</h3>
            </div>

            {isLoadingSimilar ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
              </div>
            ) : similarIssues?.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No similar issues found in history.</p>
            ) : (
              <div className="space-y-3">
                {similarIssues?.map(item => (
                  <SimilarRequisitionCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>

          <hr className="border-slate-800" />

          <div className="space-y-4">
            <h3 className="text-sm font-bold text-amber-500 uppercase tracking-widest">Update Progress</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Status</label>
                <select value={status} onChange={e => setStatus(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500">
                  {STATUSES.map(s => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Assigned To</label>
                <input type="text" value={assignedTo} onChange={e => setAssignedTo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
                  placeholder="Technician name" />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Resolution Notes</label>
              <textarea rows={3} value={resolutionNotes} onChange={e => setResolutionNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
                placeholder="Details about the fix or resolution..." />
            </div>

            {requisition.resolved_at && (
              <div className="flex items-center gap-2 text-green-500 text-xs font-bold">
                <CheckCircle className="w-4 h-4" />
                Resolved at {new Date(requisition.resolved_at).toLocaleString()}
              </div>
            )}
          </div>

          <div className="flex gap-4 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2 border border-slate-700 rounded-lg font-bold text-slate-400 hover:bg-slate-800">
              Close
            </button>
            <button disabled={mutation.isPending} type="submit"
              className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2">
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default RequisitionDetail
