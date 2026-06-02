import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { methodologyApi } from '../api/endpoints'
import { formatDateShort, getEcmTypeLabel } from '../utils/formatters'
import type { Methodology, Stage, Phase, EcmType } from '../types'

const ECM_TYPES: EcmType[] = ['DOCUMENT', 'DIAGRAM', 'CODE', 'TEST', 'OTHER']

export default function MethodologiesPage() {
  const qc = useQueryClient()
  const [expandedMeth, setExpandedMeth] = useState<number | null>(null)
  const [expandedStage, setExpandedStage] = useState<number | null>(null)
  const [expandedPhase, setExpandedPhase] = useState<number | null>(null)

  // Create Methodology
  const [showCreateMeth, setShowCreateMeth] = useState(false)
  const [methName, setMethName] = useState('')
  const [methDesc, setMethDesc] = useState('')

  // Add Stage
  const [addingStageFor, setAddingStageFor] = useState<number | null>(null)
  const [stageName, setStageName] = useState('')

  // Add Phase
  const [addingPhaseFor, setAddingPhaseFor] = useState<number | null>(null)
  const [phaseName, setPhaseName] = useState('')

  // Add ECM Def
  const [addingEcmFor, setAddingEcmFor] = useState<number | null>(null)
  const [ecmName, setEcmName] = useState('')
  const [ecmType, setEcmType] = useState<EcmType>('DOCUMENT')
  const [ecmMandatory, setEcmMandatory] = useState(true)

  const [error, setError] = useState('')

  const { data: methodologies = [], isLoading } = useQuery({
    queryKey: ['methodologies'],
    queryFn: methodologyApi.list,
  })

  // Fetch detail when expanded
  const { data: methDetail } = useQuery({
    queryKey: ['methodology', expandedMeth],
    queryFn: () => methodologyApi.get(expandedMeth!),
    enabled: expandedMeth !== null,
  })

  const createMethMut = useMutation({
    mutationFn: () => methodologyApi.create({ name: methName, description: methDesc || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['methodologies'] }); setShowCreateMeth(false); setMethName(''); setMethDesc('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error'),
  })

  const addStageMut = useMutation({
    mutationFn: () => methodologyApi.addStage(addingStageFor!, { name: stageName, order_index: (methDetail?.stages?.length || 0) + 1 }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['methodology', expandedMeth] }); setAddingStageFor(null); setStageName('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error'),
  })

  const addPhaseMut = useMutation({
    mutationFn: () => {
      const stage = methDetail?.stages?.find(s => s.id === addingPhaseFor)
      return methodologyApi.addPhase(addingPhaseFor!, { name: phaseName, order_index: (stage?.phases?.length || 0) + 1 })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['methodology', expandedMeth] }); setAddingPhaseFor(null); setPhaseName('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error'),
  })

  const addEcmMut = useMutation({
    mutationFn: () => methodologyApi.addEcmDef(addingEcmFor!, { name: ecmName, type: ecmType, is_mandatory: ecmMandatory }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['methodology', expandedMeth] }); setAddingEcmFor(null); setEcmName(''); setEcmType('DOCUMENT'); setEcmMandatory(true) },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error'),
  })

  const toggleMeth = (id: number) => {
    setExpandedMeth(expandedMeth === id ? null : id)
    setExpandedStage(null)
    setExpandedPhase(null)
  }

  const renderEcmDefs = (phase: Phase) => (
    <div style={{ paddingLeft: 16 }}>
      {phase.ecm_defs?.map((ecm) => (
        <div key={ecm.id} className="tree-leaf">
          <div className="tree-leaf-icon" style={{ background: ecm.is_mandatory ? 'var(--accent)' : 'var(--text-muted)' }} />
          <span style={{ flex: 1 }}>{ecm.name}</span>
          <span className="badge badge-blue" style={{ fontSize: '0.65rem' }}>{getEcmTypeLabel(ecm.type)}</span>
          {ecm.is_mandatory && <span className="badge badge-danger" style={{ fontSize: '0.6rem' }}>Obligatorio</span>}
        </div>
      ))}
      <button className="btn btn-ghost btn-sm mt-2" onClick={(e) => { e.stopPropagation(); setAddingEcmFor(phase.id); setError('') }}>
        + Agregar Entregable (ECM)
      </button>
    </div>
  )

  const renderPhases = (stage: Stage) => (
    <div className="tree-children">
      {stage.phases?.sort((a, b) => a.order_index - b.order_index).map((phase) => (
        <div key={phase.id} className="tree-node" style={{ marginLeft: 0 }}>
          <div className="tree-header" onClick={() => setExpandedPhase(expandedPhase === phase.id ? null : phase.id)}>
            <span className={`tree-toggle ${expandedPhase === phase.id ? 'open' : ''}`}>▶</span>
            <span className="tree-title" style={{ fontSize: '0.8rem' }}>{phase.name}</span>
            <span className="badge badge-neutral" style={{ fontSize: '0.6rem' }}>{phase.ecm_defs?.length || 0} ECMs</span>
          </div>
          {expandedPhase === phase.id && renderEcmDefs(phase)}
        </div>
      ))}
      <button className="btn btn-ghost btn-sm mt-2" style={{ marginLeft: 8 }} onClick={(e) => { e.stopPropagation(); setAddingPhaseFor(stage.id); setError('') }}>
        + Agregar Fase
      </button>
    </div>
  )

  const renderStages = (meth: Methodology) => {
    if (!methDetail || methDetail.id !== meth.id) return <div className="loading-screen" style={{ padding: '24px' }}><div className="spinner" /></div>
    return (
      <div className="tree-children" style={{ paddingLeft: 16 }}>
        {methDetail.stages?.sort((a, b) => a.order_index - b.order_index).map((stage) => (
          <div key={stage.id} className="tree-node">
            <div className="tree-header" onClick={() => setExpandedStage(expandedStage === stage.id ? null : stage.id)}>
              <span className={`tree-toggle ${expandedStage === stage.id ? 'open' : ''}`}>▶</span>
              <span className="tree-title">{stage.name}</span>
              <span className="badge badge-purple" style={{ fontSize: '0.6rem' }}>{stage.phases?.length || 0} fases</span>
            </div>
            {expandedStage === stage.id && renderPhases(stage)}
          </div>
        ))}
        <button className="btn btn-ghost btn-sm mt-2" onClick={() => { setAddingStageFor(meth.id); setError('') }}>
          + Agregar Etapa
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Metodologías</h1>
          <p className="page-subtitle">Configura las metodologías, etapas, fases y entregables (ECM)</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setError(''); setShowCreateMeth(true) }}>+ Nueva Metodología</button>
      </div>

      {isLoading ? (
        <div className="loading-screen"><div className="spinner spinner-lg" /></div>
      ) : methodologies.length === 0 ? (
        <div className="empty-state">
          <div className="empty-title">Sin metodologías</div>
          <div className="empty-desc">Crea una metodología (Ej: RUP, Scrum) para definir el marco de trabajo de los proyectos.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {methodologies.map((meth) => (
            <div key={meth.id} className="tree-node">
              <div className="tree-header" onClick={() => toggleMeth(meth.id)}>
                <span className={`tree-toggle ${expandedMeth === meth.id ? 'open' : ''}`}>▶</span>
                <div style={{ flex: 1 }}>
                  <span className="tree-title">{meth.name}</span>
                  {meth.description && <div className="text-xs text-muted mt-1">{meth.description}</div>}
                </div>
                <span className={`badge ${meth.is_active ? 'badge-success' : 'badge-draft'}`} style={{ fontSize: '0.65rem' }}>
                  {meth.is_active ? 'Activa' : 'Inactiva'}
                </span>
                <span className="text-xs text-muted">{formatDateShort(meth.created_at)}</span>
              </div>
              {expandedMeth === meth.id && renderStages(meth)}
            </div>
          ))}
        </div>
      )}

      {/* ── Modal: Crear Metodología ── */}
      {showCreateMeth && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCreateMeth(false)}>
          <div className="modal">
            <h2 className="modal-title">Nueva Metodología</h2>
            <p className="modal-subtitle">Define un marco de trabajo para los proyectos</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="meth-name">Nombre *</label>
              <input id="meth-name" className="form-input" value={methName} onChange={(e) => setMethName(e.target.value)} placeholder="Ej: RUP, Scrum, XP" autoFocus />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="meth-desc">Descripción</label>
              <textarea id="meth-desc" className="form-textarea" value={methDesc} onChange={(e) => setMethDesc(e.target.value)} placeholder="Describe la metodología..." />
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateMeth(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!methName.trim() || createMethMut.isPending} onClick={() => createMethMut.mutate()}>{createMethMut.isPending ? 'Creando...' : 'Crear'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Agregar Etapa ── */}
      {addingStageFor && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setAddingStageFor(null)}>
          <div className="modal">
            <h2 className="modal-title">Agregar Etapa</h2>
            <p className="modal-subtitle">Ej: Iniciación, Elaboración, Construcción</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="stage-name">Nombre de la Etapa *</label>
              <input id="stage-name" className="form-input" value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="Ej: Elaboración" autoFocus />
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setAddingStageFor(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!stageName.trim() || addStageMut.isPending} onClick={() => addStageMut.mutate()}>{addStageMut.isPending ? 'Agregando...' : 'Agregar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Agregar Fase ── */}
      {addingPhaseFor && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setAddingPhaseFor(null)}>
          <div className="modal">
            <h2 className="modal-title">Agregar Fase</h2>
            <p className="modal-subtitle">Ej: Concepción, Arquitectura, Desarrollo</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="phase-name">Nombre de la Fase *</label>
              <input id="phase-name" className="form-input" value={phaseName} onChange={(e) => setPhaseName(e.target.value)} placeholder="Ej: Diseño" autoFocus />
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setAddingPhaseFor(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!phaseName.trim() || addPhaseMut.isPending} onClick={() => addPhaseMut.mutate()}>{addPhaseMut.isPending ? 'Agregando...' : 'Agregar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Agregar ECM Def ── */}
      {addingEcmFor && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setAddingEcmFor(null)}>
          <div className="modal">
            <h2 className="modal-title">Agregar Entregable (ECM)</h2>
            <p className="modal-subtitle">Define un entregable esperado para esta fase</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="ecm-name">Nombre del Entregable *</label>
              <input id="ecm-name" className="form-input" value={ecmName} onChange={(e) => setEcmName(e.target.value)} placeholder="Ej: SRS, Diagrama de Clases" autoFocus />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="ecm-type">Tipo *</label>
                <select id="ecm-type" className="form-select" value={ecmType} onChange={(e) => setEcmType(e.target.value as EcmType)}>
                  {ECM_TYPES.map(t => <option key={t} value={t}>{getEcmTypeLabel(t)}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Obligatoriedad</label>
                <label className="checkbox-label" style={{ marginTop: 8 }}>
                  <input type="checkbox" checked={ecmMandatory} onChange={(e) => setEcmMandatory(e.target.checked)} />
                  Es obligatorio
                </label>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setAddingEcmFor(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!ecmName.trim() || addEcmMut.isPending} onClick={() => addEcmMut.mutate()}>{addEcmMut.isPending ? 'Agregando...' : 'Agregar ECM'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
