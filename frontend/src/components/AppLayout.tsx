import { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { ticketsApi } from '../api/endpoints'

// SVG icons — no emojis
const Icons = {
  Dashboard: () => (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="6" height="6" rx="1" /><rect x="9" y="1" width="6" height="6" rx="1" />
      <rect x="1" y="9" width="6" height="6" rx="1" /><rect x="9" y="9" width="6" height="6" rx="1" />
    </svg>
  ),
  Projects: () => (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M1 4h14M1 4v9a1 1 0 001 1h12a1 1 0 001-1V4M1 4l2-3h10l2 3" />
    </svg>
  ),
  Tasks: () => (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 8l2 2 4-4M1 3h14v11H1z" strokeLinecap="round" />
    </svg>
  ),
  Methodology: () => (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M8 1v14M4 5h8M2 9h12" strokeLinecap="round" />
      <circle cx="8" cy="1" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="5" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="5" r="1" fill="currentColor" stroke="none" />
      <circle cx="2" cy="9" r="1" fill="currentColor" stroke="none" />
      <circle cx="14" cy="9" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  Admin: () => (
    <svg className="nav-item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="5" r="3" /><path d="M1 14c0-3.314 3.134-6 7-6s7 2.686 7 6" strokeLinecap="round" />
    </svg>
  ),
  Logout: () => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 2H2v12h4M11 5l3 3-3 3M14 8H6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()
}

interface Props { children: ReactNode }

export default function AppLayout({ children }: Props) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const { data: tasks = [] } = useQuery({
    queryKey: ['my-tasks'],
    queryFn: ticketsApi.myTasks,
    refetchInterval: 30_000,
  })

  const handleLogout = () => { logout(); navigate('/login') }

  const mainNav = [
    { to: '/', icon: <Icons.Dashboard />, label: 'Resumen', end: true },
    { to: '/proyectos', icon: <Icons.Projects />, label: 'Proyectos', end: false },
    { to: '/mis-tareas', icon: <Icons.Tasks />, label: 'Mis Tareas', badge: tasks.length > 0 ? tasks.length : null, end: false },
  ]

  const adminNav = user?.is_sysadmin ? [
    { to: '/metodologias', icon: <Icons.Methodology />, label: 'Metodologías', end: false },
    { to: '/admin', icon: <Icons.Admin />, label: 'Administración', end: false },
  ] : []

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-name">SCM</div>
          <div className="sidebar-brand-sub">Gestión de Cambios</div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Navegación</div>
          {mainNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {item.icon}
              {item.label}
              {item.badge != null && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          ))}

          {adminNav.length > 0 && (
            <>
              <div className="nav-section-label">Administración</div>
              {adminNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">{user ? initials(user.full_name) : '?'}</div>
            <div className="user-info">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">{user?.is_sysadmin ? 'Administrador' : 'Usuario'}</div>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Cerrar sesión">
              <Icons.Logout />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>
    </div>
  )
}
