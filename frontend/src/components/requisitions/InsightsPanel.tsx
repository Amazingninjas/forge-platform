import React, { useState } from 'react'
import { Brain, Sparkles, Loader2, Play } from 'lucide-react'
import { streamRequisitionInsights } from '../../api/requisitions'

const InsightsPanel: React.FC = () => {
  const [insights, setInsights] = useState('')
  const [isRunning, setIsRunning] = useState(false)

  const runInsights = () => {
    setInsights('')
    setIsRunning(true)
    streamRequisitionInsights(
      (chunk) => setInsights(prev => prev + chunk),
      () => setIsRunning(false)
    )
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col h-full shadow-xl">
      <div className="p-4 border-b border-slate-800 bg-slate-800/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-amber-500" />
          <h2 className="font-bold text-slate-100 uppercase tracking-tight text-sm">AI Inventory Intelligence</h2>
        </div>
        <button
          onClick={runInsights}
          disabled={isRunning}
          className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-lg shadow-amber-500/20"
        >
          {isRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
          Run Analysis
        </button>
      </div>

      <div className="flex-1 p-6 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
        {!insights && !isRunning ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40">
            <Sparkles className="w-12 h-12" />
            <p className="text-sm font-medium max-w-[200px]">
              Run AI analysis to detect patterns in recent requisitions and identify inventory risks.
            </p>
          </div>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none">
            <div className="whitespace-pre-wrap text-slate-300 leading-relaxed">
              {insights}
              {isRunning && <span className="inline-block w-1.5 h-4 ml-1 bg-amber-500 animate-pulse align-middle" />}
            </div>
          </div>
        )}
      </div>
      
      <div className="p-3 bg-slate-950/50 border-t border-slate-800/50">
        <p className="text-[10px] text-slate-500 text-center italic">
          Forge AI analyzes requests from the last 90 days to surface recurring equipment failures.
        </p>
      </div>
    </div>
  )
}

export default InsightsPanel
