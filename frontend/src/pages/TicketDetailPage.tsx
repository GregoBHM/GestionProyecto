import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ticketsApi, projectsApi, adminApi } from '../api/endpoints'
import { useAuth } from '../contexts/AuthContext'
import {
  getStateBadgeClass, getStateLabel,
  getPriorityBadgeClass, getPriorityLabel,
  formatDate, getActionLabel, getTimelineDotClass, getChangeTypeLabel,
} from '../utils/formatters'
import type { TicketState } from '../types'

// ── Componente Modal de Acción de Workflow ──────────────────────
function WorkflowModal({
  title,
  onClose,
  onConfirm,
  loading,
  children,
}: {
  title: string
  onClose: () => void
  onConfirm: () => void
  loading: boolean
  children?: React.ReactNode
}) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 className="modal-title">{title}</h2>
        {children}
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancelar</button>
          <button id="workflow-confirm-btn" className="btn btn-primary" onClick={onConfirm} disabled={loading}>
            {loading ? 'Procesando...' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Mapa de pasos del flujo visual ──────────────────────────────
const FLOW_STEPS: { state: TicketState; label: string }[] = [
  { state: 'DRAFT', label: 'Borrador' },
  { state: 'PENDING_DIRECTOR', label: 'Dir.' },
  { state: 'OFICIALIZADO', label: 'Oficial.' },
  { state: 'EN_ANALISIS', label: 'Análisis' },
  { state: 'PENDING_CCB', label: 'CCB' },
  { state: 'DESARROLLO', label: 'Dev' },
  { state: 'STAGING_QA', label: 'QA' },
  { state: 'LISTO_DEPLOY', label: 'Deploy' },
  { state: 'PRODUCCION', label: 'Prod.' },
  { state: 'CERRADO', label: 'Cerrado' },
]

const STATE_ORDER = FLOW_STEPS.map((s) => s.state)

function getStepStatus(step: TicketState, current: TicketState): 'completed' | 'active' | 'danger' | '' {
  if (['RECHAZADO', 'ARCHIVADO'].includes(current)) return ''
  const stepIdx = STATE_ORDER.indexOf(step)
  const currIdx = STATE_ORDER.indexOf(current)
  if (stepIdx < currIdx) return 'completed'
  if (stepIdx === currIdx) return 'active'
  return ''
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const ticketId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [comment, setComment] = useState('')
  const [activeModal, setActiveModal] = useState<string | null>(null)
  const [devIds, setDevIds] = useState<number[]>([])
  const [hours, setHours] = useState('')
  const [cost, setCost] = useState('')
  const [costAssignee, setCostAssignee] = useState('')
  const [isFastTrack, setIsFastTrack] = useState(false)
  const [newPriority, setNewPriority] = useState('HIGH')

  const [techRisks, setTechRisks] = useState('')
  const [affectedModules, setAffectedModules] = useState('')
  const [techTags, setTechTags] = useState('')

  const openModal = (name: string) => { setComment(''); setActiveModal(name) }
  const closeModal = () => setActiveModal(null)
  const handleSuccess = () => { invalidate(); closeModal() }

  const { data: ticket, isLoading } = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: () => ticketsApi.get(ticketId),
  })

  const { data: audit = [] } = useQuery({
    queryKey: ['audit', ticketId],
    queryFn: () => ticketsApi.getAudit(ticketId),
  })

  const { data: evidences = [] } = useQuery({
    queryKey: ['evidences', ticketId],
    queryFn: () => ticketsApi.getEvidences(ticketId),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['members', ticket?.project_id],
    queryFn: () => projectsApi.listMembers(ticket!.project_id),
    enabled: !!ticket,
  })

  const devMembers = members.filter((m) => m.role === 'DEV')

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['ticket', ticketId] })
    qc.invalidateQueries({ queryKey: ['audit', ticketId] })
    qc.invalidateQueries({ queryKey: ['my-tasks'] })
  }

  const submitMut = useMutation({ mutationFn: () => ticketsApi.submit(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const dirApproveMut = useMutation({ mutationFn: () => ticketsApi.directorReview(ticketId, true, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const dirRejectMut = useMutation({ mutationFn: () => ticketsApi.directorReview(ticketId, false, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const oficializarMut = useMutation({ mutationFn: () => ticketsApi.cmOficializar(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const techPropMut = useMutation({
    mutationFn: () => ticketsApi.submitImpact(ticketId, {
      estimated_hours: Number(hours),
      estimated_cost: cost,
      technical_risks: techRisks || undefined,
      affected_modules: affectedModules || undefined,
      tags: techTags || undefined,
      comment,
    }),
    onSuccess: handleSuccess,
  })
  const ccbApproveMut = useMutation({ mutationFn: () => ticketsApi.ccbReview(ticketId, true, isFastTrack, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const ccbRejectMut = useMutation({ mutationFn: () => ticketsApi.ccbReview(ticketId, false, false, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const assignDevsMut = useMutation({ mutationFn: () => ticketsApi.assignDevs(ticketId, devIds, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const requestMergeMut = useMutation({ mutationFn: () => ticketsApi.requestMerge(ticketId, { notes: comment }).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const mergeApproveMut = useMutation({ mutationFn: () => ticketsApi.mergeReview(ticketId, true, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const mergeRejectMut = useMutation({ mutationFn: () => ticketsApi.mergeReview(ticketId, false, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const qaApproveMut = useMutation({ mutationFn: () => ticketsApi.qaApprove(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const qaRejectMut = useMutation({ mutationFn: () => ticketsApi.qaReject(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const deployMut = useMutation({ mutationFn: () => ticketsApi.deploy(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const uatSignMut = useMutation({ mutationFn: () => ticketsApi.uatSign(ticketId, true, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const uatRejectMut = useMutation({ mutationFn: () => ticketsApi.uatSign(ticketId, false, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const closeMut = useMutation({ mutationFn: () => ticketsApi.close(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const archiveMut = useMutation({ mutationFn: () => ticketsApi.archive(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const hotfixMut = useMutation({ mutationFn: () => ticketsApi.hotfix(ticketId, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })
  const escalateMut = useMutation({ mutationFn: () => ticketsApi.escalate(ticketId, newPriority, comment).then(r => r.data), onSuccess: () => { invalidate(); closeModal() } })

  const CommentField = () => (
    <div className="form-group mt-4">
      <label className="form-label" htmlFor="workflow-comment">Comentario (opcional)</label>
      <textarea id="workflow-comment" className="form-textarea" style={{ minHeight: 80 }} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Agrega un comentario o justificación..." />
    </div>
  )

  if (isLoading) return <div className="loading-screen"><div className="spinner spinner-lg" /></div>
  if (!ticket) return <div className="empty-state"><div className="empty-title">Ticket no encontrado</div></div>

  const state = ticket.state

  return (
    <div>
      {/* Breadcrumb */}
      <div style={{ marginBottom: '0.5rem' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/proyectos/${ticket.project_id}`)}>
          ← Volver al Proyecto
        </button>
      </div>

      {/* Header */}
      <div className="page-header">
        <div style={{ flex: 1 }}>
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <span className="text-muted text-sm">#{ticket.id}</span>
            <span className={getStateBadgeClass(state)}>{getStateLabel(state)}</span>
            <span className={`badge ${getPriorityBadgeClass(ticket.priority)}`}>{getPriorityLabel(ticket.priority)}</span>
            {ticket.change_type && (
              <span className="badge badge-neutral">{getChangeTypeLabel(ticket.change_type)}</span>
            )}
          </div>
          <h1 className="page-title" style={{ fontSize: '1.4rem' }}>{ticket.title}</h1>
        </div>
      </div>

      {/* Flujo visual de estados */}
      {!['RECHAZADO', 'ARCHIVADO', 'HOTFIX'].includes(state) && (
        <div className="card mb-6" style={{ overflowX: 'auto' }}>
          <div className="state-flow" style={{ minWidth: 600 }}>
            {FLOW_STEPS.map((step, i) => {
              const status = getStepStatus(step.state, state)
              return (
                <div key={step.state} className={`state-step ${status}`}>
                  <div className="state-step-dot">
                    {status === 'completed' ? '✓' : i + 1}
                  </div>
                  <div className="state-step-label">{step.label}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left column */}
        <div className="flex-col gap-4" style={{ display: 'flex' }}>
          {/* Info del ticket */}
          <div className="card">
            <h2 className="font-bold mb-4" style={{ fontSize: '1rem' }}>Detalles</h2>
            <div className="flex-col gap-3" style={{ display: 'flex' }}>
              <div>
                <div className="text-xs text-muted font-semibold mb-1">DESCRIPCIÓN</div>
                <p className="text-sm">{ticket.description}</p>
              </div>
              {ticket.justification && (
                <div>
                  <div className="text-xs text-muted font-semibold mb-1">JUSTIFICACIÓN</div>
                  <p className="text-sm text-secondary">{ticket.justification}</p>
                </div>
              )}
              <div className="grid-2">
                <div>
                  <div className="text-xs text-muted font-semibold mb-1">CREADO</div>
                  <div className="text-sm">{formatDate(ticket.created_at)}</div>
                </div>
                {ticket.updated_at && (
                  <div>
                    <div className="text-xs text-muted font-semibold mb-1">ACTUALIZADO</div>
                    <div className="text-sm">{formatDate(ticket.updated_at)}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Análisis y Evaluación Técnica */}
          {ticket.impact && (
            <div className="card">
              <h2 className="font-bold mb-4" style={{ fontSize: '1rem' }}>Análisis y Evaluación Técnica</h2>
              <div className="grid-2 gap-4">
                <div>
                  <div className="text-xs text-muted font-semibold mb-1">HORAS ESTIMADAS</div>
                  <div className="text-sm">{ticket.impact.estimated_hours || 0} h</div>
                </div>
                <div>
                  <div className="text-xs text-muted font-semibold mb-1">MÓDULOS AFECTADOS</div>
                  <div className="text-sm">{ticket.impact.affected_modules || <span className="text-muted">—</span>}</div>
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs text-muted font-semibold mb-1">RIESGOS TÉCNICOS</div>
                <p className="text-sm">{ticket.impact.technical_risks || <span className="text-muted">—</span>}</p>
              </div>
              <div className="mt-4">
                <div className="text-xs text-muted font-semibold mb-2">ETIQUETAS TÉCNICAS</div>
                <div className="flex gap-2 flex-wrap">
                  {ticket.impact.tags ? ticket.impact.tags.split(',').map((tag: string, i: number) => (
                    <span key={i} className="badge badge-info">{tag.trim()}</span>
                  )) : <span className="text-muted text-sm">—</span>}
                </div>
              </div>
            </div>
          )}

          {/* Acciones de Workflow */}
          <div className="card">
            <h2 className="font-bold mb-4" style={{ fontSize: '1rem' }}>Acciones Disponibles</h2>
            <div className="flex-col gap-2" style={{ display: 'flex' }}>
              {state === 'DRAFT' && (
                <button id="action-submit" className="btn btn-primary w-full" onClick={() => openModal('submit')}>
                  Enviar al Director
                </button>
              )}
              {state === 'PENDING_DIRECTOR' && (
                <>
                  <button id="action-dir-approve" className="btn btn-success w-full" onClick={() => openModal('dir-approve')}>
                    Aprobar (Director)
                  </button>
                  <button id="action-dir-reject" className="btn btn-danger w-full" onClick={() => openModal('dir-reject')}>
                    Rechazar (Director)
                  </button>
                </>
              )}
              {state === 'OFICIALIZADO' && (
                <button id="action-oficializar" className="btn btn-primary w-full" onClick={() => openModal('oficializar')}>
                  Iniciar Análisis
                </button>
              )}
              {state === 'EN_ANALISIS' && (
                <button id="action-tech-prop" className="btn btn-primary w-full" onClick={() => openModal('tech-prop')}>
                  Emitir Propuesta Técnica
                </button>
              )}
              {state === 'PENDING_CCB' && (
                <>
                  <button id="action-ccb-approve" className="btn btn-success w-full" onClick={() => openModal('ccb-approve')}>
                    Aprobar (CCB)
                  </button>
                  <button id="action-ccb-reject" className="btn btn-danger w-full" onClick={() => openModal('ccb-reject')}>
                    Rechazar (CCB)
                  </button>
                </>
              )}
              {(state === 'FAST_TRACK' || state === 'DESARROLLO') && (
                <button id="action-assign-devs" className="btn btn-primary w-full" onClick={() => openModal('assign-devs')}>
                  Asignar Desarrolladores
                </button>
              )}
              {state === 'DESARROLLO' && (
                <button id="action-request-merge" className="btn btn-primary w-full" onClick={() => openModal('request-merge')}>
                  Solicitar Merge
                </button>
              )}
              {state === 'PENDING_MERGE' && (
                <>
                  <button id="action-merge-approve" className="btn btn-success w-full" onClick={() => openModal('merge-approve')}>
                    Aprobar Merge
                  </button>
                  <button id="action-merge-reject" className="btn btn-danger w-full" onClick={() => openModal('merge-reject')}>
                    Rechazar Merge
                  </button>
                </>
              )}
              {state === 'STAGING_QA' && (
                <>
                  <button id="action-qa-approve" className="btn btn-success w-full" onClick={() => openModal('qa-approve')}>
                    Aprobar QA
                  </button>
                  <button id="action-qa-reject" className="btn btn-danger w-full" onClick={() => openModal('qa-reject')}>
                    Rechazar QA
                  </button>
                </>
              )}
              {state === 'LISTO_DEPLOY' && (
                <button id="action-deploy" className="btn btn-primary w-full" onClick={() => openModal('deploy')}>
                  Realizar Deploy
                </button>
              )}
              {state === 'PRODUCCION' && (
                <>
                  <button id="action-uat-sign" className="btn btn-success w-full" onClick={() => openModal('uat-sign')}>
                    Firmar Conformidad UAT
                  </button>
                  <button id="action-uat-reject" className="btn btn-danger w-full" onClick={() => openModal('uat-reject')}>
                    Rechazar UAT
                  </button>
                </>
              )}
              {state === 'CONFORMIDAD_FIRMADA' && (
                <button id="action-close" className="btn btn-primary w-full" onClick={() => openModal('close')}>
                  Cerrar Ticket
                </button>
              )}

              {/* Acciones especiales */}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', marginTop: '0.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button id="action-escalate" className="btn btn-ghost btn-sm w-full" onClick={() => openModal('escalate')}>
                  Escalar Prioridad
                </button>
                {!['CERRADO', 'ARCHIVADO'].includes(state) && (
                  <button id="action-hotfix" className="btn btn-ghost btn-sm w-full" style={{ color: 'var(--danger)' }} onClick={() => openModal('hotfix')}>
                    Marcar como Hotfix
                  </button>
                )}
                {user?.is_sysadmin && !['CERRADO', 'ARCHIVADO'].includes(state) && (
                  <button id="action-archive" className="btn btn-danger btn-sm w-full" onClick={() => openModal('archive')}>
                    Archivar Ticket
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Evidencias DEV */}
          <div className="card">
            <h2 className="font-bold mb-3" style={{ fontSize: '1rem' }}>Evidencias de Desarrollo ({evidences.length})</h2>
            {evidences.length === 0 ? (
              <p className="text-sm text-muted">Sin evidencias de desarrollo subidas.</p>
            ) : (
              <div className="flex-col gap-2" style={{ display: 'flex' }}>
                {evidences.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex-col gap-1 text-sm"
                    style={{
                      padding: '0.5rem 0.75rem',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--r-sm)',
                    }}
                  >
                    <div className="font-semibold">DEV #{ev.dev_id}</div>
                    {ev.git_branch_url && <div><span className="text-muted">Branch: </span><a href={ev.git_branch_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{ev.git_branch_url}</a></div>}
                    {ev.pull_request_url && <div><span className="text-muted">PR: </span><a href={ev.pull_request_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{ev.pull_request_url}</a></div>}
                    {ev.notes && <div className="text-secondary mt-1">{ev.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Timeline de Auditoría */}
        <div className="card">
          <h2 className="font-bold mb-4" style={{ fontSize: '1rem' }}>Historial de Auditoría</h2>
          {audit.length === 0 ? (
            <p className="text-sm text-muted">Sin registros de auditoría.</p>
          ) : (
            <div className="timeline">
              {[...audit].reverse().map((entry) => (
                <div key={entry.id} className="timeline-item">
                  <div className={`timeline-dot ${getTimelineDotClass(entry.action)}`} />
                  <div className="timeline-body">
                    <div className="flex justify-between items-start">
                      <span className="timeline-action">{getActionLabel(entry.action)}</span>
                      <span className="timeline-time">{formatDate(entry.timestamp)}</span>
                    </div>
                    {(entry.from_state || entry.to_state) && (
                      <div className="flex items-center gap-1 mt-2">
                        {entry.from_state && (
                          <span className={getStateBadgeClass(entry.from_state)} style={{ fontSize: '0.65rem' }}>
                            {getStateLabel(entry.from_state)}
                          </span>
                        )}
                        {entry.from_state && entry.to_state && <span className="text-muted" style={{ fontSize: '0.7rem' }}>→</span>}
                        {entry.to_state && (
                          <span className={getStateBadgeClass(entry.to_state)} style={{ fontSize: '0.65rem' }}>
                            {getStateLabel(entry.to_state)}
                          </span>
                        )}
                      </div>
                    )}
                    {entry.comment && (
                      <div className="timeline-comment">{entry.comment}</div>
                    )}
                    <div className="text-xs text-muted mt-2">
                      Usuario #{entry.actor_id}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modales de Workflow ── */}
      {activeModal === 'submit' && (
        <WorkflowModal title="Enviar al Director" onClose={closeModal} onConfirm={() => submitMut.mutate()} loading={submitMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'dir-approve' && (
        <WorkflowModal title="Aprobar como Director" onClose={closeModal} onConfirm={() => dirApproveMut.mutate()} loading={dirApproveMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'dir-reject' && (
        <WorkflowModal title="Rechazar como Director" onClose={closeModal} onConfirm={() => dirRejectMut.mutate()} loading={dirRejectMut.isPending}>
          <div className="alert alert-error mb-4">Esta acción rechazará el ticket permanentemente.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'oficializar' && (
        <WorkflowModal title="Iniciar Análisis" onClose={closeModal} onConfirm={() => oficializarMut.mutate()} loading={oficializarMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'tech-prop' && (
        <WorkflowModal title="Propuesta Técnica" onClose={closeModal} onConfirm={() => techPropMut.mutate()} loading={techPropMut.isPending}>
          <div className="grid-2 gap-4">
            <div className="form-group">
              <label className="form-label" htmlFor="prop-hours">Horas Estimadas *</label>
              <input id="prop-hours" type="number" className="form-input" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Ej: 40" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-cost">Costo Estimado *</label>
              <input id="prop-cost" className="form-input" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Ej: $2,000 USD" />
            </div>
          </div>
          <div className="grid-2 gap-4 mt-2">
            <div className="form-group">
              <label className="form-label" htmlFor="prop-modules">Módulos Afectados</label>
              <input id="prop-modules" className="form-input" value={affectedModules} onChange={(e) => setAffectedModules(e.target.value)} placeholder="Ej: Facturación, API Core" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-tags">Etiquetas Técnicas (separadas por comas)</label>
              <input id="prop-tags" className="form-input" value={techTags} onChange={(e) => setTechTags(e.target.value)} placeholder="Ej: backend, urgente, db" />
            </div>
          </div>
          <div className="form-group mt-2">
            <label className="form-label" htmlFor="prop-risks">Riesgos Técnicos</label>
            <textarea id="prop-risks" className="form-textarea" value={techRisks} onChange={(e) => setTechRisks(e.target.value)} placeholder="Ej: Posible caída del servicio de pagos durante el despliegue..." />
          </div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'ccb-approve' && (
        <WorkflowModal title="Aprobar (CCB)" onClose={closeModal} onConfirm={() => ccbApproveMut.mutate()} loading={ccbApproveMut.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="cost-assignee">Imputación de Costo</label>
            <input id="cost-assignee" className="form-input" value={costAssignee} onChange={(e) => setCostAssignee(e.target.value)} placeholder="Ej: CC-Marketing-001" />
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input type="checkbox" checked={isFastTrack} onChange={(e) => setIsFastTrack(e.target.checked)} />
              Aprobar como Fast Track
            </label>
          </div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'ccb-reject' && (
        <WorkflowModal title="Rechazar (CCB)" onClose={closeModal} onConfirm={() => ccbRejectMut.mutate()} loading={ccbRejectMut.isPending}>
          <div className="alert alert-error mb-4">El ticket será rechazado.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'assign-devs' && (
        <WorkflowModal title="Asignar Desarrolladores" onClose={closeModal} onConfirm={() => assignDevsMut.mutate()} loading={assignDevsMut.isPending}>
          <div className="form-group">
            <label className="form-label">Selecciona DEVs del proyecto</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 180, overflowY: 'auto' }}>
              {devMembers.length === 0 ? (
                <p className="text-sm text-muted">No hay DEVs asignados al proyecto.</p>
              ) : devMembers.map((m) => (
                <label key={m.user_id} className="checkbox-label" style={{ padding: '0.5rem', borderRadius: 'var(--r-sm)', background: devIds.includes(m.user_id) ? 'var(--accent-dim)' : 'var(--bg-elevated)' }}>
                  <input
                    type="checkbox"
                    checked={devIds.includes(m.user_id)}
                    onChange={(e) => setDevIds(e.target.checked ? [...devIds, m.user_id] : devIds.filter((id) => id !== m.user_id))}
                  />
                  DEV #{m.user_id}
                </label>
              ))}
            </div>
          </div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'request-merge' && (
        <WorkflowModal title="Solicitar Merge" onClose={closeModal} onConfirm={() => requestMergeMut.mutate()} loading={requestMergeMut.isPending}>
          <div className="alert alert-info">Asegúrate de incluir URLs o notas en el comentario sobre la evidencia.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'merge-approve' && (
        <WorkflowModal title="Aprobar Merge" onClose={closeModal} onConfirm={() => mergeApproveMut.mutate()} loading={mergeApproveMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'merge-reject' && (
        <WorkflowModal title="Rechazar Merge" onClose={closeModal} onConfirm={() => mergeRejectMut.mutate()} loading={mergeRejectMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'qa-approve' && (
        <WorkflowModal title="Aprobar QA" onClose={closeModal} onConfirm={() => qaApproveMut.mutate()} loading={qaApproveMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'qa-reject' && (
        <WorkflowModal title="Rechazar QA" onClose={closeModal} onConfirm={() => qaRejectMut.mutate()} loading={qaRejectMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'deploy' && (
        <WorkflowModal title="Deploy a Producción" onClose={closeModal} onConfirm={() => deployMut.mutate()} loading={deployMut.isPending}>
          <div className="alert alert-info mb-4">Esto marcará el cambio como desplegado en producción.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'uat-sign' && (
        <WorkflowModal title="Firmar Conformidad UAT" onClose={closeModal} onConfirm={() => uatSignMut.mutate()} loading={uatSignMut.isPending}>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'uat-reject' && (
        <WorkflowModal title="Rechazar UAT" onClose={closeModal} onConfirm={() => uatRejectMut.mutate()} loading={uatRejectMut.isPending}>
          <div className="alert alert-error mb-4">El ticket regresará a Desarrollo.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'close' && (
        <WorkflowModal title="Cerrar Ticket" onClose={closeModal} onConfirm={() => closeMut.mutate()} loading={closeMut.isPending}>
          <div className="alert alert-success mb-4">El ticket quedará cerrado definitivamente.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'hotfix' && (
        <WorkflowModal title="Marcar como Hotfix" onClose={closeModal} onConfirm={() => hotfixMut.mutate()} loading={hotfixMut.isPending}>
          <div className="alert alert-error mb-4">El ticket se marcará como HOTFIX con prioridad CRÍTICA.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'archive' && (
        <WorkflowModal title="Archivar Ticket" onClose={closeModal} onConfirm={() => archiveMut.mutate()} loading={archiveMut.isPending}>
          <div className="alert alert-error mb-4">Esta acción es irreversible.</div>
          <CommentField />
        </WorkflowModal>
      )}
      {activeModal === 'escalate' && (
        <WorkflowModal title="Escalar Prioridad" onClose={closeModal} onConfirm={() => escalateMut.mutate()} loading={escalateMut.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="new-priority-select">Nueva Prioridad</label>
            <select id="new-priority-select" className="form-select" value={newPriority} onChange={(e) => setNewPriority(e.target.value)}>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">Alta</option>
              <option value="CRITICAL">Crítica</option>
            </select>
          </div>
          <CommentField />
        </WorkflowModal>
      )}
    </div>
  )
}
