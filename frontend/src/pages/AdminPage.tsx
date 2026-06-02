import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../api/endpoints'
import { formatDateShort, initials } from '../utils/formatters'

type AdminTab = 'users' | 'teams' | 'clients'

export default function AdminPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<AdminTab>('users')

  // ── User form ──
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [isSysadmin, setIsSysadmin] = useState(false)

  // ── Team form ──
  const [showCreateTeam, setShowCreateTeam] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamDesc, setTeamDesc] = useState('')

  // ── Client form ──
  const [showCreateClient, setShowCreateClient] = useState(false)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')

  const [error, setError] = useState('')

  const { data: users = [], isLoading: loadingUsers } = useQuery({ queryKey: ['users'], queryFn: adminApi.listUsers })
  const { data: teams = [], isLoading: loadingTeams } = useQuery({ queryKey: ['teams'], queryFn: adminApi.listTeams })
  const { data: clients = [], isLoading: loadingClients } = useQuery({ queryKey: ['clients'], queryFn: adminApi.listClients })

  const createUserMut = useMutation({
    mutationFn: () => adminApi.createUser({ email, full_name: fullName, password, is_sysadmin: isSysadmin }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setShowCreateUser(false); setEmail(''); setFullName(''); setPassword(''); setIsSysadmin(false) },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error al crear usuario'),
  })

  const toggleActiveMut = useMutation({ mutationFn: adminApi.toggleActive, onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }) })
  const promoteMut = useMutation({ mutationFn: adminApi.toggleSysadmin, onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }) })

  const createTeamMut = useMutation({
    mutationFn: () => adminApi.createTeam({ name: teamName, description: teamDesc || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teams'] }); setShowCreateTeam(false); setTeamName(''); setTeamDesc('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error al crear equipo'),
  })

  const createClientMut = useMutation({
    mutationFn: () => adminApi.createClient({ name: clientName, contact_email: clientEmail || undefined, phone: clientPhone || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['clients'] }); setShowCreateClient(false); setClientName(''); setClientEmail(''); setClientPhone('') },
    onError: (err: any) => setError(err.response?.data?.detail || 'Error al crear cliente'),
  })

  const deleteClientMut = useMutation({
    mutationFn: adminApi.deleteClient,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
  })

  const renderActionBtn = () => {
    if (tab === 'users') return <button id="create-user-btn" className="btn btn-primary" onClick={() => { setError(''); setShowCreateUser(true) }}>+ Nuevo Usuario</button>
    if (tab === 'teams') return <button id="create-team-btn" className="btn btn-primary" onClick={() => { setError(''); setShowCreateTeam(true) }}>+ Nuevo Equipo</button>
    return <button id="create-client-btn" className="btn btn-primary" onClick={() => { setError(''); setShowCreateClient(true) }}>+ Nuevo Cliente</button>
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administración</h1>
          <p className="page-subtitle">Gestión global de usuarios, equipos y clientes</p>
        </div>
        {renderActionBtn()}
      </div>

      {/* Stats */}
      <div className="grid-3 mb-8">
        <div className="stat-card">
          <div className="stat-label">Usuarios</div>
          <div className="stat-value">{users.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Equipos</div>
          <div className="stat-value">{teams.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Clientes</div>
          <div className="stat-value">{clients.length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        <div className={`tab-item ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')} id="tab-users">Usuarios ({users.length})</div>
        <div className={`tab-item ${tab === 'teams' ? 'active' : ''}`} onClick={() => setTab('teams')} id="tab-teams">Equipos ({teams.length})</div>
        <div className={`tab-item ${tab === 'clients' ? 'active' : ''}`} onClick={() => setTab('clients')} id="tab-clients">Clientes ({clients.length})</div>
      </div>

      {/* ── Tab: Users ── */}
      {tab === 'users' && (
        loadingUsers ? <div className="loading-screen"><div className="spinner spinner-lg" /></div> : (
        <div className="table-wrapper">
          <table id="users-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Email</th>
                <th>Estado</th>
                <th>Rol</th>
                <th>Creado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="user-avatar">{initials(u.full_name)}</div>
                      {u.full_name}
                    </div>
                  </td>
                  <td className="text-secondary text-sm">{u.email}</td>
                  <td><span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>{u.is_active ? 'Activo' : 'Inactivo'}</span></td>
                  <td><span className={`badge ${u.is_sysadmin ? 'badge-purple' : 'badge-neutral'}`}>{u.is_sysadmin ? 'Admin' : 'Usuario'}</span></td>
                  <td className="text-sm text-muted">{formatDateShort(u.created_at)}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggleActiveMut.mutate(u.id)}>{u.is_active ? 'Desactivar' : 'Activar'}</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => promoteMut.mutate(u.id)}>{u.is_sysadmin ? 'Quitar Admin' : 'Dar Admin'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )
      )}

      {/* ── Tab: Teams ── */}
      {tab === 'teams' && (
        loadingTeams ? <div className="loading-screen"><div className="spinner spinner-lg" /></div> :
        teams.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">Sin equipos</div>
            <div className="empty-desc">Crea equipos de desarrollo para asignarlos a proyectos.</div>
          </div>
        ) : (
          <div className="grid-3">
            {teams.map((t) => (
              <div key={t.id} className="card">
                <div className="flex items-center gap-3 mb-3">
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--r-md)', background: 'var(--primary-dim)', border: '1px solid rgba(124,58,237,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>
                    {t.name[0]}
                  </div>
                  <div>
                    <div className="font-bold">{t.name}</div>
                    <div className="text-xs text-muted">ID #{t.id}</div>
                  </div>
                </div>
                {t.description && <p className="text-sm text-secondary mb-3">{t.description}</p>}
                <div className="text-xs text-muted">{formatDateShort(t.created_at)}</div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ── Tab: Clients ── */}
      {tab === 'clients' && (
        loadingClients ? <div className="loading-screen"><div className="spinner spinner-lg" /></div> :
        clients.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">Sin clientes</div>
            <div className="empty-desc">Registra clientes para asociarlos a proyectos.</div>
          </div>
        ) : (
          <div className="table-wrapper">
            <table id="clients-table">
              <thead><tr><th>Nombre</th><th>Email Contacto</th><th>Teléfono</th><th>Creado</th><th>Acciones</th></tr></thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}</td>
                    <td className="text-secondary text-sm">{c.contact_email || '—'}</td>
                    <td className="text-secondary text-sm">{c.phone || '—'}</td>
                    <td className="text-sm text-muted">{formatDateShort(c.created_at)}</td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteClientMut.mutate(c.id)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ── Modal: Crear Usuario ── */}
      {showCreateUser && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCreateUser(false)}>
          <div className="modal">
            <h2 className="modal-title">Nuevo Usuario</h2>
            <p className="modal-subtitle">Registra un nuevo usuario en el sistema</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="u-name">Nombre Completo *</label>
              <input id="u-name" className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej: Juan García López" autoFocus />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="u-email">Email *</label>
              <input id="u-email" type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="juan@empresa.com" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="u-pass">Contraseña *</label>
              <input id="u-pass" type="password" className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" />
            </div>
            <div className="form-group">
              <label className="checkbox-label"><input type="checkbox" checked={isSysadmin} onChange={(e) => setIsSysadmin(e.target.checked)} />Otorgar permisos de Administrador</label>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateUser(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!email || !fullName || !password || createUserMut.isPending} onClick={() => createUserMut.mutate()}>{createUserMut.isPending ? 'Creando...' : 'Crear Usuario'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Crear Equipo ── */}
      {showCreateTeam && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCreateTeam(false)}>
          <div className="modal">
            <h2 className="modal-title">Nuevo Equipo de Desarrollo</h2>
            <p className="modal-subtitle">Los equipos se asignan a proyectos</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="t-name">Nombre del Equipo *</label>
              <input id="t-name" className="form-input" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Ej: Backend Team" autoFocus />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="t-desc">Descripción</label>
              <textarea id="t-desc" className="form-textarea" value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} placeholder="Responsabilidades del equipo..." />
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateTeam(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!teamName.trim() || createTeamMut.isPending} onClick={() => createTeamMut.mutate()}>{createTeamMut.isPending ? 'Creando...' : 'Crear Equipo'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Crear Cliente ── */}
      {showCreateClient && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCreateClient(false)}>
          <div className="modal">
            <h2 className="modal-title">Nuevo Cliente</h2>
            <p className="modal-subtitle">Registra un cliente o empresa solicitante</p>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="c-name">Nombre del Cliente *</label>
              <input id="c-name" className="form-input" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ej: Acme Corp" autoFocus />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="c-email">Email de Contacto</label>
                <input id="c-email" type="email" className="form-input" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="contacto@acme.com" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="c-phone">Teléfono</label>
                <input id="c-phone" className="form-input" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="+51 999 999 999" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreateClient(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!clientName.trim() || createClientMut.isPending} onClick={() => createClientMut.mutate()}>{createClientMut.isPending ? 'Creando...' : 'Crear Cliente'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
