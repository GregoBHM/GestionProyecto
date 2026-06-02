import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { projectsApi, adminApi, methodologyApi } from '../api/endpoints'
import { useAuth } from '../contexts/AuthContext'
import {
  getStateBadgeClass, getStateLabel,
  getPriorityBadgeClass, getPriorityLabel,
  formatDateShort, getRoleLabel,
} from '../utils/formatters'
import type { ProjectRole, ProjectState } from '../types'

const ROLES: ProjectRole[] = ['SOLICITANTE', 'DIRECTOR', 'LIDER_TECNICO', 'CM', 'CCB', 'DEV', 'QA']

const STATE_LABELS: Record<ProjectState, string> = {
  ACTIVE: 'Activo', PAUSED: 'Pausado', COMPLETED: 'Completado', ARCHIVED: 'Archivado',
}
const STATE_BADGE: Record<ProjectState, string> = {
  ACTIVE: 'badge badge-success', PAUSED: 'badge badge-warning',
  COMPLETED: 'badge badge-blue', ARCHIVED: 'badge badge-draft',
}

type TabId = 'info' | 'equipo' | 'cronograma' | 'metodologia' | 'ranking'
const TABS: { id: TabId; label: string }[] = [
  { id: 'info',       label: 'Información General' },
  { id: 'equipo',     label: 'Equipo' },
  { id: 'cronograma', label: 'Cronograma' },
  { id: 'metodologia',label: 'Metodología' },
  { id: 'ranking',    label: 'Ranking' },
]

