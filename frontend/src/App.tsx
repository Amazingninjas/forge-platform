import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppShell from './components/Layout/AppShell'
import LoginPage from './modules/Auth/LoginPage'
import SchedulerPage from './modules/Scheduler/SchedulerPage'
import RndSearchPage from './modules/RndSearch/RndSearchPage'
import KnowledgeHubPage from './modules/KnowledgeHub/KnowledgeHubPage'
import SchedulerKBPage from './modules/SchedulerKB/SchedulerKBPage'
import RequisitionsPage from './pages/Requisitions'
import AdminPage from './modules/Admin/AdminPage'

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        
        <Route path="/" element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }>
          <Route index element={<Navigate to="/scheduler" replace />} />
          <Route path="scheduler" element={<SchedulerPage />} />
          <Route path="rnd" element={<RndSearchPage />} />
          <Route path="knowledge" element={<KnowledgeHubPage />} />
          <Route path="scheduler-kb" element={<SchedulerKBPage />} />
          <Route path="requisitions" element={<RequisitionsPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
