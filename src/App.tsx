import { useState } from 'react'
import { FitnessProvider, useFitness } from './context/FitnessContext'
import { HomeScreen } from './components/HomeScreen'
import { ChallengeModal } from './components/ChallengeModal'
import { HeatmapScreen } from './components/HeatmapScreen'
import { SettingsScreen } from './components/SettingsScreen'
import './App.css'

type Tab = 'home' | 'heatmap' | 'settings'

function AppShell() {
  const [tab, setTab] = useState<Tab>('home')
  const { canViewHeatmap, isInteractionLocked } = useFitness()

  return (
    <div className="app-shell">
      <main className="app-main">
        {tab === 'home' && (
          <HomeScreen onGoToHeatmap={() => setTab('heatmap')} />
        )}
        {tab === 'heatmap' && <HeatmapScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </main>

      <nav
        className={`bottom-nav${isInteractionLocked ? ' bottom-nav--interaction-locked' : ''}`}
        aria-label="Main"
      >
        <button
          type="button"
          className={`nav-btn ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <span className="nav-icon">⌂</span>
          Home
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === 'heatmap' ? 'active' : ''}`}
          onClick={() => setTab('heatmap')}
        >
          <span className="nav-icon">{canViewHeatmap ? '◉' : '◎'}</span>
          Heatmap
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <span className="nav-icon">⚙</span>
          Settings
        </button>
      </nav>

      <ChallengeModal />
    </div>
  )
}

export default function App() {
  return (
    <FitnessProvider>
      <AppShell />
    </FitnessProvider>
  )
}