// ── Info row helper ──
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
      <span style={{ fontSize: '0.8125rem', color: 'var(--text-primary)', fontWeight: 500 }}>{value || <span style={{ color: 'var(--text-disabled)' }}>—</span>}</span>
    </div>
  )
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [tab, setTab] = useState<TabId>('info')
  const [showAddMember, setShowAddMember] = useState(false)
  const [showCreateTicket, setShowCreateTicket] = useState(false)
  const [showCreateActivity, setShowCreateActivity] = useState(false)
  const [showEditProject, setShowEditProject] = useState(false)

  const [memberUserId, setMemberUserId] = useState('')
  const [memberRole, setMemberRole] = useState<ProjectRole>('SOLICITANTE')
  const [ticketTitle, setTicketTitle] = useState('')
  const [ticketDesc, setTicketDesc] = useState('')
  const [ticketJustif, setTicketJustif] = useState('')
  const [ticketPriority, setTicketPriority] = useState('NORMAL')
  const [ticketChangeType, setTicketChangeType] = useState('MEJORA')
  const [ticketEcmId, setTicketEcmId] = useState<number | ''>('')
  const [actName, setActName] = useState('')
  const [actPhaseId, setActPhaseId] = useState<number | ''>('')
  const [formError, setFormError] = useState('')

  // Edit project form
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editState, setEditState] = useState<ProjectState>('ACTIVE')
  const [editMethId, setEditMethId] = useState<number | ''>('')
  const [editClientId, setEditClientId] = useState<number | ''>('')
  const [editTeamId, setEditTeamId] = useState<number | ''>('')
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')

  // ── Queries ──
  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
  })
  const { data: methodology } = useQuery({
    queryKey: ['methodology', project?.methodology_id],
    queryFn: () => methodologyApi.get(project!.methodology_id!),
    enabled: !!project?.methodology_id,
  })
  const { data: methodologies = [] } = useQuery({ queryKey: ['methodologies'], queryFn: methodologyApi.list })
  const { data: tickets = [] } = useQuery({ queryKey: ['tickets', projectId], queryFn: () => projectsApi.listTickets(projectId) })
  const { data: members = [] } = useQuery({ queryKey: ['members', projectId], queryFn: () => projectsApi.listMembers(projectId) })
  const { data: activities = [], isLoading: loadingActivities } = useQuery({ queryKey: ['activities', projectId], queryFn: () => projectsApi.listActivities(projectId) })
  const { data: allUsers = [] } = useQuery({ queryKey: ['users'], queryFn: adminApi.listUsers, enabled: user?.is_sysadmin ?? false })
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: adminApi.listClients, enabled: user?.is_sysadmin ?? false })
  const { data: teams = [] } = useQuery({ queryKey: ['teams'], queryFn: adminApi.listTeams, enabled: user?.is_sysadmin ?? false })

  // ── Helpers ──
  const phaseMap = useMemo(() => {
    const map: Record<number, { phaseName: string; stageName: string }> = {}
    if (!methodology?.stages) return map
    for (const stage of methodology.stages)
      for (const phase of stage.phases || [])
        map[phase.id] = { phaseName: phase.name, stageName: stage.name }
    return map
  }, [methodology])

  const selectedPhase = useMemo(() => {
    if (!actPhaseId || !methodology?.stages) return null
    for (const stage of methodology.stages) {
      const p = stage.phases?.find(ph => ph.id === Number(actPhaseId))
      if (p) return p
    }
    return null
  }, [actPhaseId, methodology])

  const userName = (uid: number) => allUsers.find(u => u.id === uid)?.full_name || members.find(m => m.user_id === uid)?.user?.full_name || `#${uid}`
  const clientName = (cid: number | null) => cid ? (clients.find(c => c.id === cid)?.name || `Cliente #${cid}`) : null
  const teamName = (tid: number | null) => tid ? (teams.find(t => t.id === tid)?.name || `Equipo #${tid}`) : null

  const globalProgress = activities.length > 0
    ? (activities.reduce((acc, act) => acc + act.progress_percentage, 0) / activities.length).toFixed(1)
    : '0.0'
  const completedActs = activities.filter(a => a.progress_percentage === 100).length
  const inProgressActs = activities.length - completedActs

  const isSolicitante = members.find(m => m.user_id === user?.id)?.role === 'SOLICITANTE' && !user?.is_sysadmin
  const canConfigure = user?.is_sysadmin || (members.find(m => m.user_id === user?.id) && !isSolicitante)
  const techMembers = members.filter(m => m.role !== 'SOLICITANTE')

  // ── Mutations ──
  const addMemberMut = useMutation({
    mutationFn: () => projectsApi.addMember(projectId, { user_id: Number(memberUserId), role: memberRole }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['members', projectId] }); setShowAddMember(false); setMemberUserId('') },
    onError: (err: any) => setFormError(err.response?.data?.detail || 'Error'),
  })
  const removeMemberMut = useMutation({
    mutationFn: (userId: number) => projectsApi.removeMember(projectId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members', projectId] }),
  })
  const createTicketMut = useMutation({
    mutationFn: () => projectsApi.createTicket(projectId, {
      title: ticketTitle, 
      description: ticketDesc, 
      justification: ticketJustif || undefined,
      priority: ticketPriority,
      change_type: ticketChangeType,
      activity_ecm_id: ticketEcmId || undefined,
    }),
    onSuccess: (ticket) => { qc.invalidateQueries({ queryKey: ['tickets', projectId] }); navigate(`/tickets/${ticket.id}`) },
    onError: (err: any) => setFormError(err.response?.data?.detail || 'Error al crear ticket'),
  })
  const createActivityMut = useMutation({
    mutationFn: () => {
      const generatedEcms = selectedPhase?.ecm_defs?.filter(e => e.is_mandatory).map(e => ({ ecm_def_id: e.id, name: e.name, type: e.type })) || []
      return projectsApi.createActivity(projectId, { name: actName, phase_id: actPhaseId ? Number(actPhaseId) : undefined, estimated_hours: 0, ecms: generatedEcms })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['activities', projectId] }); setShowCreateActivity(false); setActName(''); setActPhaseId('') },
    onError: (err: any) => setFormError(err.response?.data?.detail || 'Error al crear actividad'),
  })
  const updateProjectMut = useMutation({
    mutationFn: () => projectsApi.update(projectId, {
      name: editName, description: editDesc || undefined, state: editState,
      methodology_id: editMethId || undefined, client_id: editClientId || undefined,
      dev_team_id: editTeamId || undefined, start_date: editStart || undefined, estimated_end_date: editEnd || undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['project', projectId] }); setShowEditProject(false) },
    onError: (err: any) => setFormError(err.response?.data?.detail || 'Error al actualizar proyecto'),
  })

  const openEditProject = () => {
    if (!project) return
    setEditName(project.name); setEditDesc(project.description || ''); setEditState(project.state)
    setEditMethId(project.methodology_id || ''); setEditClientId(project.client_id || '')
    setEditTeamId(project.dev_team_id || ''); setEditStart(project.start_date || ''); setEditEnd(project.estimated_end_date || '')
    setFormError(''); setShowEditProject(true)
  }

  if (loadingProject) return <div className="loading-screen"><div className="spinner spinner-lg" /></div>
  if (!project) return <div className="empty-state"><div className="empty-title">Proyecto no encontrado</div></div>

  return (
    <div>
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/proyectos')}>← Volver</button>
          <div style={{ width: 1, height: 18, background: 'var(--border-light)' }} />
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Proyectos <span style={{ margin: '0 4px' }}>›</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{project.name}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {canConfigure && (
            <button className="btn btn-ghost btn-sm" onClick={openEditProject}>Editar Proyecto</button>
          )}
          <span className={STATE_BADGE[project.state as ProjectState] || 'badge badge-draft'}>
            {STATE_LABELS[project.state as ProjectState] || project.state}
          </span>
        </div>
      </div>

      {/* ── Project identity ── */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text-primary)', marginBottom: 4 }}>
          {project.name}
        </h1>
        {project.description && (
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: 600 }}>{project.description}</p>
        )}
      </div>

      {/* ── Stats row ── */}
      <div className="grid-5 mb-6" style={{ gap: 12 }}>
        {[
          { label: 'Avance Global', value: `${globalProgress}%`, color: 'var(--success)', accent: 'rgba(0,230,118,0.08)' },
          { label: 'Actividades', value: activities.length, color: 'var(--info)', accent: 'rgba(64,196,255,0.06)' },
          { label: 'Completadas', value: completedActs, color: 'var(--text-secondary)', accent: 'transparent' },
          { label: 'En Progreso', value: inProgressActs, color: 'var(--text-secondary)', accent: 'transparent' },
          { label: 'Tickets', value: tickets.length, color: 'var(--warning)', accent: 'rgba(255,179,0,0.06)' },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ background: s.accent, borderColor: 'rgba(255,255,255,0.06)', padding: '14px 18px' }}>
            <div className="stat-value" style={{ color: s.color, fontSize: '1.6rem' }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div className="tab-nav">
        {TABS.map(t => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'equipo' && techMembers.length > 0 && (
              <span style={{ fontSize: '0.65rem', background: 'var(--bg-overlay)', color: 'var(--text-muted)', padding: '1px 6px', borderRadius: 10 }}>{techMembers.length}</span>
            )}
          </button>
        ))}
        {/* Tab actions */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {tab === 'cronograma' && canConfigure && (
            <button className="btn btn-primary btn-sm" onClick={() => { setFormError(''); setShowCreateActivity(true) }}>+ Actividad</button>
          )}
          {tab === 'equipo' && canConfigure && (
            <button className="btn btn-primary btn-sm" onClick={() => { setFormError(''); setShowAddMember(true) }}>+ Miembro</button>
          )}
          {tab === 'info' && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setFormError(''); setShowCreateTicket(true) }}>+ Ticket</button>
          )}
        </div>
      </div>

      {/* ── INFO TAB ── */}
      {tab === 'info' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20, alignItems: 'start' }}>
          {/* Left: Project data */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Data card */}
            <div className="card">
              <div className="flex justify-between items-center mb-5">
                <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>Datos del Proyecto</h3>
                {canConfigure && (
                  <button className="btn btn-ghost btn-sm" onClick={openEditProject}>Editar</button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 32px' }}>
                <InfoRow label="Nombre" value={project.name} />
                <InfoRow label="Estado" value={<span className={STATE_BADGE[project.state as ProjectState] || 'badge'}>{STATE_LABELS[project.state as ProjectState]}</span>} />
                <InfoRow label="Metodología" value={methodology?.name} />
                <InfoRow label="Cliente" value={clientName(project.client_id)} />
                <InfoRow label="Fecha inicio" value={project.start_date ? formatDateShort(project.start_date) : null} />
                <InfoRow label="Fecha fin estimada" value={project.estimated_end_date ? formatDateShort(project.estimated_end_date) : null} />
              </div>
            </div>

            {/* Tickets */}
            <div className="card">
              <div className="flex justify-between items-center mb-4">
                <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>Tickets del Proyecto</h3>
                <div className="flex gap-2 items-center">
                  <span className="badge badge-neutral">{tickets.length}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => { setFormError(''); setShowCreateTicket(true) }}>+ Nuevo</button>
                </div>
              </div>
              {tickets.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <div className="empty-desc">Sin tickets en este proyecto.</div>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>ID</th><th>Título</th><th>Prioridad</th><th>Estado</th></tr>
                    </thead>
                    <tbody>
                      {tickets.slice(0, 6).map(t => (
                        <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
                          <td className="font-mono text-xs text-muted">TK-{String(t.id).padStart(4, '0')}</td>
                          <td className="font-semibold text-sm">{t.title}</td>
                          <td><span className={getPriorityBadgeClass(t.priority)}>{getPriorityLabel(t.priority)}</span></td>
                          <td><span className={getStateBadgeClass(t.state)}>{getStateLabel(t.state)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right: Progress */}
          <div className="card" style={{ position: 'sticky', top: 20 }}>
            <div className="flex justify-between items-start mb-5">
              <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>Avance del Proyecto</h3>
              <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--success)', letterSpacing: '-0.03em' }}>{globalProgress}%</span>
            </div>
            
            {/* Progress bar */}
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 6, height: 8, overflow: 'hidden', marginBottom: 20 }}>
              <div style={{
                height: '100%',
                width: `${globalProgress}%`,
                background: 'linear-gradient(90deg, var(--primary), var(--success))',
                borderRadius: 6,
                transition: 'width 0.5s ease',
              }} />
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { color: 'var(--success)', label: 'Completadas', count: completedActs },
                { color: 'var(--info)', label: 'En Progreso', count: inProgressActs },
                { color: 'var(--warning)', label: 'Tickets abiertos', count: tickets.filter(t => !['CERRADO','ARCHIVADO','CONFORMIDAD_FIRMADA'].includes(t.state)).length },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 3, background: item.color, flexShrink: 0 }} />
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.label}</span>
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{item.count}</span>
                </div>
              ))}
            </div>

            {/* Mini team */}
            {techMembers.length > 0 && (
              <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Equipo</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {techMembers.slice(0, 6).map(m => (
                    <div key={m.id} className="user-avatar" title={`${userName(m.user_id)} · ${m.role}`} style={{ width: 28, height: 28, fontSize: '0.65rem' }}>
                      {userName(m.user_id).charAt(0).toUpperCase()}
                    </div>
                  ))}
                  {techMembers.length > 6 && (
                    <div className="user-avatar" style={{ width: 28, height: 28, fontSize: '0.6rem', background: 'var(--bg-overlay)' }}>+{techMembers.length - 6}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── CRONOGRAMA TAB ── */}
      {tab === 'cronograma' && (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="section-title" style={{ margin: 0 }}>Actividades del Cronograma</h2>
            <span className="badge badge-neutral">{activities.length} actividades</span>
          </div>

          {loadingActivities ? (
            <div className="loading-screen" style={{ padding: '2rem' }}><div className="spinner" /></div>
          ) : activities.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-title">Sin actividades</div>
              <div className="empty-desc">Añade una actividad para comenzar el cronograma.</div>
            </div>
          ) : (
            <div className="timeline">
              {activities.map(act => {
                const phaseInfo = act.phase_id ? phaseMap[act.phase_id] : null
                return (
                  <div key={act.id} className="timeline-item">
                    <div className="timeline-marker" />
                    <div className="timeline-content">
                      <div className="flex items-start justify-between">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)', marginBottom: 3 }}>{act.name}</div>
                          {phaseInfo && (
                            <div className="activity-phase-breadcrumb">
                              {phaseInfo.stageName} <span className="breadcrumb-sep">›</span> {phaseInfo.phaseName}
                            </div>
                          )}
                          {act.description && <div className="text-xs text-secondary mt-1">{act.description}</div>}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 16 }}>
                          <span className={act.progress_percentage === 100 ? 'badge badge-success' : 'badge badge-info'}>
                            {act.progress_percentage === 100 ? 'Completada' : 'En Progreso'}
                          </span>
                          <div className="text-xs text-muted mt-1 font-mono">{act.progress_percentage}%</div>
                        </div>
                      </div>
                      {/* Progress mini-bar */}
                      <div style={{ marginTop: 10, background: 'var(--bg-elevated)', height: 4, borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${act.progress_percentage}%`, background: act.progress_percentage === 100 ? 'var(--success)' : 'var(--primary)', borderRadius: 2 }} />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── EQUIPO TAB ── */}
      {tab === 'equipo' && (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="section-title" style={{ margin: 0 }}>Equipo del Proyecto</h2>
            <span className="badge badge-neutral">{techMembers.length} miembro{techMembers.length !== 1 ? 's' : ''}</span>
          </div>
          {techMembers.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-title">Sin equipo asignado</div>
              <div className="empty-desc">Añade miembros para asignarles roles en el proyecto.</div>
            </div>
          ) : (
            <div className="grid-3">
              {techMembers.map(m => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '12px 16px' }}>
                  <div className="user-card">
                    <div className="user-avatar">{userName(m.user_id).charAt(0).toUpperCase()}</div>
                    <div className="user-info">
                      <div className="user-name">{userName(m.user_id)}</div>
                      <div className="user-role">{getRoleLabel(m.role)}</div>
                    </div>
                  </div>
                  {canConfigure && (
                    <button className="btn btn-danger btn-sm" style={{ fontSize: '0.7rem', padding: '3px 10px' }} onClick={() => removeMemberMut.mutate(m.user_id)}>Quitar</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── METODOLOGIA TAB ── */}
      {tab === 'metodologia' && (
        <div className="card">
          {!methodology ? (
            <div className="empty-state" style={{ padding: '40px' }}>
              <div className="empty-title">Sin metodología</div>
              <div className="empty-desc">Este proyecto no tiene una metodología asignada.</div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="section-title" style={{ margin: 0 }}>{methodology.name}</h2>
                  {methodology.description && <p className="text-secondary text-sm" style={{ marginTop: 4 }}>{methodology.description}</p>}
                </div>
                <span className="badge badge-purple">Global</span>
              </div>
              <div className="timeline">
                {methodology.stages?.map((stage: any, idx: number) => (
                  <div key={stage.id} className="timeline-item">
                    <div className="timeline-marker" style={{ background: 'var(--primary)', color: '#fff', fontSize: '0.65rem', fontWeight: 700 }}>{idx + 1}</div>
                    <div className="timeline-content">
                      <div className="font-bold text-sm mb-2">{stage.name}</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {stage.phases?.map((p: any) => (
                          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            <span style={{ color: 'var(--text-disabled)' }}>›</span>
                            {p.name}
                            {p.ecm_defs?.length > 0 && (
                              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginLeft: 4 }}>({p.ecm_defs.length} ECM)</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── RANKING TAB ── */}
      {tab === 'ranking' && (
        <div className="card">
          <div className="empty-state" style={{ padding: '60px 20px' }}>
            <div className="empty-title">Ranking de Rendimiento</div>
            <div className="empty-desc" style={{ maxWidth: 380, margin: '8px auto 0' }}>
              Esta sección mostrará métricas de resolución de tickets, velocidad y calidad por desarrollador.
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Editar Proyecto ── */}
      {showEditProject && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowEditProject(false)}>
          <div className="modal modal-wide" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 className="modal-title">Editar Proyecto</h2>
            {formError && <div className="alert alert-error mb-4">{formError}</div>}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nombre *</label>
                <input className="form-input" value={editName} onChange={e => setEditName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Estado</label>
                <select className="form-select" value={editState} onChange={e => setEditState(e.target.value as ProjectState)}>
                  {Object.entries(STATE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Descripción</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={editDesc} onChange={e => setEditDesc(e.target.value)} />
            </div>
            <div className="form-section-label">Configuración</div>
            <div className="form-group">
              <label className="form-label">Metodología</label>
              <select className="form-select" value={editMethId} onChange={e => setEditMethId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">— Ninguna —</option>
                {methodologies.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cliente</label>
                <select className="form-select" value={editClientId} onChange={e => setEditClientId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">— Sin cliente —</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Equipo de Desarrollo</label>
                <select className="form-select" value={editTeamId} onChange={e => setEditTeamId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">— Sin equipo —</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Fecha de Inicio</label>
                <input type="date" className="form-input" value={editStart} onChange={e => setEditStart(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Fecha Estimada de Fin</label>
                <input type="date" className="form-input" value={editEnd} onChange={e => setEditEnd(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowEditProject(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!editName.trim() || updateProjectMut.isPending} onClick={() => updateProjectMut.mutate()}>
                {updateProjectMut.isPending ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Añadir Miembro ── */}
      {showAddMember && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowAddMember(false)}>
          <div className="modal">
            <h2 className="modal-title">Añadir Miembro</h2>
            {formError && <div className="alert alert-error mb-4">{formError}</div>}
            <div className="form-group">
              <label className="form-label">Usuario</label>
              <select className="form-select" value={memberUserId} onChange={e => setMemberUserId(e.target.value)}>
                <option value="">— Seleccionar —</option>
                {allUsers.filter(u => u.is_active && !members.find(m => m.user_id === u.id)).map(u => (
                  <option key={u.id} value={u.id}>{u.full_name} · {u.email}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Rol en el Proyecto</label>
              <select className="form-select" value={memberRole} onChange={e => setMemberRole(e.target.value as ProjectRole)}>
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowAddMember(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!memberUserId || addMemberMut.isPending} onClick={() => addMemberMut.mutate()}>
                {addMemberMut.isPending ? 'Añadiendo...' : 'Añadir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Nueva Actividad ── */}
      {showCreateActivity && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowCreateActivity(false)}>
          <div className="modal modal-wide">
            <h2 className="modal-title">Nueva Actividad</h2>
            <p className="modal-subtitle">Los entregables (ECMs) obligatorios de la fase se generarán automáticamente.</p>
            {formError && <div className="alert alert-error mb-4">{formError}</div>}
            <div className="form-group">
              <label className="form-label">Nombre *</label>
              <input className="form-input" autoFocus value={actName} onChange={e => setActName(e.target.value)} placeholder="Ej: Levantamiento de Requerimientos" />
            </div>
            <div className="form-group">
              <label className="form-label">Fase de la Metodología *</label>
              <select className="form-select" value={actPhaseId} onChange={e => setActPhaseId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">— Seleccionar Fase —</option>
                {methodology?.stages?.map(stage => (
                  <optgroup key={stage.id} label={stage.name}>
                    {stage.phases?.map(phase => <option key={phase.id} value={phase.id}>{phase.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            {selectedPhase && (selectedPhase.ecm_defs?.filter(e => e.is_mandatory).length ?? 0) > 0 && (
              <div className="ecm-preview-box mb-4">
                <div className="ecm-preview-title">Entregables que se generarán</div>
                <div className="ecm-preview-list">
                  {selectedPhase.ecm_defs!.filter(e => e.is_mandatory).map(e => (
                    <div key={e.id} className="ecm-preview-item">
                      <div className="ecm-preview-dot" />
                      <span>{e.name} <span className="text-muted text-xs">({e.type})</span></span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateActivity(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!actName.trim() || !actPhaseId || createActivityMut.isPending} onClick={() => createActivityMut.mutate()}>
                {createActivityMut.isPending ? 'Creando...' : 'Crear Actividad'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Nuevo Ticket ── */}
      {showCreateTicket && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowCreateTicket(false)}>
          <div className="modal modal-wide">
            <h2 className="modal-title">Nuevo Ticket</h2>
            {formError && <div className="alert alert-error mb-4">{formError}</div>}
            <div className="form-group">
              <label className="form-label">Título *</label>
              <input className="form-input" autoFocus value={ticketTitle} onChange={e => setTicketTitle(e.target.value)} placeholder="Describe brevemente el cambio..." />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Tipo de Cambio *</label>
                <select className="form-select" value={ticketChangeType} onChange={e => setTicketChangeType(e.target.value)}>
                  <option value="NUEVA_FUNCIONALIDAD">Nueva Funcionalidad</option>
                  <option value="MEJORA">Mejora</option>
                  <option value="CORRECCION_BUG">Corrección de Bug</option>
                  <option value="SOPORTE">Soporte</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Prioridad *</label>
                <select className="form-select" value={ticketPriority} onChange={e => setTicketPriority(e.target.value)}>
                  <option value="LOW">Baja</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">Alta</option>
                  <option value="CRITICAL">Crítica</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Descripción (Problema o Solicitud) *</label>
              <textarea className="form-textarea" style={{ minHeight: '80px' }} value={ticketDesc} onChange={e => setTicketDesc(e.target.value)} placeholder="Detalla el problema o solicitud de cambio..." />
            </div>
            <div className="form-group">
              <label className="form-label">Justificación (Motivo de negocio / Necesidad) *</label>
              <textarea className="form-textarea" style={{ minHeight: '80px' }} value={ticketJustif} onChange={e => setTicketJustif(e.target.value)} placeholder="Explica por qué es necesario este cambio y su valor..." />
            </div>
            <div className="form-group">
              <label className="form-label">ECM Afectado (opcional)</label>
              <select className="form-select" value={ticketEcmId} onChange={e => setTicketEcmId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">— General (sin ECM específico) —</option>
                {activities.map(act => act.ecms?.length > 0 ? (
                  <optgroup key={act.id} label={act.name}>
                    {act.ecms.map(ecm => <option key={ecm.id} value={ecm.id}>{ecm.name}</option>)}
                  </optgroup>
                ) : null)}
              </select>
              <div className="form-help">Vincula el ticket a un entregable para mantener la trazabilidad.</div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateTicket(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!ticketTitle.trim() || !ticketDesc.trim() || !ticketJustif.trim() || createTicketMut.isPending} onClick={() => createTicketMut.mutate()}>
                {createTicketMut.isPending ? 'Creando...' : 'Crear Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
