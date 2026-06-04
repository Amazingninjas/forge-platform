import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { 
  Upload, 
  Trash2, 
  FileText, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Plus, 
  Search as SearchIcon,
  Filter
} from 'lucide-react'

import ChatWindow from '../../components/ChatWindow/ChatWindow'
import { uploadDocument, getDocuments, deleteDocument, streamRndQuery, RndDocument } from '../../api/rnd'

const RndSearchPage: React.FC = () => {
  const queryClient = useQueryClient()
  const [isUploading, setIsUploading] = useState(false)
  const [docType, setDocType] = useState<'rnd' | 'rca'>('rnd')
  const [file, setFile] = useState<File | null>(null)

  const { data: documents, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: getDocuments,
    refetchInterval: 5000 // Poll every 5s to update processing status
  })

  const uploadMutation = useMutation({
    mutationFn: ({ file, type }: { file: File, type: string }) => uploadDocument(file, type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      setFile(null)
      setIsUploading(false)
    }
  })

  const deleteMutation = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
    }
  })

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault()
    if (file) {
      uploadMutation.mutate({ file, type: docType })
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ready': return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'processing': return <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
      case 'error': return <AlertCircle className="w-4 h-4 text-red-500" />
      default: return null
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-[calc(100vh-160px)]">
      {/* Left Panel: Chat */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[500px] lg:h-full">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <SearchIcon className="w-6 h-6 text-amber-500" />
            R&D / RCA Document Search
          </h1>
          <p className="text-slate-400 mt-1">
            Ask questions about technical documents, trial reports, and failure analyses.
          </p>
        </div>
        
        <div className="flex-1 min-h-0">
          <ChatWindow 
            streamFn={streamRndQuery}
            placeholder="e.g., What were the coating thickness results for Trial B-12?"
            emptyStateText="Search your R&D library using natural language"
          />
        </div>
      </div>

      {/* Right Panel: Library */}
      <div className="w-full lg:w-[400px] flex flex-col h-full shrink-0">
        <div className="bg-slate-900 border border-slate-800 rounded-xl flex flex-col h-full">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="font-semibold text-slate-200 flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-400" />
              Document Library
            </h2>
            <button 
              onClick={() => setIsUploading(!isUploading)}
              className={`p-1.5 rounded-lg transition-colors ${isUploading ? 'bg-slate-800 text-slate-400' : 'bg-amber-500 text-slate-950 hover:bg-amber-400'}`}
            >
              <Plus className={`w-5 h-5 transition-transform ${isUploading ? 'rotate-45' : ''}`} />
            </button>
          </div>

          {isUploading && (
            <div className="p-4 bg-slate-800/50 border-b border-slate-800 animate-in slide-in-from-top duration-200">
              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">Document Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDocType('rnd')}
                      className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${docType === 'rnd' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}
                    >
                      R&D Trial
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocType('rca')}
                      className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${docType === 'rca' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}
                    >
                      RCA Report
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">File (.pdf, .docx, .txt)</label>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-slate-700 file:text-slate-200 hover:file:bg-slate-600 cursor-pointer"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!file || uploadMutation.isPending}
                  className="w-full py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 text-slate-950 rounded-md font-semibold transition-colors disabled:cursor-not-allowed"
                >
                  {uploadMutation.isPending ? 'Uploading...' : 'Upload & Process'}
                </button>
              </form>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {isLoading ? (
              <div className="p-8 text-center text-slate-500 text-sm">Loading library...</div>
            ) : !documents || documents.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <FileText className="w-10 h-10 text-slate-800 mx-auto" />
                <p className="text-slate-500 text-sm">No documents uploaded yet.</p>
              </div>
            ) : (
              documents.map((doc: RndDocument) => (
                <div key={doc.id} className="group p-3 bg-slate-800/30 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate" title={doc.filename}>
                        {doc.filename}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${doc.doc_type === 'rnd' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'}`}>
                          {doc.doc_type}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {doc.chunk_count} chunks
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {getStatusIcon(doc.status)}
                      <button 
                        onClick={() => deleteMutation.mutate(doc.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-500 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-600">
                    Uploaded {new Date(doc.uploaded_at).toLocaleDateString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default RndSearchPage
