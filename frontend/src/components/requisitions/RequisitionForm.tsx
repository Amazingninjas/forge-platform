import React, { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Loader2, Info } from 'lucide-react'
import { createRequisition, RequisitionCreate } from '../../api/requisitions'

interface Props {
  isOpen: boolean
  onClose: () => void
}

const CATEGORIES = [
  { value: 'equipment_repair', label: 'Equipment Repair' },
  { value: 'supply_order', label: 'Supply Order' },
  { value: 'safety', label: 'Safety' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'other', label: 'Other' }
]

const PRIORITIES = [
  { value: 'low', label: 'Low', color: 'bg-green-500/20 text-green-500 border-green-500/50' },
  { value: 'medium', label: 'Medium', color: 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50' },
  { value: 'high', label: 'High', color: 'bg-orange-500/20 text-orange-500 border-orange-500/50' },
  { value: 'critical', label: 'Critical', color: 'bg-red-500/20 text-red-500 border-red-500/50' }
]

const RequisitionForm: React.FC<Props> = ({ isOpen, onClose }) => {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('equipment_repair')
  const [department, setDepartment] = useState('')
  const [equipmentTag, setEquipmentTag] = useState('')
  const [priority, setPriority] = useState('medium')
  const [submittedBy, setSubmittedBy] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: createRequisition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requisitions'] })
      resetForm()
      onClose()
    },
    onError: (err: any) => {
      setError(err.response?.data?.detail || 'Failed to create requisition')
    }
  })

  function resetForm() {
    setTitle(''); setDescription(''); setCategory('equipment_repair')
    setDepartment(''); setEquipmentTag(''); setPriority('medium')
    setSubmittedBy(''); setError(null)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload: RequisitionCreate = {
      title, description, category, department,
      equipment_tag: equipmentTag, priority, submitted_by: submittedBy
    }
    mutation.mutate(payload)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-800/30">
          <h2 className="text-xl font-bold text-amber-500">New Requisition</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-sm flex items-center gap-2">
              <Info className="w-4 h-4" /> {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Title</label>
            <input required type="text" value={title} onChange={e => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
              placeholder="e.g. Repair Coater 2 Pump" />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Description</label>
            <textarea required rows={3} value={description} onChange={e => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
              placeholder="Provide details about the request..." />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500">
                {CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500">
                {PRIORITIES.map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Department</label>
              <input required type="text" value={department} onChange={e => setDepartment(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
                placeholder="e.g. Production" />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Equipment Tag (Optional)</label>
              <input type="text" value={equipmentTag} onChange={e => setEquipmentTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
                placeholder="e.g. Coater 2" />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Submitted By</label>
            <input required type="text" value={submittedBy} onChange={e => setSubmittedBy(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
              placeholder="Your name" />
          </div>

          <div className="flex gap-4 pt-4">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2 border border-slate-700 rounded-lg font-bold text-slate-400 hover:bg-slate-800">
              Cancel
            </button>
            <button disabled={mutation.isPending} type="submit"
              className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2">
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Requisition
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default RequisitionForm
