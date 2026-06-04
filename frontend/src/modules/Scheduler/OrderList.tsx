import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, CheckCircle, Play, Clock, Calendar } from 'lucide-react'
import { getOrders, deleteOrder, updateOrderStatus, Order } from '../../api/scheduler'

const OrderList: React.FC = () => {
  const queryClient = useQueryClient()
  const { data: orders, isLoading } = useQuery({ queryKey: ['orders'], queryFn: getOrders })

  const deleteMutation = useMutation({
    mutationFn: deleteOrder,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] })
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number, status: string }) => updateOrderStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] })
  })

  if (isLoading) return <div className="text-slate-500">Loading production queue...</div>

  return (
    <div className="space-y-4">
      {orders?.map((order) => {
        const isPastDue = new Date(order.due_date) < new Date() && order.status !== 'complete'
        const isAtRisk = order.status === 'at_risk'
        
        return (
          <div 
            key={order.id} 
            className={`bg-slate-900 border ${isPastDue ? 'border-red-500/50' : isAtRisk ? 'border-amber-500/50' : 'border-slate-800'} rounded-xl overflow-hidden shadow-xl transition-all hover:border-slate-700`}
          >
            <div className="p-5">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold text-slate-100">{order.customer}</h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      order.priority === 1 ? 'bg-red-500/20 text-red-500' : 
                      order.priority === 3 ? 'bg-blue-500/20 text-blue-500' : 
                      'bg-slate-800 text-slate-400'
                    }`}>
                      {order.priority === 1 ? 'High Priority' : order.priority === 3 ? 'Low Priority' : 'Normal'}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      order.status === 'complete' ? 'bg-green-500/20 text-green-500' :
                      order.status === 'in_progress' ? 'bg-blue-500/20 text-blue-500' :
                      order.status === 'at_risk' ? 'bg-amber-500/20 text-amber-500' :
                      'bg-slate-800 text-slate-400'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                  <p className="text-slate-400 text-sm mt-1">
                    {order.product_spec} • {order.master_roll_width_inches}" master roll • {order.quantity_msi.toFixed(1)} MSI
                  </p>
                  {(order.cuts ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(order.cuts ?? []).map((cut, i) => (
                        <span key={i} className="bg-slate-800 text-slate-300 text-[10px] font-bold px-2 py-1 rounded border border-slate-700">
                          {cut.cuts_per_pass}× {cut.cut_width_inches}" · {cut.quantity_feet.toLocaleString()}ft
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className={`text-sm font-bold flex items-center gap-2 ${isPastDue ? 'text-red-500' : 'text-slate-400'}`}>
                    <Calendar className="w-4 h-4" />
                    Due {new Date(order.due_date).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="space-y-2 mb-6">
                {(order.jobs ?? []).map((job) => (
                  <div key={job.id} className="flex items-center gap-4 text-xs bg-slate-950/50 p-2 rounded border border-slate-800/50">
                    <div className="w-24 font-bold text-amber-500 uppercase tracking-tighter">{job.job_type}</div>
                    <div className="flex-1 flex items-center gap-2 text-slate-300">
                      <Clock className="w-3 h-3 text-slate-500" />
                      {job.scheduled_start ? new Date(job.scheduled_start).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}) : 'TBD'}
                      <span className="text-slate-600">→</span>
                      {job.scheduled_end ? new Date(job.scheduled_end).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}) : 'TBD'}
                    </div>
                    <div className="text-slate-500 italic">Machine ID: {job.machine_id}</div>
                    <div className={`px-1.5 py-0.5 rounded font-bold text-[9px] uppercase ${
                      job.status === 'complete' ? 'bg-green-500/10 text-green-500' : 'bg-slate-800 text-slate-500'
                    }`}>
                      {job.status}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <CheckCircle className={`w-4 h-4 ${order.shipping ? 'text-green-500' : 'text-slate-700'}`} />
                  Shipping: {order.shipping?.scheduled_ship_date ? new Date(order.shipping.scheduled_ship_date).toLocaleDateString() : 'Pending Schedule'}
                </div>
                <div className="flex gap-2">
                  {order.status !== 'complete' && (
                    <>
                      {order.status === 'scheduled' && (
                        <button 
                          onClick={() => statusMutation.mutate({ id: order.id, status: 'in_progress' })}
                          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                        >
                          <Play className="w-3 h-3 text-amber-500" /> Start
                        </button>
                      )}
                      <button 
                        onClick={() => statusMutation.mutate({ id: order.id, status: 'complete' })}
                        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                      >
                        <CheckCircle className="w-3 h-3 text-green-500" /> Finish
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => { if(confirm('Delete order?')) deleteMutation.mutate(order.id) }}
                    className="p-1.5 text-slate-600 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })}
      {orders?.length === 0 && (
        <div className="bg-slate-900/30 border border-dashed border-slate-800 p-12 rounded-xl text-center">
          <p className="text-slate-500 font-medium">No orders in the production queue</p>
        </div>
      )}
    </div>
  )
}

export default OrderList
