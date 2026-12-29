import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Overlays } from './components/ui'
import { UpdatePrompt } from './components/UpdatePrompt'
import { dailyBackup } from './db/backup'
import Dashboard from './pages/Dashboard'
import ExerciseDetail from './pages/ExerciseDetail'
import History from './pages/History'
import Library from './pages/Library'
import Plan from './pages/Plan'
import Progress from './pages/Progress'
import { EditSession, LogSession } from './pages/SessionEditor'
import SessionDetail from './pages/SessionDetail'
import Settings from './pages/Settings'
import TemplateEditor from './pages/TemplateEditor'
import WorkoutMode from './pages/WorkoutMode'
import Workouts from './pages/Workouts'

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    // Ask the browser not to evict the training history when storage runs low.
    void navigator.storage?.persist?.()
    void dailyBackup()
  }, [])
  return (
    <>
      <Routes>
        <Route path="/workout" element={<WorkoutMode />} />
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="plan" element={<Plan />} />
          <Route path="workouts" element={<Workouts />} />
          <Route path="workouts/:id" element={<TemplateEditor />} />
          <Route path="library" element={<Library />} />
          <Route path="exercise/:id" element={<ExerciseDetail />} />
          <Route path="progress" element={<Progress />} />
          <Route path="history" element={<History />} />
          <Route path="history/:week" element={<History />} />
          <Route path="session/:id" element={<SessionDetail />} />
          <Route path="session/:id/edit" element={<EditSession />} />
          <Route path="log" element={<LogSession />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <UpdatePrompt />
      <Overlays />
    </>
  )
}
