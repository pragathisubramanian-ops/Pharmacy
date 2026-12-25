import { useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { Activity, Pill } from 'lucide-react'
import './App.css'

type Session = {
  accessToken: string
  refreshToken: string
}

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api' })

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [session, setSession] = useState<Session | null>(null)

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const response = await api.post('/auth/login', { email, password })
      setSession({ accessToken: response.data.access_token, refreshToken: response.data.refresh_token })
    } catch (requestError) {
      setError(axios.isAxiosError(requestError) ? requestError.response?.data?.detail ?? 'Unable to sign in' : 'Unable to sign in')
    }
  }

  if (session) {
    return (
      <main className="app-shell">
        <aside className="sidebar">
          <Pill size={28} />
          <strong>Pharmacy PMS</strong>
        </aside>
        <section className="workspace">
          <header><h1>Dashboard</h1><span className="status">Authenticated</span></header>
          <div className="cards">
            <article><Activity /><h2>System status</h2><p>API session established</p></article>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={login}>
        <Pill size={36} />
        <h1>Pharmacy Management System</h1>
        <p>Authorized personnel sign in</p>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        {error && <div className="error" role="alert">{error}</div>}
        <button type="submit">Sign in</button>
      </form>
    </main>
  )
}

export default App
