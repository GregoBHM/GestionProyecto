import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { projectsApi, methodologyApi, adminApi } from '../api/endpoints'
import { useAuth } from '../contexts/AuthContext'
import { formatDateShort } from '../utils/formatters'
import type { ProjectState, Project } from '../types'

const STATE_LABELS: Record<ProjectState, string> = {
  ACTIVE: 'Activo', PAUSED: 'Pausado', COMPLETED: 'Completado', ARCHIVED: 'Archivado',
}
const STATE_BADGE: Record<ProjectState, string> = {
  ACTIVE: 'badge badge-success', PAUSED: 'badge badge-warning',
  COMPLETED: 'badge badge-blue', ARCHIVED: 'badge badge-draft',
}

const ACCENT_COLORS = ['#7c3aed', '#00e676', '#40c4ff', '#ffb300', '#ff5252', '#22d3ee']

export default function ProjectsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [filterState, setFilterState] = useState<ProjectState | ''>('')
  const [filterMeth, setFilterMeth] = useState<number | ''>('')

  const [showCreate, setShowCreate] = useState(false)
  const [showEdit, setShowEdit] = useState<Project | null>(null)
  const [showDelete, setShowDelete] = useState<Project | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [stateStatus, setStateStatus] = useState<ProjectState>('ACTIVE')
  const [methodologyId, setMethodologyId] = useState<number | ''>('')
  const [clientId, setClientId] = useState<number | ''>('')
  const [teamId, setTeamId] = useState<number | ''>('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState('')

  const { data: projects = [], isLoading } = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })
  const { data: methodologies = [] } = useQuery({ queryKey: ['methodologies'], queryFn: methodologyApi.list })
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: adminApi.listClients, enabled: user?.is_sysadmin ?? false })
  const { data: teams = [] } = useQuery({ queryKey: ['teams'], queryFn: adminApi.listTeams, enabled: user?.is_sysadmin ?? false })

  const resetForm = () => { setName(''); setDescription(''); setMethodologyId(''); setClientId(''); setTeamId(''); setStartDate(''); setEndDate(''); setError(''); setStateStatus('ACTIVE') }
  const loadEditData = (p: Project) => { setName(p.name); setDescription(p.description || ''); setMethodologyId(p.methodology_id || ''); setClientId(p.client_id || ''); setTeamId(p.dev_team_id || ''); setStartDate(p.start_date || ''); setEndDate(p.estimated_end_date || ''); setStateStatus(p.state) }

  const createMutation = useMutation({
    mutationFn: () => projectsApi.create({ name, description: description || undefined, methodology_id: methodologyId || undefined }),
    onSuccess: (proj) => { qc.invalidateQueries({ queryKey: ['projects'] }); setShowCreate(false); resetForm(); navigate(`/proyectos/${proj.id}`) },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error al crear proyecto'),
  })

  const updateMutation = useMutation({
    mutationFn: () => projectsApi.update(showEdit!.id, { name, description: description || undefined, state: stateStatus, methodology_id: methodologyId || undefined, client_id: clientId || undefined, dev_team_id: teamId || undefined, start_date: startDate || undefined, estimated_end_date: endDate || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); setShowEdit(null); resetForm() },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error al actualizar'),
  })

  const deleteMutation = useMutation({
    mutationFn: () => projectsApi.delete(showDelete!.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); setShowDelete(null); setError('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'No se puede eliminar (tiene datos vinculados)'),
  })

  const filteredProjects = useMemo(() => projects.filter(p => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false
    if (filterState && p.state !== filterState) return false
    if (filterMeth && p.methodology_id !== filterMeth) return false
    return true
  }), [projects, search, filterState, filterMeth])

  const stats = useMemo(() => ({
    total: projects.length,
    active: projects.filter(p => p.state === 'ACTIVE').length,
    completed: projects.filter(p => p.state === 'COMPLETED').length,
    paused: projects.filter(p => p.state === 'PAUSED').length,
  }), [projects])

  return (
    <div>
      {/* ── Header ── */}
      <div className="page-header" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Gestión de Proyectos</h1>
          <p className="page-subtitle">{projects.length} proyecto{projects.length !== 1 ? 's' : ''} en el sistema</p>
        </div>
        <div className="flex items-center gap-3">
          {user?.is_sysadmin && <span className="badge badge-purple">Administrador</span>}
          {user?.is_sysadmin && (
            <button id="create-project-btn" className="btn btn-primary" onClick={() => { resetForm(); setShowCreate(true) }}>
              + Nuevo Proyecto
            </button>
          )}
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid-4 mb-6">
        {[
          { label: 'Total Proyectos', value: stats.total, color: 'var(--text-primary)', accent: 'rgba(255,255,255,0.06)' },
          { label: 'Activos', value: stats.active, color: 'var(--info)', accent: 'rgba(64,196,255,0.08)' },
          { label: 'Cerrados', value: stats.completed, color: 'var(--success)', accent: 'rgba(0,230,118,0.08)' },
          { label: 'Pausados', value: stats.paused, color: 'var(--warning)', accent: 'rgba(255,179,0,0.08)' },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ background: s.accent, borderColor: 'rgba(255,255,255,0.07)' }}>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="filter-bar mb-6">
        <span className="filter-label">Filtrar:</span>
        <input
          className="filter-input"
          style={{ flex: 2 }}
          placeholder="Buscar por nombre..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="filter-select" style={{ flex: 1 }} value={filterState} onChange={e => setFilterState(e.target.value as ProjectState | '')}>
          <option value="">Todos los estados</option>
          {Object.entries(STATE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="filter-select" style={{ flex: 1.5 }} value={filterMeth} onChange={e => setFilterMeth(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Todas las metodologías</option>
          {methodologies.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        {(search || filterState || filterMeth) && (
          <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setFilterState(''); setFilterMeth('') }}>Limpiar</button>
        )}
      </div>

      {/* ── Grid ── */}
      {isLoading ? (
        <div className="loading-screen"><div className="spinner spinner-lg" /></div>
      ) : projects.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 60 }}>
          <div className="empty-title">Sin proyectos</div>
          <div className="empty-desc">{user?.is_sysadmin ? 'Crea el primer proyecto con el botón superior.' : 'No estás asignado a ningún proyecto.'}</div>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 60 }}>
          <div className="empty-title">Sin resultados</div>
          <div className="empty-desc">Ningún proyecto coincide con los filtros aplicados.</div>
        </div>
      ) : (
        <div className="grid-3">
          {filteredProjects.map((proj) => {
            const accentColor = ACCENT_COLORS[proj.id % ACCENT_COLORS.length]
            const methName = methodologies.find(m => m.id === proj.methodology_id)?.name
            return (
              <div
                key={proj.id}
                className="project-card cursor-pointer"
                style={{ 
                  '--card-accent': accentColor,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-card)',
                  borderRadius: '12px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  transition: 'transform 0.2s, border-color 0.2s',
                  position: 'relative'
                } as React.CSSProperties}
                id={`project-card-${proj.id}`}
                onClick={() => navigate(`/proyectos/${proj.id}`)}
                onMouseEnter={e => e.currentTarget.style.borderColor = accentColor}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                {/* Header: Avatar, Name, Badge */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{ 
                      width: '42px', height: '42px', borderRadius: '10px', 
                      background: `${accentColor}15`, color: accentColor,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1.2rem', fontWeight: 800, flexShrink: 0
                    }}>
                      {proj.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="project-name" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {proj.name}
                      </div>
                      <div className="text-xs text-muted" style={{ marginTop: '2px' }}>
                        #{proj.id}{methName ? ` · ${methName}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className={STATE_BADGE[proj.state as ProjectState] || 'badge badge-draft'} style={{ flexShrink: 0, padding: '4px 10px', borderRadius: '20px' }}>
                    {STATE_LABELS[proj.state as ProjectState] || proj.state}
                  </span>
                </div>

                {/* Description */}
                <p className="project-desc" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: '34px' }}>
                  {proj.description || 'Sin descripción'}
                </p>

                {/* Separator and Footer Date */}
                <div style={{ marginTop: 'auto' }}>
                  <div style={{ height: '1px', background: 'var(--border)', margin: '16px 0', opacity: 0.6 }} />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {proj.start_date ? formatDateShort(proj.start_date) : formatDateShort(proj.created_at || new Date().toISOString())}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Modal: Crear ── */}
      {showCreate && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <h2 className="modal-title">Nuevo Proyecto</h2>
            <p className="modal-subtitle">El cliente, equipo y fechas se pueden completar después desde Editar.</p>
            {error && <div className="alert alert-error mb-4">{error}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="proj-name">Nombre *</label>
              <input id="proj-name" className="form-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Sistema de Gestión Académica" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="proj-desc">Descripción</label>
              <textarea id="proj-desc" className="form-textarea" style={{ minHeight: 60 }} value={description} onChange={e => setDescription(e.target.value)} placeholder="Objetivo del proyecto..." />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="proj-meth">Metodología *</label>
              <select id="proj-meth" className="form-select" value={methodologyId} onChange={e => setMethodologyId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">— Seleccionar —</option>
                {methodologies.filter(m => m.is_active).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <div className="form-help">Define las fases y entregables del proyecto.</div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => { setShowCreate(false); resetForm() }}>Cancelar</button>
              <button className="btn btn-primary" disabled={!name.trim() || !methodologyId || createMutation.isPending} onClick={() => createMutation.mutate()}>
                {createMutation.isPending ? 'Creando...' : 'Crear Proyecto'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Editar ── */}
      {showEdit && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowEdit(null)}>
          <div className="modal modal-wide" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 className="modal-title">Editar Proyecto</h2>
            <p className="modal-subtitle" style={{ marginBottom: 20 }}>{showEdit.name}</p>
            {error && <div className="alert alert-error mb-4">{error}</div>}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nombre *</label>
                <input className="form-input" value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Estado</label>
                <select className="form-select" value={stateStatus} onChange={e => setStateStatus(e.target.value as ProjectState)}>
                  {Object.entries(STATE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Descripción</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={description} onChange={e => setDescription(e.target.value)} />
            </div>

            <div className="form-section-label">Configuración y Trazabilidad</div>
            <div className="form-group">
              <label className="form-label">Metodología</label>
              <select className="form-select" value={methodologyId} onChange={e => setMethodologyId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">— Ninguna —</option>
                {methodologies.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cliente / Solicitante</label>
                <select className="form-select" value={clientId} onChange={e => setClientId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">— Sin cliente —</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Equipo de Desarrollo</label>
                <select className="form-select" value={teamId} onChange={e => setTeamId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">— Sin equipo —</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Fecha de Inicio</label>
                <input type="date" className="form-input" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Fecha Estimada de Fin</label>
                <input type="date" className="form-input" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => { setShowEdit(null); resetForm() }}>Cancelar</button>
              <button className="btn btn-primary" disabled={!name.trim() || updateMutation.isPending} onClick={() => updateMutation.mutate()}>
                {updateMutation.isPending ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Eliminar ── */}
      {showDelete && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowDelete(null)}>
          <div className="modal">
            <h2 className="modal-title" style={{ color: 'var(--danger)' }}>Eliminar Proyecto</h2>
            {error && <div className="alert alert-error mb-4">{error}</div>}
            <p className="text-secondary text-sm" style={{ lineHeight: 1.6, marginBottom: 8 }}>
              Estás a punto de eliminar el proyecto <strong style={{ color: 'var(--text-primary)' }}>{showDelete.name}</strong>.
            </p>
            <p className="text-sm" style={{ color: 'var(--warning)', marginBottom: 4 }}>
              Esta acción no se puede deshacer. Si el proyecto tiene tickets o actividades vinculadas, la eliminación fallará.
            </p>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => { setShowDelete(null); setError('') }}>Cancelar</button>
              <button className="btn btn-danger" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>
                {deleteMutation.isPending ? 'Eliminando...' : 'Eliminar Proyecto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
