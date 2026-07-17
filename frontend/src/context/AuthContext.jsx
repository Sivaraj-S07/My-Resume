import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import api from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('admin_token'))
  const [email, setEmail] = useState(() => localStorage.getItem('admin_email'))
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function verify() {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        const res = await api.get('/auth/me')
        if (!cancelled) {
          setEmail(res.data.admin.email)
          setName(res.data.admin.name || '')
          setAvatar(res.data.admin.avatar || null)
        }
      } catch {
        if (!cancelled) {
          setToken(null)
          setEmail(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    verify()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = useCallback(async (loginEmail, password) => {
    const res = await api.post('/auth/login', { email: loginEmail, password })
    localStorage.setItem('admin_token', res.data.token)
    localStorage.setItem('admin_email', res.data.admin.email)
    setToken(res.data.token)
    setEmail(res.data.admin.email)
    setName(res.data.admin.name || '')
    setAvatar(res.data.admin.avatar || null)
    return res.data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_email')
    setToken(null)
    setEmail(null)
    setName('')
    setAvatar(null)
  }, [])

  // Called after a successful profile update (name/email change or avatar
  // upload) so the rest of the app (sidebar, header, etc.) reflects the new
  // values immediately without requiring a re-login. A profile update also
  // returns a freshly-signed token (see backend/routes/auth.js) since the
  // email embedded in the old token may now be stale — that token is stored
  // here too so the session keeps working seamlessly.
  const updateProfile = useCallback((admin, newToken) => {
    if (newToken) {
      localStorage.setItem('admin_token', newToken)
      setToken(newToken)
    }
    if (admin?.email) {
      localStorage.setItem('admin_email', admin.email)
      setEmail(admin.email)
    }
    if (admin && 'name' in admin) setName(admin.name || '')
    if (admin && 'avatar' in admin) setAvatar(admin.avatar || null)
  }, [])

  return (
    <AuthContext.Provider
      value={{ token, email, name, avatar, loading, isAuthenticated: !!token, login, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
