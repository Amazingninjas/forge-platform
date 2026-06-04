import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Cpu, Plus, Loader2, ShieldCheck, Activity, Gauge, Pencil } from 'lucide-react'
import { getMachines, createMachine, updateMachine, getUsers, createUser, getStatus } from '../../api/admin'

const AdminPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'machines' | 'users' | 'status'>('status')
  const queryClient = useQueryClient()

  const { data: machines, isLoading: machinesLoading } = useQuery({ queryKey: ['machines'], queryFn: getMachines, enabled: activeTab === 'machines' })
  const { data: users, isLoading: usersLoading } = useQuery({ queryKey: ['users'], queryFn: getUsers, enabled: activeTab === 'users' })
  const { data: status, isLoading: statusLoading } = useQuery({ queryKey: ['status'], queryFn: getStatus, enabled: activeTab === 'status' })

  const [showMachineModal, setShowMachineModal] = useState(false)
  const [machineForm, setMachineForm] = useState({ 
    name: '', 
    type: 'coater',
    feet_per_min: 100,
    max_width_inches: 60
  })

  const [editingMachine, setEditingMachine] = useState<any>(null)
  const [editForm, setEditForm] = useState({ name: '', type: 'coater', feet_per_min: 100, max_width_inches: 60 })

  const addMachineMutation = useMutation({
    mutationFn: createMachine,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines'] })
      setShowMachineModal(false)
      setMachineForm({ name: '', type: 'coater', feet_per_min: 100, max_width_inches: 60 })
    }
  })

  const editMachineMutation = useMutation({
    mutationFn: updateMachine,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines'] })
      setEditingMachine(null)
    }
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white italic">Control Center</h1>
          <p className="text-slate-400 mt-1 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-500" />
            Platform administration and system health.
          </p>
        </div>
      </div>

      <div className="flex gap-1 bg-slate-900 p-1 rounded-xl w-fit border border-slate-800">
        <button 
          onClick={() => setActiveTab('status')}
          className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'status' ? 'bg-slate-800 text-amber-500 shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Activity className="w-4 h-4" /> System Status
        </button>
        <button 
          onClick={() => setActiveTab('machines')}
          className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'machines' ? 'bg-slate-800 text-amber-500 shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Cpu className="w-4 h-4" /> Machines
        </button>
        <button 
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'users' ? 'bg-slate-800 text-amber-500 shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Users className="w-4 h-4" /> Users
        </button>
      </div>

      <div className="mt-6">
        {activeTab === 'status' && (
          <div className="space-y-6">
            {statusLoading ? (
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-xl">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-100">
                    <Gauge className="w-5 h-5 text-amber-500" /> Backend Infrastructure
                  </h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-slate-800">
                      <span className="text-slate-400">Ollama API</span>
                      <span className={`px-2 py-1 rounded text-xs font-bold ${status?.ollama ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                        {status?.ollama ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-800">
                      <span className="text-slate-400">ChromaDB</span>
                      <span className={`px-2 py-1 rounded text-xs font-bold ${status?.chromadb ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                        {status?.chromadb ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-800">
                      <span className="text-slate-400">Primary Model</span>
                      <span className="text-slate-200 font-mono text-xs">{status?.model}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'machines' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button 
                onClick={() => setShowMachineModal(true)}
                className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-2 rounded-lg font-black uppercase text-xs transition-all shadow-lg shadow-amber-500/20"
              >
                <Plus className="w-4 h-4" /> Add Production Asset
              </button>
            </div>
            
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
              <table className="w-full text-left">
                <thead className="bg-slate-800/50 border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Asset Name</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Category</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Line Speed (ft/min)</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Max Width (in)</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Status</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {machinesLoading ? (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
                  ) : machines?.length === 0 ? (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500 italic">No production assets registered in the cluster</td></tr>
                  ) : machines?.map((m: any) => (
                    <tr key={m.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-200">{m.name}</td>
                      <td className="px-6 py-4 text-slate-400 capitalize text-sm">{m.type}</td>
                      <td className="px-6 py-4 text-slate-300 font-mono text-sm">{m.feet_per_min}</td>
                      <td className="px-6 py-4 text-slate-300 font-mono text-sm">{m.max_width_inches ? `${m.max_width_inches}"` : '-'}</td>
                      <td className="px-6 py-4">
                        <span className="bg-green-500/10 text-green-500 px-2 py-1 rounded text-[10px] font-black uppercase tracking-tighter">Operational</span>
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => {
                            setEditingMachine(m)
                            setEditForm({ name: m.name, type: m.type, feet_per_min: m.feet_per_min, max_width_inches: m.max_width_inches ?? 60 })
                          }}
                          className="text-slate-500 hover:text-amber-500 transition-colors p-1 rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
             <table className="w-full text-left">
                <thead className="bg-slate-800/50 border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Username</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Authorization Level</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Registration Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {usersLoading ? (
                    <tr><td colSpan={3} className="px-6 py-12 text-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
                  ) : users?.map((u: any) => (
                    <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-200">{u.username}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-[10px] font-black tracking-tighter uppercase ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-500' : 'bg-slate-800 text-slate-400'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-xs font-mono">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </div>
        )}
      </div>

      {showMachineModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6 italic tracking-tight text-white">Register Production Asset</h2>
            <div className="space-y-6">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Machine Name</label>
                <input 
                  type="text" 
                  value={machineForm.name}
                  onChange={e => setMachineForm({...machineForm, name: e.target.value})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="e.g. Laminator-01"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Equipment Category</label>
                <select 
                   value={machineForm.type}
                   onChange={e => setMachineForm({...machineForm, type: e.target.value})}
                   className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors"
                >
                  <option value="coater">Coating Line</option>
                  <option value="laminator">Lamination</option>
                  <option value="slitter">Slitting / Rewinding</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Line Speed (ft/min)</label>
                <input 
                  type="number" 
                  value={machineForm.feet_per_min}
                  onChange={e => setMachineForm({...machineForm, feet_per_min: parseFloat(e.target.value)})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="100.0"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Max Width (in)</label>
                <input 
                  type="number" 
                  value={machineForm.max_width_inches}
                  onChange={e => setMachineForm({...machineForm, max_width_inches: parseFloat(e.target.value)})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="e.g. 54"
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  onClick={() => setShowMachineModal(false)}
                  className="flex-1 px-4 py-3 border border-slate-700 rounded-lg font-bold text-slate-400 hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => addMachineMutation.mutate(machineForm)}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-3 rounded-lg font-black uppercase text-xs shadow-lg shadow-amber-500/20 transition-all"
                >
                  Register Asset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingMachine && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6 italic tracking-tight text-white">Edit Production Asset</h2>
            <div className="space-y-6">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Machine Name</label>
                <input 
                  type="text" 
                  value={editForm.name}
                  onChange={e => setEditForm({...editForm, name: e.target.value})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="e.g. Laminator-01"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Equipment Category</label>
                <select 
                   value={editForm.type}
                   onChange={e => setEditForm({...editForm, type: e.target.value})}
                   className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors"
                >
                  <option value="coater">Coating Line</option>
                  <option value="laminator">Lamination</option>
                  <option value="slitter">Slitting / Rewinding</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Line Speed (ft/min)</label>
                <input 
                  type="number" 
                  value={editForm.feet_per_min}
                  onChange={e => setEditForm({...editForm, feet_per_min: parseFloat(e.target.value)})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="100.0"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2">Max Width (in)</label>
                <input 
                  type="number" 
                  value={editForm.max_width_inches}
                  onChange={e => setEditForm({...editForm, max_width_inches: parseFloat(e.target.value)})}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 focus:outline-none focus:border-amber-500 text-slate-200 transition-colors" 
                  placeholder="e.g. 54"
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  onClick={() => setEditingMachine(null)}
                  className="flex-1 px-4 py-3 border border-slate-700 rounded-lg font-bold text-slate-400 hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => editMachineMutation.mutate({ id: editingMachine.id, ...editForm })}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-3 rounded-lg font-black uppercase text-xs shadow-lg shadow-amber-500/20 transition-all"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminPage
