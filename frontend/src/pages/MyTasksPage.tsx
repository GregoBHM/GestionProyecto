import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ticketsApi } from '../api/endpoints'
import {
  getStateBadgeClass, getStateLabel,
  getPriorityBadgeClass, getPriorityLabel,
} from '../utils/formatters'

export default function MyTasksPage() {
  const navigate = useNavigate()

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['my-tasks'],
    queryFn: ticketsApi.myTasks,
    refetchInterval: 30_000,
  })

  const critical = tasks.filter((t) => t.priority === 'CRITICAL')
  const high = tasks.filter((t) => t.priority === 'HIGH')
  const rest = tasks.filter((t) => t.priority !== 'CRITICAL' && t.priority !== 'HIGH')

  const Section = ({ title, items }: { title: string; items: typeof tasks }) => {
    if (items.length === 0) return null
    return (
      <div className="mb-6">
        <h2 className="font-bold mb-3" style={{ fontSize: '1rem' }}>{title}</h2>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Ticket</th>
                <th>Proyecto</th>
                <th>Estado</th>
                <th>Prioridad</th>
                <th>Tu Rol</th>
              </tr>
            </thead>
            <tbody>
              {items.map((task) => (
                <tr key={task.ticket_id} onClick={() => navigate(`/tickets/${task.ticket_id}`)}>
                  <td className="text-muted text-sm">#{task.ticket_id}</td>
                  <td>
                    <span className="font-semibold truncate" style={{ maxWidth: 220, display: 'block' }}>
                      {task.ticket_title}
                    </span>
                  </td>
                  <td>
                    <span style={{ color: 'var(--accent)', fontSize: '0.875rem' }}>{task.project_name}</span>
                  </td>
                  <td>
                    <span className={getStateBadgeClass(task.state)}>{getStateLabel(task.state)}</span>
                  </td>
                  <td>
                    <span className={`badge ${getPriorityBadgeClass(task.priority)}`}>{getPriorityLabel(task.priority)}</span>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{task.role_required}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Mis Tareas Pendientes</h1>
          <p className="page-subtitle">Tickets que requieren tu acción según tu rol en cada proyecto</p>
        </div>
        {tasks.length > 0 && (
          <span className="badge badge-warning" style={{ fontSize: '0.875rem', padding: '0.4rem 0.9rem' }}>
            {tasks.length} tareas
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="loading-screen">
          <div className="spinner spinner-lg" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-title">¡Estás al día!</div>
          <div className="empty-desc">No tienes tareas pendientes. Vuelve más tarde.</div>
        </div>
      ) : (
        <>
          <Section title="Prioridad Crítica" items={critical} />
          <Section title="Prioridad Alta" items={high} />
          <Section title="Resto de Tareas" items={rest} />
        </>
      )}
    </div>
  )
}
