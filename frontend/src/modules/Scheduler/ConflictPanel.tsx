import React, { useState, useRef, useEffect } from 'react'
import { AlertTriangle, CheckCircle, Send, Loader2, Bot } from 'lucide-react'
import { Conflict, streamScheduleQuery } from '../../api/scheduler'

interface Props {
  conflicts: Conflict[]
}

const ConflictPanel: React.FC<Props> = ({ conflicts }) => {
  const [question, setQuestion] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant', content: string }[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [chatHistory])

  const handleSend = () => {
    if (!question.trim() || isStreaming) return

    const userMsg = question.trim()
    setChatHistory(prev => [...prev, { role: 'user', content: userMsg }])
    setQuestion('')
    setIsStreaming(true)
    
    let assistantMsg = ''
    setChatHistory(prev => [...prev, { role: 'assistant', content: '' }])

    streamScheduleQuery(
      userMsg,
      (chunk) => {
        assistantMsg += chunk
        setChatHistory(prev => {
          const newHistory = [...prev]
          newHistory[newHistory.length - 1].content = assistantMsg
          return newHistory
        })
      },
      () => {
        setIsStreaming(false)
      }
    )
  }

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-[400px]">
        <div className="p-4 border-b border-slate-800 bg-slate-800/50 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-500" />
          <h3 className="font-bold text-sm uppercase tracking-wider text-slate-200">Conflicts & Alerts</h3>
        </div>
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {conflicts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 space-y-2">
              <CheckCircle className="w-8 h-8 text-green-500/20" />
              <p className="text-sm font-medium">All orders on track</p>
            </div>
          ) : (
            conflicts.map((conflict, i) => (
              <div key={i} className={`p-3 rounded-lg border text-xs ${
                conflict.severity === 'critical' ? 'bg-red-500/10 border-red-500/50 text-red-200' :
                conflict.severity === 'high' ? 'bg-orange-500/10 border-orange-500/50 text-orange-200' :
                'bg-amber-500/10 border-amber-500/50 text-amber-200'
              }`}>
                <div className="font-black uppercase mb-1 tracking-tighter flex items-center justify-between">
                  <span>{conflict.severity}</span>
                  <AlertTriangle className="w-3 h-3" />
                </div>
                {conflict.message}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col flex-1 min-h-[400px]">
        <div className="p-4 border-b border-slate-800 bg-slate-800/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-amber-500" />
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-200">Ask the Scheduler</h3>
          </div>
          {isStreaming && <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />}
        </div>
        
        <div ref={scrollRef} className="p-4 overflow-y-auto flex-1 space-y-4 text-sm">
          {chatHistory.length === 0 ? (
            <p className="text-slate-500 italic text-center pt-8">
              "Can we fit the Acme order before Thursday?"<br/>
              "Which machine is the current bottleneck?"
            </p>
          ) : (
            chatHistory.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-3 rounded-2xl ${
                  msg.role === 'user' 
                    ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none' 
                    : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700'
                }`}>
                  {msg.content || (isStreaming && i === chatHistory.length - 1 ? '...' : '')}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 bg-slate-800/30 border-t border-slate-800">
          <div className="relative">
            <input 
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder="Type your question..."
              className="w-full bg-slate-950 border border-slate-800 rounded-full px-5 py-3 pr-12 text-slate-200 focus:outline-none focus:border-amber-500 transition-all text-sm"
            />
            <button 
              onClick={handleSend}
              disabled={isStreaming || !question.trim()}
              className="absolute right-2 top-2 p-2 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 rounded-full transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ConflictPanel
