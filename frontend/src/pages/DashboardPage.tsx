import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ticketsApi, projectsApi, adminApi } from '../api/endpoints'
import { useAuth } from '../contexts/AuthContext'
import {
  getStateBadgeClass, getStateLabel,
  getPriorityBadgeClass, getPriorityLabel,
  formatDateShort,
} from '../utils/formatters'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const { data: tasks = [], isLoading: loadingTasks } = useQuery({
    queryKey: ['my-tasks'],
    queryFn: ticketsApi.myTasks,
  })

  const { data: projects = [], isLoading: loadingProjects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  })

  // Solo para admin: estadísticas globales
  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: adminApi.listUsers,
    enabled: user?.is_sysadmin ?? false,
  })

  const criticalCount = tasks.filter(t => t.priority === 'CRITICAL').length
  const highCount = tasks.filter(t => t.priority === 'HIGH').length
  const activeProjects = projects.filter(p => p.state === 'ACTIVE').length
  const activeUsers = allUsers.filter(u => u.is_active).length

  return (
    <div>
      {/* Header personalizado */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Hola, {user?.full_name.split(' ')[0]}
          </h1>
          <p className="page-subtitle">
            {new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}
          </p>
        </div>
        {user?.is_sysadmin && (
          <span className="badge badge-purple" style={{ alignSelf: 'flex-start' }}>Administrador del Sistema</span>
        )}
      </div>

      {/* ── Stat Cards ── */}
      <div className={`${user?.is_sysadmin ? 'grid-4' : 'grid-3'} mb-8`}>
        <div className="stat-card" onClick={() => navigate('/mis-tareas')} style={{ cursor: 'pointer' }}>
          <div className="stat-label">Mis Tareas Pendientes</div>
          <div className="stat-value">{loadingTasks ? '—' : tasks.length}</div>
          <div className="stat-sub">{criticalCount > 0 ? `${criticalCount} crítica${criticalCount > 1 ? 's' : ''}` : 'Sin críticas'}</div>
        </div>

        <div className="stat-card" onClick={() => navigate('/proyectos')} style={{ cursor: 'pointer' }}>
          <div className="stat-label">Proyectos Activos</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{loadingProjects ? '—' : activeProjects}</div>
          <div className="stat-sub">{projects.length} total</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Prioridad Alta / Crítica</div>
          <div className="stat-value" style={{ color: criticalCount > 0 ? 'var(--danger)' : 'var(--warning)' }}>
            {loadingTasks ? '—' : criticalCount + highCount}
          </div>
          <div className="stat-sub">{highCount} alta · {criticalCount} crítica</div>
        </div>

        {user?.is_sysadmin && (
          <div className="stat-card" onClick={() => navigate('/admin')} style={{ cursor: 'pointer' }}>
            <div className="stat-label">Usuarios Activos</div>
            <div className="stat-value">{activeUsers || '—'}</div>
            <div className="stat-sub">en el sistema</div>
          </div>
        )}
      </div>

      {/* ── Grid principal ── */}
      <div className="dashboard-grid">
        {/* Tareas pendientes */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <h2 className="section-title" style={{ margin: 0 }}>Mis Tareas Pendientes</h2>
            {tasks.length > 0 && (
              <span className="badge badge-warning">{tasks.length} pendientes</span>
            )}
          </div>

          {loadingTasks ? (
            <div className="loading-screen" style={{ padding: '2rem' }}><div className="spinner" /></div>
          ) : tasks.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <div className="empty-title">Sin tareas pendientes</div>
              <div className="empty-desc">Todo al día. Buen trabajo.</div>
            </div>
          ) : (
            <div className="table-wrapper">
              <table id="dashboard-tasks-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Proyecto</th>
                    <th>Estado</th>
                    <th>Prioridad</th>
                    <th>Rol</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(task => (
                    <tr key={task.ticket_id} onClick={() => navigate(`/tickets/${task.ticket_id}`)}>
                      <td>
                        <div className="font-semibold text-sm font-mono" style={{ color: 'var(--text-muted)' }}>#{task.ticket_id}</div>
                        <div className="text-xs text-secondary truncate" style={{ maxWidth: 220 }}>{task.ticket_title}</div>
                      </td>
                      <td>
                        <span className="text-sm" style={{ color: 'var(--accent)' }}>{task.project_name}</span>
                      </td>
                      <td><span className={getStateBadgeClass(task.state)}>{getStateLabel(task.state)}</span></td>
                      <td><span className={`badge ${getPriorityBadgeClass(task.priority)}`}>{getPriorityLabel(task.priority)}</span></td>
                      <td><span className="badge badge-neutral" style={{ fontSize: '0.65rem' }}>{task.role_required}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Panel derecho */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Proyectos recientes */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title" style={{ margin: 0 }}>Proyectos</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/proyectos')}>Ver todos →</button>
            </div>

            {loadingProjects ? (
              <div className="loading-screen" style={{ padding: '1.5rem' }}><div className="spinner" /></div>
            ) : projects.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px' }}>
                <div className="empty-title">Sin proyectos</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {projects.slice(0, 5).map(proj => (
                  <div
                    key={proj.id}
                    className="dash-project-row"
                    onClick={() => navigate(`/proyectos/${proj.id}`)}
                  >
                    <div className="dash-project-dot" style={{
                      background: proj.state === 'ACTIVE' ? 'var(--accent)' : proj.state === 'PAUSED' ? 'var(--warning)' : 'var(--text-muted)'
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-sm font-semibold truncate">{proj.name}</div>
                      <div className="text-xs text-muted">{formatDateShort(proj.created_at)}</div>
                    </div>
                    <span className="text-xs text-muted">→</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Accesos rápidos para admin */}
          {user?.is_sysadmin && (
            <div className="card">
              <h2 className="section-title mb-4">Accesos Rápidos</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button className="quick-link" onClick={() => navigate('/metodologias')}>
                  <span>Gestionar Metodologías</span>
                  <span className="text-muted">→</span>
                </button>
                <button className="quick-link" onClick={() => navigate('/admin')}>
                  <span>Usuarios y Equipos</span>
                  <span className="text-muted">→</span>
                </button>
                <button className="quick-link" onClick={() => navigate('/proyectos')}>
                  <span>Crear Nuevo Proyecto</span>
                  <span className="text-muted">→</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
