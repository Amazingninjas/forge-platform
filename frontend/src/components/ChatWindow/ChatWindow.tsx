import React, { useState, useRef, useEffect } from 'react'
import { Send, FileText, User, Bot, Loader2 } from 'lucide-react'

export interface Source {
  filename?: string
  doc_type?: string
  page?: number
  source_person?: string
  topic?: string
  machine?: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
}

interface ChatWindowProps {
  streamFn: (
    question: string,
    onChunk: (text: string) => void,
    onSources: (sources: Source[]) => void,
    onDone: () => void
  ) => void
  placeholder?: string
  emptyStateText?: string
}

const ChatWindow: React.FC<ChatWindowProps> = ({ 
  streamFn, 
  placeholder = "Ask a question...", 
  emptyStateText = "How can I help you today?" 
}) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
    }
  }

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!inputValue.trim() || isStreaming) return

    const question = inputValue.trim()
    setInputValue('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    const userMessage: Message = { role: 'user', content: question }
    const assistantMessage: Message = { role: 'assistant', content: '' }

    setMessages(prev => [...prev, userMessage, assistantMessage])
    setIsStreaming(true)

    streamFn(
      question,
      (chunk) => {
        setMessages(prev => {
          const last = prev[prev.length - 1]
          if (last.role === 'assistant') {
            return [...prev.slice(0, -1), { ...last, content: last.content + chunk }]
          }
          return prev
        })
      },
      (sources) => {
        setMessages(prev => {
          const last = prev[prev.length - 1]
          if (last.role === 'assistant') {
            return [...prev.slice(0, -1), { ...last, sources }]
          }
          return prev
        })
      },
      () => {
        setIsStreaming(false)
      }
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-700">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
            <Bot className="w-12 h-12 opacity-20" />
            <p className="text-lg font-medium">{emptyStateText}</p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 
                  ${msg.role === 'user' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-500 border border-slate-700'}`}>
                  {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                </div>
                <div className="space-y-2">
                  <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed
                    ${msg.role === 'user' 
                      ? 'bg-amber-500 text-slate-950 font-medium' 
                      : 'bg-slate-800 text-slate-200 border border-slate-700'}`}>
                    {msg.content}
                    {msg.role === 'assistant' && isStreaming && i === messages.length - 1 && (
                      <span className="inline-block w-1.5 h-4 ml-1 bg-amber-500 animate-pulse align-middle" />
                    )}
                  </div>
                  
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.sources.map((src, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 px-2 py-1 bg-slate-800/50 border border-slate-700 rounded text-[10px] text-slate-400">
                          <FileText className="w-3 h-3" />
                          <span>
                            {src.filename
                              ? `${src.filename}${src.page ? ` (p.${src.page})` : ''}`
                              : `${src.source_person ?? 'Unknown'} — ${src.topic ?? ''}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-slate-900 border-t border-slate-800">
        <form onSubmit={handleSubmit} className="relative flex items-end gap-2 bg-slate-800 rounded-xl border border-slate-700 p-2 focus-within:border-amber-500/50 transition-colors">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={isStreaming}
            className="flex-1 bg-transparent border-none focus:ring-0 text-slate-200 text-sm py-2 px-3 resize-none max-h-[120px] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isStreaming}
            className="p-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 text-slate-950 rounded-lg transition-colors disabled:cursor-not-allowed shrink-0"
          >
            {isStreaming ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
        <p className="mt-2 text-[10px] text-center text-slate-500">
          Assistant may provide inaccurate information. Verify critical data from original sources.
        </p>
      </div>
    </div>
  )
}

export default ChatWindow
