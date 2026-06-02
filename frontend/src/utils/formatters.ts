import type { TicketState, TicketPriority } from '../types'

// ── Colores por estado ────────────────────────────────────────────
export function getStateBadgeClass(state: TicketState): string {
  const map: Record<TicketState, string> = {
    DRAFT: 'badge badge-draft',
    PENDING_DIRECTOR: 'badge badge-pending',
    OFICIALIZADO: 'badge badge-active',
    EN_ANALISIS: 'badge badge-active',
    PENDING_CCB: 'badge badge-pending',
    FAST_TRACK: 'badge badge-cyan',
    DESARROLLO: 'badge badge-purple',
    STAGING_QA: 'badge badge-purple',
    PENDING_MERGE: 'badge badge-warning',
    LISTO_DEPLOY: 'badge badge-success',
    PRODUCCION: 'badge badge-success',
    CONFORMIDAD_FIRMADA: 'badge badge-success',
    CERRADO: 'badge badge-draft',
    RECHAZADO: 'badge badge-danger',
    ARCHIVADO: 'badge badge-draft',
    HOTFIX: 'badge badge-danger',
  }
  return map[state] || 'badge badge-draft'
}

export function getStateLabel(state: TicketState): string {
  const labels: Record<TicketState, string> = {
    DRAFT: 'Borrador',
    PENDING_DIRECTOR: 'Pend. Director',
    OFICIALIZADO: 'Oficializado',
    EN_ANALISIS: 'En Análisis',
    PENDING_CCB: 'Pend. CCB',
    FAST_TRACK: 'Fast Track',
    DESARROLLO: 'Desarrollo',
    STAGING_QA: 'Staging / QA',
    PENDING_MERGE: 'Pend. Merge',
    LISTO_DEPLOY: 'Listo Deploy',
    PRODUCCION: 'Producción',
    CONFORMIDAD_FIRMADA: 'UAT Firmado',
    CERRADO: 'Cerrado',
    RECHAZADO: 'Rechazado',
    ARCHIVADO: 'Archivado',
    HOTFIX: 'Hotfix',
  }
  return labels[state] || state
}

export function getPriorityBadgeClass(priority: TicketPriority): string {
  return `badge priority-${priority}`
}

export function getPriorityLabel(priority: TicketPriority): string {
  const labels: Record<TicketPriority, string> = {
    LOW: 'Baja',
    NORMAL: 'Normal',
    HIGH: 'Alta',
    CRITICAL: 'Crítica',
  }
  return labels[priority]
}

export function getRoleLabel(role: string): string {
  const labels: Record<string, string> = {
    SOLICITANTE: 'Solicitante',
    DIRECTOR: 'Director',
    LIDER_TECNICO: 'Líder Técnico',
    CCB: 'Comité de Cambios (CCB)',
    CM: 'Gestor de Config. (CM)',
    DEV: 'Desarrollador (DEV)',
    QA: 'Control de Calidad (QA)'
  }
  return labels[role] || role
}

export function getChangeTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    NUEVA_FUNCIONALIDAD: 'Nueva Funcionalidad',
    MEJORA: 'Mejora',
    CORRECCION_BUG: 'Corrección de Bug',
    SOPORTE: 'Soporte'
  }
  return labels[type] || type
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr))
}

export function formatDateShort(dateStr: string): string {
  return new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateStr))
}

export function initials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

export function getActionLabel(action: string): string {
  const labels: Record<string, string> = {
    TICKET_CREATED: 'Ticket creado',
    DIRECTOR_APPROVED: 'Director aprobó',
    DIRECTOR_REJECTED: 'Director rechazó',
    GESTOR_OFICIALIZADO: 'Oficializado por Gestor',
    ANALISIS_EMITIDO: 'Propuesta técnica emitida',
    CCB_APPROVED: 'CCB aprobó',
    CCB_REJECTED: 'CCB rechazó',
    FAST_TRACK_APPROVED: 'Fast Track aprobado',
    TASKS_ASSIGNED: 'Devs asignados',
    MERGE_REQUESTED: 'Merge solicitado',
    QA_REJECTED: 'QA rechazó',
    QA_APPROVED: 'QA aprobó',
    MERGE_APPROVED: 'Merge aprobado',
    MERGE_REJECTED: 'Merge rechazado',
    DEPLOYED: 'Desplegado a producción',
    UAT_REJECTED: 'UAT rechazado',
    UAT_SIGNED: 'UAT firmado',
    TICKET_CLOSED: 'Ticket cerrado',
    PRIORITY_ESCALATED: 'Prioridad escalada',
  }
  return labels[action] || action
}

export function getTimelineDotClass(action: string): string {
  if (action.includes('REJECTED') || action.includes('RECHAZ')) return 'danger'
  if (action.includes('APPROVED') || action.includes('SIGNED') || action.includes('CLOSED') || action.includes('DEPLOYED')) return 'success'
  if (action.includes('ESCALATED') || action.includes('FAST_TRACK')) return 'warning'
  return ''
}

export function getEcmTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    DOCUMENT: 'Documento',
    DIAGRAM: 'Diagrama',
    CODE: 'Código',
    TEST: 'Prueba',
    OTHER: 'Otro',
  }
  return labels[type] || type
}

export function getEcmStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Pendiente',
    IN_PROGRESS: 'En Progreso',
    REVIEW: 'En Revisión',
    APPROVED: 'Aprobado',
  }
  return labels[status] || status
}

export function getEcmStatusBadge(status: string): string {
  const map: Record<string, string> = {
    PENDING: 'badge badge-draft',
    IN_PROGRESS: 'badge badge-blue',
    REVIEW: 'badge badge-warning',
    APPROVED: 'badge badge-success',
  }
  return map[status] || 'badge badge-draft'
}
