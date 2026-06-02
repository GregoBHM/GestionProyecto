import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Credenciales incorrectas')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-brand">
          <div className="login-brand-name">Sistema de Gestión de Cambios</div>
          <div className="login-brand-sub">Control de Configuración · Trazabilidad SCM</div>
        </div>

        <div className="login-card">
          <h1 className="login-heading">Iniciar sesión</h1>
          <p className="login-sub">Ingresa tus credenciales para acceder.</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} id="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="email-input">Correo electrónico</label>
              <input
                id="email-input"
                type="email"
                className="form-input"
                placeholder="usuario@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password-input">Contraseña</label>
              <input
                id="password-input"
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              id="login-submit-btn"
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              style={{ marginTop: '8px' }}
              disabled={loading}
            >
              {loading ? (
                <><span className="spinner" style={{ width: 14, height: 14 }} /> Verificando...</>
              ) : 'Ingresar'}
            </button>
          </form>

          <hr className="divider" />
          <p className="text-xs text-muted" style={{ textAlign: 'center' }}>
            Credenciales por defecto: <span className="font-mono">admin@gestion.local</span> /&nbsp;
            <span className="font-mono">Admin123!</span>
          </p>
        </div>
      </div>
    </div>
  )
}
