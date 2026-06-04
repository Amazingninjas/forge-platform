import React, { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Mic, MicOff, Type, Database, Trash2, CheckCircle, Clock, AlertCircle,
  Plus, Send, Check, X, Info, Edit2, Save, Filter
} from 'lucide-react'
import { schedulerKbApi, SchedulerMaterial, CoatingRule, SchedulerKBSession } from '../../api/schedulerKb'

const SchedulerKBPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'capture' | 'review' | 'matrix' | 'materials'>('capture')
  const queryClient = useQueryClient()

  // --- Capture State ---
  const [captureMode, setCaptureMode] = useState<'voice' | 'text'>('text')
  const [sourcePerson, setSourcePerson] = useState('Ben')
  const [textContent, setTextContent] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [captureMessage, setCaptureMessage] = useState<{ text: string, type: 'success' | 'info' } | null>(null)

  // --- Materials State ---
  const [isAddingMaterial, setIsAddingMaterial] = useState(false)
  const [editingMaterialId, setEditingMaterialId] = useState<number | null>(null)
  const [materialForm, setMaterialForm] = useState<Partial<SchedulerMaterial>>({
    name: '',
    alias_list: [],
    material_type: 'coating',
    notes: ''
  })

  // --- Rules State ---
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null)
  const [ruleForm, setRuleForm] = useState<Partial<CoatingRule>>({})

  // Queries
  const { data: sessions } = useQuery({
    queryKey: ['scheduler-sessions'],
    queryFn: schedulerKbApi.getSessions,
    refetchInterval: (query) => query.state.data?.some((s: any) => s.status === 'processing') ? 2000 : false
  })

  const { data: materials, isLoading: isLoadingMaterials } = useQuery({
    queryKey: ['scheduler-materials'],
    queryFn: schedulerKbApi.getMaterials
  })

  const { data: rules, isLoading: isLoadingRules } = useQuery({
    queryKey: ['scheduler-rules'],
    queryFn: () => schedulerKbApi.getRules(false)
  })

  const { data: matrix, isLoading: isLoadingMatrix } = useQuery({
    queryKey: ['scheduler-matrix'],
    queryFn: schedulerKbApi.getMatrix
  })

  // Mutations
  const textMutation = useMutation({
    mutationFn: (data: { source: string, content: string }) => schedulerKbApi.captureText(data.source, data.content),
    onSuccess: () => {
      setCaptureMessage({ text: 'Session complete — Extraction started. Go to Review to approve.', type: 'success' })
      setTextContent('')
      queryClient.invalidateQueries({ queryKey: ['scheduler-sessions'] })
    }
  })

  const voiceMutation = useMutation({
    mutationFn: (data: { source: string, blob: Blob }) => schedulerKbApi.captureVoice(data.source, data.blob as File),
    onSuccess: () => {
      setCaptureMessage({ text: 'Voice session captured! Extracting rules and materials...', type: 'success' })
      setAudioBlob(null)
      setRecordingSeconds(0)
      queryClient.invalidateQueries({ queryKey: ['scheduler-sessions'] })
    }
  })

  const approveRuleMutation = useMutation({
    mutationFn: (id: number) => schedulerKbApi.approveRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduler-rules'] })
      queryClient.invalidateQueries({ queryKey: ['scheduler-matrix'] })
    }
  })

  const deleteRuleMutation = useMutation({
    mutationFn: (id: number) => schedulerKbApi.deleteRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduler-rules'] })
  })

  const updateRuleMutation = useMutation({
    mutationFn: ({ id, updates }: { id: number, updates: Partial<CoatingRule> }) => schedulerKbApi.updateRule(id, updates),
    onSuccess: () => {
      setEditingRuleId(null)
      queryClient.invalidateQueries({ queryKey: ['scheduler-rules'] })
      queryClient.invalidateQueries({ queryKey: ['scheduler-matrix'] })
    }
  })

  const createMaterialMutation = useMutation({
    mutationFn: (data: Partial<SchedulerMaterial>) => schedulerKbApi.createMaterial(data),
    onSuccess: () => {
      setIsAddingMaterial(false)
      setMaterialForm({ name: '', alias_list: [], material_type: 'coating', notes: '' })
      queryClient.invalidateQueries({ queryKey: ['scheduler-materials'] })
    }
  })

  const updateMaterialMutation = useMutation({
    mutationFn: ({ id, updates }: { id: number, updates: Partial<SchedulerMaterial> }) => schedulerKbApi.updateMaterial(id, updates),
    onSuccess: () => {
      setEditingMaterialId(null)
      queryClient.invalidateQueries({ queryKey: ['scheduler-materials'] })
      queryClient.invalidateQueries({ queryKey: ['scheduler-matrix'] })
    }
  })

  const deleteMaterialMutation = useMutation({
    mutationFn: (id: number) => schedulerKbApi.deleteMaterial(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduler-materials'] })
  })

  // Voice Recording Logic
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      audioChunksRef.current = []
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data) }
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        stream.getTracks().forEach(t => t.stop())
      }
      mr.start()
      mediaRecorderRef.current = mr
      setIsRecording(true)
      setRecordingSeconds(0)
      timerRef.current = setInterval(() => setRecordingSeconds(prev => prev + 1), 1000)
    } catch (err) {
      alert('Could not access microphone.')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60)
    const s = sec % 60
    return `${mins}:${s.toString().padStart(2, '0')}`
  }

  const handleCaptureSubmit = () => {
    if (captureMode === 'text') {
      textMutation.mutate({ source: sourcePerson, content: textContent })
    } else if (audioBlob) {
      voiceMutation.mutate({ source: sourcePerson, blob: audioBlob })
    }
  }

  const pendingRules = rules?.filter(r => !r.approved) || []
  const recentMaterials = materials?.slice(-5).reverse() || []

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      {/* Header Tabs */}
      <div className="flex items-center gap-4 p-4 border-b border-slate-800 bg-slate-900/50">
        {[
          { id: 'capture', label: 'Capture', icon: <Mic size={18} /> },
          { id: 'review', label: 'Review', icon: <CheckCircle size={18} /> },
          { id: 'matrix', label: 'Matrix', icon: <Database size={18} /> },
          { id: 'materials', label: 'Materials', icon: <Plus size={18} /> },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === tab.id ? 'bg-amber-500 text-slate-950 font-medium' : 'hover:bg-slate-800'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-6">
        {/* CAPTURE TAB */}
        {activeTab === 'capture' && (
          <div className="max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold mb-6 text-amber-500">Capture Coating Knowledge</h1>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Source Person</label>
                  <input
                    type="text"
                    value={sourcePerson}
                    onChange={(e) => setSourcePerson(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Capture Mode</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCaptureMode('text')}
                      className={`flex-1 py-2 rounded-lg border transition-colors ${captureMode === 'text' ? 'bg-slate-700 border-amber-500 text-amber-500' : 'bg-slate-800 border-slate-700'}`}
                    >
                      Text
                    </button>
                    <button
                      onClick={() => setCaptureMode('voice')}
                      className={`flex-1 py-2 rounded-lg border transition-colors ${captureMode === 'voice' ? 'bg-slate-700 border-amber-500 text-amber-500' : 'bg-slate-800 border-slate-700'}`}
                    >
                      Voice
                    </button>
                  </div>
                </div>
              </div>

              {captureMode === 'text' ? (
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Raw Knowledge Dump</label>
                  <textarea
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="Paste Ben's coating compatibility knowledge here..."
                    rows={10}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none resize-none"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-4 border-2 border-dashed border-slate-800 rounded-xl">
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
                      isRecording ? 'bg-red-700 border-4 border-red-400 animate-pulse' : 'bg-red-500 hover:bg-red-400'
                    }`}
                  >
                    {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
                  </button>
                  <div className="text-center">
                    <p className="font-medium text-slate-200">
                      {isRecording ? 'Recording Ben...' : audioBlob ? 'Recording ready' : 'Click to start recording'}
                    </p>
                    {isRecording && <p className="text-red-400 font-mono mt-1">{formatTime(recordingSeconds)}</p>}
                    {audioBlob && !isRecording && <p className="text-green-400 flex items-center gap-1 justify-center mt-1"><Check size={14} /> {formatTime(recordingSeconds)} recorded</p>}
                  </div>
                </div>
              )}

              {captureMessage && (
                <div className={`px-4 py-3 rounded-lg text-sm text-center border ${
                  captureMessage.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                }`}>
                  {captureMessage.text}
                </div>
              )}

              {sessions && sessions.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Recent Sessions</p>
                  <div className="space-y-2">
                    {sessions.slice(0, 5).map(s => (
                      <div key={s.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2 text-sm">
                        <div className="flex items-center gap-2">
                          {s.status === 'processing' && <Clock size={14} className="text-amber-400 animate-spin" />}
                          {s.status === 'ready' && <CheckCircle size={14} className="text-green-500" />}
                          {s.status === 'error' && <AlertCircle size={14} className="text-red-400" />}
                          <span className="text-slate-400">{s.source_person}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          {s.status === 'processing' && <span className="text-amber-400">Extracting...</span>}
                          {s.status === 'ready' && (
                            <>
                              <span>{s.rules_extracted} rule{s.rules_extracted !== 1 ? 's' : ''}</span>
                              <span>{s.materials_extracted} material{s.materials_extracted !== 1 ? 's' : ''}</span>
                            </>
                          )}
                          {s.status === 'error' && <span className="text-red-400">Extraction failed</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handleCaptureSubmit}
                disabled={(!textContent && !audioBlob) || textMutation.isPending || voiceMutation.isPending}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {textMutation.isPending || voiceMutation.isPending ? <Clock className="animate-spin" /> : <Send size={18} />}
                Process Knowledge
              </button>
            </div>
          </div>
        )}

        {/* REVIEW TAB */}
        {activeTab === 'review' && (
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-amber-500">
                  <Clock size={20} /> Pending Rules ({pendingRules.length})
                </h2>
                {pendingRules.length === 0 ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400">
                    <CheckCircle size={48} className="mx-auto mb-4 opacity-20" />
                    <p>All rules approved. Check the Matrix tab.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingRules.map(rule => (
                      <div key={rule.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                            <span className="bg-amber-500/10 text-amber-500 px-3 py-1 rounded-lg font-bold">{rule.coating}</span>
                            <span className="text-slate-500">→</span>
                            <span className="bg-blue-500/10 text-blue-400 px-3 py-1 rounded-lg font-bold">{rule.substrate}</span>
                          </div>
                          <div className={`px-2 py-1 rounded text-xs font-bold uppercase ${rule.can_coat ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                            {rule.can_coat ? 'Can Coat' : 'Cannot Coat'}
                          </div>
                        </div>
                        
                        {editingRuleId === rule.id ? (
                          <div className="space-y-3 mb-4">
                            <input
                              type="text"
                              value={ruleForm.conditions || ''}
                              onChange={e => setRuleForm({...ruleForm, conditions: e.target.value})}
                              placeholder="Conditions..."
                              className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
                            />
                            <textarea
                              value={ruleForm.notes || ''}
                              onChange={e => setRuleForm({...ruleForm, notes: e.target.value})}
                              placeholder="Notes..."
                              className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
                            />
                          </div>
                        ) : (
                          <div className="text-sm text-slate-400 mb-4 bg-slate-950/50 p-3 rounded-lg">
                            {rule.conditions && <p className="mb-1"><span className="text-slate-500">Conditions:</span> {rule.conditions}</p>}
                            {rule.notes && <p><span className="text-slate-500">Notes:</span> {rule.notes}</p>}
                            {!rule.conditions && !rule.notes && <p className="italic">No conditions or notes provided.</p>}
                          </div>
                        )}

                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => deleteRuleMutation.mutate(rule.id)}
                            className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                          {editingRuleId === rule.id ? (
                            <>
                              <button
                                onClick={() => setEditingRuleId(null)}
                                className="px-4 py-2 text-slate-400 hover:bg-slate-800 rounded-lg text-sm"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => updateRuleMutation.mutate({ id: rule.id, updates: ruleForm })}
                                className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-lg text-sm flex items-center gap-1"
                              >
                                <Save size={16} /> Save
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  setEditingRuleId(rule.id)
                                  setRuleForm(rule)
                                }}
                                className="px-4 py-2 text-slate-400 hover:bg-slate-800 rounded-lg text-sm flex items-center gap-1"
                              >
                                <Edit2 size={16} /> Edit
                              </button>
                              <button
                                onClick={() => approveRuleMutation.mutate(rule.id)}
                                className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg text-sm flex items-center gap-1"
                              >
                                <Check size={16} /> Approve
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-amber-500">
                  <Plus size={20} /> Recent Materials
                </h2>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  {recentMaterials.map(m => (
                    <div key={m.id} className="flex flex-col gap-1 p-2 bg-slate-800/50 rounded-lg border border-slate-700/50">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-200">{m.name}</span>
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-700 text-slate-400">{m.material_type}</span>
                      </div>
                      {m.alias_list.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {m.alias_list.map(a => <span key={a} className="text-[10px] text-slate-500 bg-slate-950 px-1 rounded">{a}</span>)}
                        </div>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => setActiveTab('materials')}
                    className="w-full py-2 text-sm text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors"
                  >
                    View All Materials
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MATRIX TAB */}
        {activeTab === 'matrix' && (
          <div className="max-w-full overflow-x-auto">
            <h1 className="text-2xl font-bold mb-6 text-amber-500">Compatibility Matrix</h1>
            {isLoadingMatrix ? (
              <div className="flex justify-center py-12"><Clock className="animate-spin text-amber-500" size={32} /></div>
            ) : !matrix || matrix.materials.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400">
                <Database size={48} className="mx-auto mb-4 opacity-20" />
                <p>No approved rules yet. Approve rules in the Review tab.</p>
              </div>
            ) : (
              <table className="w-full border-collapse bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <thead>
                  <tr>
                    <th className="p-3 bg-slate-800 border-b border-r border-slate-700 text-left text-sm text-slate-400">Coating \ Substrate</th>
                    {matrix.substrates.map(s => (
                      <th key={s} className="p-3 bg-slate-800 border-b border-r border-slate-700 text-center text-sm font-bold">{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.materials.map(coating => (
                    <tr key={coating} className="border-b border-slate-800">
                      <td className="p-3 bg-slate-800/50 border-r border-slate-800 font-bold text-sm">{coating}</td>
                      {matrix.substrates.map(substrate => {
                        const cell = matrix.cells[`${coating}|${substrate}`]
                        return (
                          <td key={substrate} className="p-3 border-r border-slate-800 text-center group relative">
                            {cell ? (
                              <div className="flex flex-col items-center">
                                {cell.can_coat ? <Check className="text-green-500" /> : <X className="text-red-500" />}
                                {cell.conditions && (
                                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-800 border border-slate-700 rounded-lg text-[10px] text-slate-300 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10 shadow-xl">
                                    {cell.conditions}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-700">—</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* MATERIALS TAB */}
        {activeTab === 'materials' && (
          <div className="max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold text-amber-500">Materials Library</h1>
              <button
                onClick={() => setIsAddingMaterial(true)}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-lg flex items-center gap-2"
              >
                <Plus size={18} /> Add Material
              </button>
            </div>

            {isAddingMaterial && (
              <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={materialForm.name}
                    onChange={e => setMaterialForm({...materialForm, name: e.target.value})}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Type</label>
                  <select
                    value={materialForm.material_type}
                    onChange={e => setMaterialForm({...materialForm, material_type: e.target.value as any})}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
                  >
                    <option value="coating">Coating</option>
                    <option value="substrate">Substrate</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Aliases (comma separated)</label>
                  <input
                    type="text"
                    value={materialForm.alias_list?.join(', ')}
                    onChange={e => setMaterialForm({...materialForm, alias_list: e.target.value.split(',').map(s => s.trim()).filter(Boolean)})}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setIsAddingMaterial(false)} className="flex-1 py-2 text-slate-400 hover:bg-slate-800 rounded">Cancel</button>
                  <button onClick={() => createMaterialMutation.mutate(materialForm)} className="flex-1 py-2 bg-amber-500 text-slate-950 font-bold rounded">Save</button>
                </div>
              </div>
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-800/50 text-left text-xs text-slate-400 uppercase tracking-wider">
                    <th className="p-4">Name</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Aliases</th>
                    <th className="p-4">Notes</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {materials?.map(m => (
                    <tr key={m.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-4 font-bold text-slate-200">{m.name}</td>
                      <td className="p-4">
                        <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">{m.material_type}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1">
                          {m.alias_list.map(a => <span key={a} className="text-[10px] bg-slate-950 text-slate-500 px-1.5 py-0.5 rounded">{a}</span>)}
                        </div>
                      </td>
                      <td className="p-4 text-sm text-slate-400">{m.notes || '—'}</td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => deleteMaterialMutation.mutate(m.id)}
                          className="p-2 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SchedulerKBPage
