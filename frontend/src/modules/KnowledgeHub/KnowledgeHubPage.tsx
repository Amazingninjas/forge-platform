import React, { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Mic, MicOff, Type, Search, Trash2, CheckCircle, Clock, AlertCircle,
  Brain, User, Plus, BookOpen, Send
} from 'lucide-react'
import {
  captureVoice, captureText, getEntries, deleteEntry,
  streamKnowledgeQuery, KnowledgeEntry
} from '../../api/knowledge'
import ChatWindow from '../../components/ChatWindow/ChatWindow'

const KnowledgeHubPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'query' | 'capture' | 'browse'>('query')
  const queryClient = useQueryClient()

  // Voice Capture State
  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [voiceSourcePerson, setVoiceSourcePerson] = useState('')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null)

  // Text Entry State
  const [textForm, setTextForm] = useState({
    source_person: '',
    topic: '',
    material: '',
    content: ''
  })
  const [textMessage, setTextMessage] = useState<string | null>(null)

  // Browse State
  const [filterPerson, setFilterPerson] = useState('')
  const [filterTopic, setFilterTopic] = useState('')

  // Mutations
  const voiceMutation = useMutation({
    mutationFn: ({ source, blob }: { source: string, blob: Blob }) => captureVoice(source, blob),
    onSuccess: () => {
      setVoiceMessage('Knowledge captured! Processing in background.')
      setAudioBlob(null)
      setRecordingSeconds(0)
      queryClient.invalidateQueries({ queryKey: ['knowledge-entries'] })
      setTimeout(() => setVoiceMessage(null), 3000)
    }
  })

  const textMutation = useMutation({
    mutationFn: (data: typeof textForm) => captureText(data),
    onSuccess: () => {
      setTextMessage('Knowledge saved! Processing in background.')
      setTextForm({ source_person: '', topic: '', material: '', content: '' })
      queryClient.invalidateQueries({ queryKey: ['knowledge-entries'] })
      setTimeout(() => setTextMessage(null), 3000)
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-entries'] })
    }
  })

  const { data: entries, isLoading: isLoadingEntries } = useQuery({
    queryKey: ['knowledge-entries', filterPerson, filterTopic],
    queryFn: () => getEntries({ source_person: filterPerson || undefined, topic: filterTopic || undefined }),
    refetchInterval: 5000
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
      timerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1)
      }, 1000)
    } catch (err) {
      console.error('Failed to start recording', err)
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

  const handleVoiceSubmit = () => {
    if (audioBlob && voiceSourcePerson) {
      voiceMutation.mutate({ source: voiceSourcePerson, blob: audioBlob })
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      {/* Header Tabs */}
      <div className="flex items-center gap-4 p-4 border-b border-slate-800 bg-slate-900/50">
        <button
          onClick={() => setActiveTab('query')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'query' ? 'bg-amber-500 text-slate-950 font-medium' : 'hover:bg-slate-800'
          }`}
        >
          <Search size={18} />
          <span>Knowledge Query</span>
        </button>
        <button
          onClick={() => setActiveTab('capture')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'capture' ? 'bg-amber-500 text-slate-950 font-medium' : 'hover:bg-slate-800'
          }`}
        >
          <Plus size={18} />
          <span>Capture Knowledge</span>
        </button>
        <button
          onClick={() => setActiveTab('browse')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'browse' ? 'bg-amber-500 text-slate-950 font-medium' : 'hover:bg-slate-800'
          }`}
        >
          <BookOpen size={18} />
          <span>Browse Hub</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {activeTab === 'query' && (
          <div className="max-w-4xl mx-auto h-[600px] flex flex-col">
            <div className="mb-4">
              <h1 className="text-2xl font-bold flex items-center gap-2 text-amber-500">
                <Brain /> Knowledge Assistant
              </h1>
              <p className="text-slate-400">Query the factory knowledge base for procedures and operator tips.</p>
            </div>
            <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <ChatWindow
                streamFn={streamKnowledgeQuery}
                placeholder="e.g., What is the ideal speed setting for coating thin films?"
                emptyStateText="Query the factory knowledge base"
              />
            </div>
          </div>
        )}

        {activeTab === 'capture' && (
          <div className="max-w-6xl mx-auto">
            <h1 className="text-2xl font-bold mb-6 text-amber-500">Capture New Knowledge</h1>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Voice Capture */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6">
                <div className="flex items-center gap-2 text-lg font-semibold text-slate-200">
                  <Mic className="text-red-500" />
                  <span>Voice Capture</span>
                </div>
                
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Source Person</label>
                  <input
                    type="text"
                    value={voiceSourcePerson}
                    onChange={(e) => setVoiceSourcePerson(e.target.value)}
                    placeholder="e.g., John Smith"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div className="flex flex-col items-center justify-center py-8 gap-4 border-2 border-dashed border-slate-800 rounded-xl">
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
                      isRecording 
                        ? 'bg-red-700 border-4 border-red-400 animate-pulse' 
                        : 'bg-red-500 hover:bg-red-400'
                    }`}
                  >
                    {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
                  </button>
                  <div className="text-center">
                    <p className="font-medium text-slate-200">
                      {isRecording ? 'Recording in progress...' : audioBlob ? 'Recording ready' : 'Click to start recording'}
                    </p>
                    {isRecording && <p className="text-red-400 font-mono mt-1">Recording: {formatTime(recordingSeconds)}</p>}
                    {audioBlob && !isRecording && <p className="text-green-400 flex items-center gap-1 justify-center mt-1"><CheckCircle size={14} /> {formatTime(recordingSeconds)} recorded</p>}
                  </div>
                </div>

                {voiceMessage && (
                  <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-2 rounded-lg text-sm text-center">
                    {voiceMessage}
                  </div>
                )}

                <button
                  onClick={handleVoiceSubmit}
                  disabled={!audioBlob || !voiceSourcePerson || voiceMutation.isPending}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:hover:bg-amber-500 text-slate-950 font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {voiceMutation.isPending ? <Clock className="animate-spin" /> : <Send size={18} />}
                  Submit Voice Knowledge
                </button>
              </div>

              {/* Text Entry */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-lg font-semibold text-slate-200">
                  <Type className="text-blue-500" />
                  <span>Text Entry</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Source Person*</label>
                    <input
                      type="text"
                      value={textForm.source_person}
                      onChange={(e) => setTextForm({...textForm, source_person: e.target.value})}
                      placeholder="e.g., Mike Chen"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Topic*</label>
                    <input
                      type="text"
                      value={textForm.topic}
                      onChange={(e) => setTextForm({...textForm, topic: e.target.value})}
                      placeholder="e.g., Slitter blade gap"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-400 mb-1">Material (Optional)</label>
                  <input
                    type="text"
                    value={textForm.material}
                    onChange={(e) => setTextForm({...textForm, material: e.target.value})}
                    placeholder="e.g., PET 50um"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm text-slate-400 mb-1">Knowledge Content*</label>
                  <textarea
                    value={textForm.content}
                    onChange={(e) => setTextForm({...textForm, content: e.target.value})}
                    placeholder="Type the procedural knowledge or tip here..."
                    rows={8}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:ring-1 focus:ring-amber-500 outline-none resize-none"
                  />
                </div>

                {textMessage && (
                  <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-2 rounded-lg text-sm text-center">
                    {textMessage}
                  </div>
                )}

                <button
                  onClick={() => textMutation.mutate(textForm)}
                  disabled={!textForm.source_person || !textForm.topic || !textForm.content || textMutation.isPending}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:hover:bg-amber-500 text-slate-950 font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 mt-auto"
                >
                  {textMutation.isPending ? <Clock className="animate-spin" /> : <Send size={18} />}
                  Save Text Knowledge
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'browse' && (
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <h1 className="text-2xl font-bold text-amber-500">Knowledge Browser</h1>
              
              <div className="flex gap-2">
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                  <input
                    type="text"
                    value={filterPerson}
                    onChange={(e) => setFilterPerson(e.target.value)}
                    placeholder="Filter by person..."
                    className="bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                  <input
                    type="text"
                    value={filterTopic}
                    onChange={(e) => setFilterTopic(e.target.value)}
                    placeholder="Filter by topic..."
                    className="bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {isLoadingEntries ? (
              <div className="flex justify-center py-20">
                <Clock className="animate-spin text-amber-500" size={48} />
              </div>
            ) : entries?.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400">
                <Search size={48} className="mx-auto mb-4 opacity-20" />
                <p>No knowledge entries found matching your criteria.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {entries?.map((entry: KnowledgeEntry) => (
                  <div key={entry.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative group hover:border-slate-700 transition-colors">
                    <button
                      onClick={() => deleteMutation.mutate(entry.id)}
                      className="absolute top-2 right-2 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-2"
                    >
                      <Trash2 size={16} />
                    </button>

                    <div className="flex items-center gap-3 mb-2">
                      <div className="bg-slate-800 p-2 rounded-lg">
                        <User size={18} className="text-slate-300" />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-slate-100">{entry.source_person}</p>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                            entry.capture_method === 'voice' ? 'bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'
                          }`}>
                            {entry.capture_method}
                          </span>
                          <span className="text-[10px] text-slate-500">{new Date(entry.captured_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-amber-500 font-medium mb-1">{entry.topic}</p>
                    {entry.material && (
                      <p className="text-xs text-slate-400 mb-2">Material: {entry.material}</p>
                    )}
                    
                    <p className="text-slate-400 text-sm line-clamp-3 italic bg-slate-950/50 p-3 rounded-lg border border-slate-800/50 mb-3">
                      "{entry.raw_transcript || 'No transcript available.'}"
                    </p>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800">
                      <div className="flex items-center gap-2">
                        {entry.status === 'ready' ? (
                          <div className="flex items-center gap-1 text-green-500">
                            <CheckCircle size={12} /> <span>Ready</span>
                          </div>
                        ) : entry.status === 'processing' ? (
                          <div className="flex items-center gap-1 text-amber-400">
                            <Clock size={12} className="animate-spin" /> <span>Processing</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-red-500">
                            <AlertCircle size={12} /> <span>Error</span>
                          </div>
                        )}
                        <span className="text-slate-600">|</span>
                        <span className="text-slate-500">{entry.chunk_count} semantic chunks</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default KnowledgeHubPage
