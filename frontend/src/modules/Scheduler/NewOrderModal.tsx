import React, { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Loader2, Info, Plus, Trash2 } from 'lucide-react'
import { createOrder, OrderCreate, CutLineCreate } from '../../api/scheduler'

interface Props {
  isOpen: boolean
  onClose: () => void
}

const STANDARD_ROLL_WIDTHS = [10, 11, 12, 22]

function cutsPerPass(masterRollWidth: number, cutWidth: number, isLTL: boolean): number {
  if (!cutWidth || !masterRollWidth) return 0
  const usable = masterRollWidth - (isLTL ? 0 : 1)
  return Math.floor(usable / cutWidth)
}

function cutMsi(feet: number, widthIn: number): number {
  return (feet * 12 * widthIn) / 1000
}

interface CutLine {
  cut_width_inches: string
  quantity_feet: string
}

const emptyLine = (): CutLine => ({ cut_width_inches: '', quantity_feet: '' })

const NewOrderModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const queryClient = useQueryClient()
  const [customer, setCustomer] = useState('')
  const [productSpec, setProductSpec] = useState('')
  const [masterRollWidth, setMasterRollWidth] = useState<number>(12)
  const [customWidth, setCustomWidth] = useState('')
  const [useCustomWidth, setUseCustomWidth] = useState(false)
  const [isLTL, setIsLTL] = useState(false)
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0])
  const [priority, setPriority] = useState(2)
  const [notes, setNotes] = useState('')
  const [cuts, setCuts] = useState<CutLine[]>([emptyLine()])
  const [error, setError] = useState<string | null>(null)

  const effectiveWidth = useCustomWidth ? (parseFloat(customWidth) || 0) : masterRollWidth

  const mutation = useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['schedule'] })
      resetForm()
      onClose()
    },
    onError: (err: any) => {
      setError(err.response?.data?.detail || 'Failed to create order')
    }
  })

  function resetForm() {
    setCustomer(''); setProductSpec(''); setMasterRollWidth(12); setCustomWidth('')
    setUseCustomWidth(false); setIsLTL(false)
    setDueDate(new Date().toISOString().split('T')[0]); setPriority(2); setNotes('')
    setCuts([emptyLine()]); setError(null)
  }

  const handleClose = () => { resetForm(); onClose() }

  const updateCut = (idx: number, field: keyof CutLine, value: string) => {
    setCuts(prev => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c))
  }
  const addCut = () => setCuts(prev => [...prev, emptyLine()])
  const removeCut = (idx: number) => setCuts(prev => prev.filter((_, i) => i !== idx))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (effectiveWidth <= 0) { setError('Select or enter a master roll width.'); return }

    const parsedCuts: CutLineCreate[] = []
    for (const c of cuts) {
      const w = parseFloat(c.cut_width_inches)
      const ft = parseFloat(c.quantity_feet)
      if (!w || !ft || w <= 0 || ft <= 0) { setError('All cut lines need a width and quantity.'); return }
      parsedCuts.push({ cut_width_inches: w, quantity_feet: ft })
    }
    if (parsedCuts.length === 0) { setError('Add at least one cut line.'); return }

    const payload: OrderCreate = {
      customer, product_spec: productSpec,
      master_roll_width_inches: effectiveWidth,
      is_laminate_to_liner: isLTL,
      due_date: dueDate, priority, notes, cuts: parsedCuts,
    }
    mutation.mutate(payload)
  }

  if (!isOpen) return null

  const usableWidth = effectiveWidth - (isLTL ? 0 : 1)

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-800/30 flex-shrink-0">
          <h2 className="text-xl font-bold italic tracking-tight text-amber-500">Initiate Production Order</h2>
          <button onClick={handleClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-sm font-bold flex items-center gap-2">
              <Info className="w-4 h-4" /> {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Customer Name</label>
              <input required type="text" value={customer} onChange={e => setCustomer(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors"
                placeholder="Acme Manufacturing" />
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Product Specification</label>
              <input required type="text" value={productSpec} onChange={e => setProductSpec(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors"
                placeholder='2.0mil PET High-Clarity (include "lam" for laminating)' />
            </div>

            {/* Master Roll Width */}
            <div className="col-span-2">
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Master Roll Width</label>
              <div className="flex gap-2 flex-wrap">
                {STANDARD_ROLL_WIDTHS.map(w => (
                  <button key={w} type="button"
                    onClick={() => { setMasterRollWidth(w); setUseCustomWidth(false) }}
                    className={`px-4 py-2 rounded-lg font-bold text-sm border transition-all ${!useCustomWidth && masterRollWidth === w ? 'bg-amber-500/10 border-amber-500 text-amber-500' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}`}>
                    {w}"
                  </button>
                ))}
                <button type="button"
                  onClick={() => setUseCustomWidth(true)}
                  className={`px-4 py-2 rounded-lg font-bold text-sm border transition-all ${useCustomWidth ? 'bg-amber-500/10 border-amber-500 text-amber-500' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}`}>
                  Custom
                </button>
                {useCustomWidth && (
                  <input type="number" value={customWidth} onChange={e => setCustomWidth(e.target.value)}
                    className="w-24 bg-slate-950 border border-amber-500 rounded-lg px-3 py-2 text-slate-200 focus:outline-none text-sm"
                    placeholder='e.g. 14' step="0.5" />
                )}
                {effectiveWidth > 0 && (
                  <span className="flex items-center text-xs text-slate-500 px-2">
                    {usableWidth}" usable after trim
                  </span>
                )}
              </div>
            </div>

            {/* Laminate-to-liner toggle */}
            <div className="col-span-2">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div onClick={() => setIsLTL(v => !v)}
                  className={`w-10 h-5 rounded-full transition-colors flex items-center ${isLTL ? 'bg-amber-500' : 'bg-slate-700'}`}>
                  <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5 ${isLTL ? 'translate-x-5' : 'translate-x-0'}`} />
                </div>
                <span className="text-sm text-slate-300 font-bold">Laminate-to-liner (Slitter 2, no trim)</span>
              </label>
            </div>
          </div>

          {/* Cut Lines */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Cut Lines</label>
              <button type="button" onClick={addCut}
                className="flex items-center gap-1 text-xs font-bold text-amber-500 hover:text-amber-400 transition-colors border border-amber-500/30 hover:border-amber-500/60 px-2 py-1 rounded-lg">
                <Plus className="w-3 h-3" /> Add another cut
              </button>
            </div>

            <div className="space-y-2">
              {/* Header row */}
              <div className="grid grid-cols-12 gap-2 text-[9px] font-black uppercase tracking-[0.15em] text-slate-600 px-1">
                <span className="col-span-3">Width (in)</span>
                <span className="col-span-4">Quantity (ft)</span>
                <span className="col-span-4">Yield preview</span>
                <span className="col-span-1"></span>
              </div>

              {cuts.map((cut, idx) => {
                const w = parseFloat(cut.cut_width_inches) || 0
                const ft = parseFloat(cut.quantity_feet) || 0
                const cpp = w > 0 && effectiveWidth > 0 ? cutsPerPass(effectiveWidth, w, isLTL) : 0
                const msi = ft > 0 && w > 0 ? cutMsi(ft, w) : 0
                const fitsWarning = w > 0 && effectiveWidth > 0 && cpp === 0
                const minWarning = !isLTL && w > 0 && w < 1.75

                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-3">
                      <input type="number" step="0.25" value={cut.cut_width_inches}
                        onChange={e => updateCut(idx, 'cut_width_inches', e.target.value)}
                        className={`w-full bg-slate-950 border rounded-lg px-3 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors text-sm ${fitsWarning || minWarning ? 'border-red-500/60' : 'border-slate-800'}`}
                        placeholder='5"' />
                    </div>
                    <div className="col-span-4">
                      <input type="number" value={cut.quantity_feet}
                        onChange={e => updateCut(idx, 'quantity_feet', e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors text-sm"
                        placeholder="26240" />
                    </div>
                    <div className="col-span-4 pt-2">
                      {minWarning ? (
                        <span className="text-red-500 text-[10px] font-bold">Below 1.75" min</span>
                      ) : fitsWarning ? (
                        <span className="text-red-500 text-[10px] font-bold">Doesn't fit in roll</span>
                      ) : cpp > 0 ? (
                        <span className="text-slate-400 text-[10px]">
                          <span className="text-amber-500 font-bold">{cpp}×</span> per pass
                          {msi > 0 && <span className="text-slate-500"> · {msi.toFixed(1)} MSI</span>}
                        </span>
                      ) : null}
                    </div>
                    <div className="col-span-1 flex justify-end">
                      {cuts.length > 1 && (
                        <button type="button" onClick={() => removeCut(idx)}
                          className="p-1.5 text-slate-600 hover:text-red-500 transition-colors mt-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Requested Due Date</label>
              <input required type="date" min={new Date().toISOString().split('T')[0]}
                value={dueDate} onChange={e => setDueDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors" />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Priority Level</label>
              <div className="flex gap-2">
                {[1, 2, 3].map(p => (
                  <button key={p} type="button" onClick={() => setPriority(p)}
                    className={`flex-1 py-2.5 rounded-lg font-bold text-xs border transition-all ${priority === p ? 'bg-amber-500/10 border-amber-500 text-amber-500' : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}`}>
                    {p === 1 ? 'HIGH' : p === 2 ? 'NORM' : 'LOW'}
                  </button>
                ))}
              </div>
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1.5">Production Notes</label>
              <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors"
                placeholder="Special handling or packing instructions..." />
            </div>
          </div>

          <div className="flex gap-4 pt-2">
            <button type="button" onClick={handleClose}
              className="flex-1 px-4 py-3 border border-slate-700 rounded-lg font-bold text-slate-400 hover:bg-slate-800 transition-all">
              Cancel
            </button>
            <button disabled={mutation.isPending} type="submit"
              className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 px-4 py-3 rounded-lg font-bold shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2">
              {mutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default NewOrderModal
