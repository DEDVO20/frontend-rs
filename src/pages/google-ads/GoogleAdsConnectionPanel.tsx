import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, ChevronRight, Info, KeyRound, XCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'
import { useEmailList } from '@/lib/useEmailList'
import { Button } from '@/components/ui/Button'
import { EmailListInput } from '@/components/ui/EmailListInput'
import { fmtCustomerId, fmtDateTime, type GoogleAdsAccount, type GoogleAdsConnection, type Thresholds } from './googleAdsTypes'
import { DateInput } from '@/components/ui/date-input'

const DEFAULTS: Thresholds = {
  ctr_min: 2, cpa_target: null, cpa_max: 45000, daily_budget: null, overspend_pct: 20, conversions_min: 1,
  calls_min: 0, whatsapp_min: 0, drop_pct: 30, adgroup_wasted_clicks: 10, adgroup_ctr_min: 1,
}

const THRESHOLD_FIELDS: { key: keyof Thresholds; label: string; hint?: string; optional?: boolean }[] = [
  { key: 'cpa_max',               label: 'CPA máximo (COP)', hint: 'Por encima del 150 % es crítico' },
  { key: 'cpa_target',            label: 'CPA objetivo (COP)', optional: true },
  { key: 'ctr_min',               label: 'CTR mínimo (%)' },
  { key: 'daily_budget',          label: 'Presupuesto diario (COP)', hint: 'Vacío = suma de los presupuestos de campaña', optional: true },
  { key: 'overspend_pct',         label: 'Sobregasto tolerado (%)' },
  { key: 'conversions_min',       label: 'Conversiones mínimas / campaña (7 d)' },
  { key: 'calls_min',             label: 'Llamadas mínimas (7 d)', hint: '0 = no alertar' },
  { key: 'whatsapp_min',          label: 'WhatsApp mínimos (7 d)', hint: '0 = no alertar' },
  { key: 'drop_pct',              label: 'Caída semanal que alerta (%)' },
  { key: 'adgroup_wasted_clicks', label: 'Clics sin conversión en un grupo' },
  { key: 'adgroup_ctr_min',       label: 'CTR mínimo de grupo (%)' },
]

const inputCls = 'w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-slate-50 disabled:text-slate-500'
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1'
const hintCls = 'text-[11px] text-slate-400 mt-1'

/**
 * Configuración de Google Ads de una empresa: cuenta, credenciales, umbrales,
 * contexto del negocio para la IA y destinatarios del informe.
 */
export function GoogleAdsConnectionPanel({ companyId, conn, canEdit }: { companyId: string; conn: GoogleAdsConnection | null; canEdit: boolean }) {
  const qc = useQueryClient()
  const [customerId, setCustomerId] = useState('')
  const [loginId, setLoginId] = useState('')
  const [token, setToken] = useState('')
  const [active, setActive] = useState(true)
  const [learningUntil, setLearningUntil] = useState('')
  const [notifyMode, setNotifyMode] = useState<GoogleAdsConnection['notify_mode']>('issues')
  const [whatsapp, setWhatsapp] = useState('')
  const [context, setContext] = useState('')
  const [th, setTh] = useState<Record<keyof Thresholds, string>>(() => toStrings(DEFAULTS))
  const emails = useEmailList([], 20)

  useEffect(() => {
    setCustomerId(conn?.customer_id ?? '')
    setLoginId(conn?.login_customer_id ?? '')
    setToken('')
    setActive(conn?.active ?? true)
    setLearningUntil(conn?.learning_until ?? '')
    setNotifyMode(conn?.notify_mode ?? 'issues')
    setWhatsapp((conn?.notify_whatsapp ?? []).join(', '))
    setContext(conn?.business_context ?? '')
    setTh(toStrings(conn?.thresholds ?? DEFAULTS))
    emails.reset(conn?.notify_emails ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn])

  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.googleAds })

  const saveMut = useMutation({
    mutationFn: async () => {
      const list = emails.commit()
      if (!list) throw new Error('Revisa los correos de notificación')
      const thresholds: Partial<Thresholds> = {}
      for (const f of THRESHOLD_FIELDS) {
        const raw = th[f.key].trim()
        if (raw === '' && f.optional) (thresholds as any)[f.key] = null
        else if (raw !== '') (thresholds as any)[f.key] = Number(raw)
      }
      return (await api.put(`/api/google-ads/connections/company/${companyId}`, {
        customer_id:       customerId,
        login_customer_id: loginId || null,
        ...(token.trim() ? { refresh_token: token.trim() } : {}),
        active,
        thresholds,
        business_context:  context,
        learning_until:    learningUntil || null,
        notify_mode:       notifyMode,
        notify_emails:     list,
        notify_whatsapp:   whatsapp.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean),
      })).data as GoogleAdsConnection
    },
    onSuccess: () => {
      toast.success('Configuración de Google Ads guardada')
      setToken('')
      invalidate()
    },
    onError: (err: any) => toast.error(err.response?.data?.error ?? err.message ?? 'No se pudo guardar la configuración'),
  })

  const testMut = useMutation({
    mutationFn: async () => (await api.post(`/api/google-ads/connections/${conn!.id}/test`)).data as GoogleAdsConnection,
    onSuccess: (res) => {
      if (res.last_test_ok) toast.success(res.last_test_message ?? 'Conexión correcta')
      else toast.error(`Google Ads rechazó la conexión: ${res.last_test_message ?? ''}`)
      invalidate()
    },
    onError: (err: any) => toast.error(err.response?.data?.error ?? 'No se pudo probar la conexión'),
  })

  const connectMut = useMutation({
    mutationFn: async () => (await api.post('/api/google-ads/oauth/start', { companyId })).data as { url: string },
    onSuccess: ({ url }) => { window.location.href = url },
    onError: (err: any) => toast.error(err.response?.data?.error ?? 'No se pudo iniciar la conexión con Google'),
  })

  const accountsQuery = useQuery<GoogleAdsAccount[]>({
    queryKey: queryKeys.googleAdsAccounts(companyId),
    queryFn:  async () => (await api.get(`/api/google-ads/connections/company/${companyId}/accounts`)).data,
    enabled:  Boolean(conn?.has_own_token),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const accounts = accountsQuery.data ?? []
  // Si el usuario de Google tiene una sola cuenta con campañas, se preselecciona
  const onlyAccount = accounts.filter(acc => !acc.manager).length === 1 ? accounts.find(acc => !acc.manager) : undefined
  useEffect(() => {
    if (onlyAccount && !conn?.customer_id) {
      setCustomerId(onlyAccount.customer_id)
      setLoginId(onlyAccount.login_customer_id ?? '')
    }
  }, [onlyAccount, conn?.customer_id])
  // Sin token propio (acceso por defecto o conexión antigua) los datos se ingresan a mano
  const showManual = Boolean(conn && !conn.has_own_token)

  const isNew = !conn?.customer_id
  const accountChoices = accounts.filter(a => !a.manager)
  const testTone = conn?.last_test_ok === true ? 'ok' : conn?.last_test_ok === false ? 'fail' : 'none'

  return (
    <div className="space-y-5 pb-2">
      {(conn && !conn.platform_ready) && (
        <Notice tone="red" icon={XCircle}>Falta configurar la app de Google (client ID, secret y developer token). Ábrela con el botón “App de Google” de arriba.</Notice>
      )}
      {conn && !conn.diagnosis_enabled && (
        <Notice tone="amber" icon={AlertTriangle}>El diagnóstico IA está desactivado: falta la clave ANTHROPIC_API_KEY en el servidor. Los informes se generan igual, sin el texto de la IA.</Notice>
      )}

      {/* 1 · Cuenta */}
      <Step n={1} title="Cuenta de Google Ads" desc="Autoriza el acceso con un usuario de Google que vea la cuenta de la empresa y elige qué cuenta monitorear.">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-3 text-sm min-w-0">
            <span className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', conn?.has_own_token ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-slate-200 text-slate-400')}>
              {conn?.has_own_token ? <CheckCircle2 className="w-5 h-5" /> : <KeyRound className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              {conn?.has_own_token ? (
                <>
                  <p className="font-semibold text-slate-800 truncate">{conn.oauth_email ?? 'Cuenta de Google autorizada'}</p>
                  <p className="text-xs text-slate-500">Autorizada{conn.connected_at ? ` el ${fmtDateTime(conn.connected_at)}` : ''}</p>
                </>
              ) : conn?.uses_platform_token ? (
                <>
                  <p className="font-semibold text-slate-800">Acceso por defecto de la plataforma</p>
                  <p className="text-xs text-slate-500">Puedes reemplazarlo conectando la cuenta de la empresa.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-slate-800">Sin autorizar</p>
                  <p className="text-xs text-slate-500">Se abrirá Google para iniciar sesión y aceptar el acceso de solo lectura.</p>
                </>
              )}
            </div>
          </div>
          {canEdit && (
            <Button className="w-full sm:w-auto" variant={conn?.has_own_token ? 'secondary' : 'primary'} onClick={() => connectMut.mutate()} loading={connectMut.isPending}>
              <GoogleMark /> {conn?.has_own_token ? 'Reconectar' : 'Conectar con Google'}
            </Button>
          )}
        </div>

        {conn?.has_own_token && (
          <div className="mt-4">
            <label className={labelCls} htmlFor="ga-account">Cuenta a monitorear *</label>
            {accountsQuery.isLoading ? (
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ) : accountsQuery.isError ? (
              <Notice tone="red" icon={XCircle}>
                {(accountsQuery.error as any)?.response?.data?.error ?? 'No se pudieron leer las cuentas.'}{' '}
                <button type="button" className="font-semibold underline" onClick={() => accountsQuery.refetch()}>Reintentar</button>
              </Notice>
            ) : (
              <select
                id="ga-account"
                value={customerId ? `${customerId.replace(/\D/g, '')}|${loginId.replace(/\D/g, '')}` : ''}
                onChange={e => {
                  const acc = accounts.find(a => `${a.customer_id}|${a.login_customer_id ?? ''}` === e.target.value)
                  setCustomerId(acc?.customer_id ?? '')
                  setLoginId(acc?.login_customer_id ?? '')
                }}
                disabled={!canEdit}
                className={inputCls}
              >
                <option value="">Elige una cuenta…</option>
                {accountChoices.map(a => (
                  <option key={`${a.customer_id}|${a.login_customer_id ?? ''}`} value={`${a.customer_id}|${a.login_customer_id ?? ''}`}>
                    {a.name} · {fmtCustomerId(a.customer_id)}{a.login_customer_id ? ` (vía MCC ${fmtCustomerId(a.login_customer_id)})` : ''}{a.currency ? ` · ${a.currency}` : ''}
                  </option>
                ))}
                {customerId && !accounts.some(a => a.customer_id === customerId.replace(/\D/g, '')) && (
                  <option value={`${customerId.replace(/\D/g, '')}|${loginId.replace(/\D/g, '')}`}>{fmtCustomerId(customerId)} (guardada)</option>
                )}
              </select>
            )}
            {!accountsQuery.isLoading && !accountsQuery.isError && accountChoices.length === 0 && (
              <p className="text-xs text-amber-700 mt-1.5">Este usuario de Google no tiene cuentas con campañas. Reconecta con otro usuario o ingresa el ID en “Avanzado”.</p>
            )}
          </div>
        )}

        {conn?.customer_id && (
          <div className={cn('mt-4 flex items-start gap-2 px-3.5 py-2.5 rounded-lg text-sm',
            testTone === 'ok' ? 'bg-emerald-50 text-emerald-800' : testTone === 'fail' ? 'bg-red-50 text-red-800' : 'bg-slate-50 text-slate-600')}>
            {testTone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : testTone === 'fail' ? <XCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <Info className="w-4 h-4 mt-0.5 shrink-0" />}
            <span className="min-w-0 break-words">
              {testTone === 'none'
                ? 'Conexión guardada, aún sin probar. Usa “Probar conexión” abajo.'
                : <><b>{testTone === 'ok' ? 'Prueba correcta' : 'Prueba fallida'}</b> · {fmtDateTime(conn.last_test_at)} · {conn.last_test_message ?? ''}</>}
            </span>
          </div>
        )}

        <details className="mt-4 group" open={showManual}>
          <summary className="flex items-center gap-1 text-xs font-semibold text-slate-500 cursor-pointer select-none hover:text-slate-700 list-none">
            <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" /> Avanzado: ingresar los datos manualmente
          </summary>
          <div className="grid gap-4 sm:grid-cols-2 mt-3 pl-3 sm:pl-4 border-l-2 border-slate-100">
            <div>
              <label className={labelCls} htmlFor="ga-customer">ID de la cuenta cliente</label>
              <input id="ga-customer" value={customerId} onChange={e => setCustomerId(e.target.value)} disabled={!canEdit} placeholder="700-206-6347" className={inputCls} />
              <p className={hintCls}>La cuenta donde están las campañas (no el MCC).</p>
            </div>
            <div>
              <label className={labelCls} htmlFor="ga-login">ID del MCC (login customer id)</label>
              <input id="ga-login" value={loginId} onChange={e => setLoginId(e.target.value)} disabled={!canEdit} placeholder="Vacío = acceso directo a la cuenta" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="ga-token">Refresh token</label>
              <input
                id="ga-token"
                type="password"
                autoComplete="new-password"
                value={token}
                onChange={e => setToken(e.target.value)}
                disabled={!canEdit}
                placeholder={conn?.has_own_token ? '•••••••• guardado (escribe para reemplazarlo)' : '1//0…'}
                className={inputCls}
              />
              <p className={hintCls}>No hace falta si usaste “Conectar con Google”. Se guarda cifrado y no se vuelve a mostrar.</p>
            </div>
          </div>
        </details>
      </Step>

      {/* 2 · Contexto */}
      <Step n={2} title="Contexto del negocio para la IA" desc="Producto, estrategia de puja, keywords importantes, landing y cambios recientes. La IA lo usa para interpretar las cifras.">
        <textarea
          value={context}
          onChange={e => setContext(e.target.value)}
          disabled={!canEdit}
          rows={5}
          maxLength={8000}
          placeholder="Ej.: Asesoras de seguros, campaña principal Search_Seguros_Allianz. Maximizar conversiones desde el 29/05. Conversiones: formulario y llamadas. Landing: www…"
          className={cn(inputCls, 'resize-y leading-relaxed')}
        />
        <p className={cn(hintCls, 'text-right')}>{context.length.toLocaleString('es-CO')} / 8.000</p>
        <div className="grid gap-4 sm:grid-cols-2 mt-2">
          <div>
            <label className={labelCls} htmlFor="ga-learning">Aprendizaje de Smart Bidding hasta</label>
            <DateInput id="ga-learning" value={learningUntil} onChange={e => setLearningUntil(e.target.value)} disabled={!canEdit} className={inputCls} />
            <p className={hintCls}>Mientras dure, el CPA alto y pocas conversiones no generan alertas.</p>
          </div>
        </div>
      </Step>

      {/* 3 · Umbrales */}
      <Step n={3} title="Umbrales de alerta" desc="Cuándo una campaña pasa a “Atención” o “Crítico”. Los valores por defecto sirven para empezar.">
        {THRESHOLD_GROUPS.map(g => (
          <div key={g.title} className="mb-5 last:mb-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">{g.title}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.keys.map(key => {
                const f = THRESHOLD_FIELDS.find(x => x.key === key)!
                return (
                  <div key={f.key}>
                    <label className={labelCls} htmlFor={`ga-th-${f.key}`}>{f.label}</label>
                    <input
                      id={`ga-th-${f.key}`}
                      type="number"
                      min={0}
                      step="any"
                      value={th[f.key]}
                      onChange={e => setTh(prev => ({ ...prev, [f.key]: e.target.value }))}
                      disabled={!canEdit}
                      placeholder={f.optional ? 'Opcional' : undefined}
                      className={cn(inputCls, 'tabular-nums')}
                    />
                    {f.hint && <p className={hintCls}>{f.hint}</p>}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </Step>

      {/* 4 · Notificaciones */}
      <Step n={4} title="Notificaciones" desc="A quién y cuándo se envía el informe diario.">
        <div className="grid gap-2 sm:grid-cols-3 mb-4">
          {NOTIFY_OPTIONS.map(o => (
            <button
              key={o.value}
              type="button"
              disabled={!canEdit}
              onClick={() => setNotifyMode(o.value)}
              className={cn('text-left px-3.5 py-3 rounded-lg border text-sm transition-colors disabled:cursor-default',
                notifyMode === o.value ? 'border-primary-500 bg-primary-50/60 ring-1 ring-primary-500' : 'border-slate-200 hover:border-slate-300')}
            >
              <p className="font-semibold text-slate-800">{o.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">{o.desc}</p>
            </button>
          ))}
        </div>
        <div className={cn('grid gap-4 sm:grid-cols-2', notifyMode === 'never' && 'opacity-50')}>
          <div>
            <label className={labelCls} htmlFor="ga-wa">WhatsApp (separados por coma)</label>
            <input id="ga-wa" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} disabled={!canEdit} placeholder="+573001234567" className={inputCls} />
            <p className={hintCls}>Fuera de la ventana de 24 h WhatsApp solo entrega plantillas aprobadas; el correo siempre llega.</p>
          </div>
          <div>
            <label className={labelCls} htmlFor="ga-emails">Correos</label>
            <EmailListInput id="ga-emails" state={emails} disabled={!canEdit} />
            <p className={hintCls}>Pulsa Enter después de cada correo.</p>
          </div>
        </div>
      </Step>

      {/* Barra de acciones */}
      <div className="sticky bottom-0 z-10 px-3 sm:px-4 py-3 rounded-xl border border-slate-200 bg-white/95 backdrop-blur shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.15)] flex flex-wrap items-center gap-3">
        <label className="w-full sm:w-auto flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none sm:mr-auto">
          <button
            type="button"
            role="switch"
            aria-checked={active}
            disabled={!canEdit}
            onClick={() => setActive(v => !v)}
            className={cn('relative w-9 h-5 rounded-full transition-colors disabled:opacity-60', active ? 'bg-primary-600' : 'bg-slate-300')}
          >
            <span className={cn('absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform', active && 'translate-x-4')} />
          </button>
          <span><b>{active ? 'Activa' : 'Inactiva'}</b> <span className="text-slate-500 hidden sm:inline">· análisis automático diario a las 7:30 a. m.</span></span>
        </label>
        {canEdit && (
          <>
            {conn?.customer_id && <Button className="flex-1 sm:flex-none" variant="secondary" onClick={() => testMut.mutate()} loading={testMut.isPending}>Probar conexión</Button>}
            <Button className="flex-1 sm:flex-none" onClick={() => saveMut.mutate()} loading={saveMut.isPending} disabled={!customerId.trim()}>
              {isNew ? 'Guardar y activar' : 'Guardar cambios'}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

const THRESHOLD_GROUPS: { title: string; keys: (keyof Thresholds)[] }[] = [
  { title: 'Costo y presupuesto', keys: ['cpa_max', 'cpa_target', 'daily_budget', 'overspend_pct'] },
  { title: 'Rendimiento', keys: ['ctr_min', 'conversions_min', 'drop_pct'] },
  { title: 'Tipos de conversión', keys: ['calls_min', 'whatsapp_min'] },
  { title: 'Grupos de anuncios', keys: ['adgroup_wasted_clicks', 'adgroup_ctr_min'] },
]

const NOTIFY_OPTIONS: { value: GoogleAdsConnection['notify_mode']; label: string; desc: string }[] = [
  { value: 'issues', label: 'Solo con alertas', desc: 'Si hay algo en atención o crítico' },
  { value: 'always', label: 'Todos los días', desc: 'El informe completo cada mañana' },
  { value: 'never',  label: 'Nunca', desc: 'Solo se consulta en la app' },
]

function Step({ n, title, desc, children }: { n: number; title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-start gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-slate-100">
        <span className="w-6 h-6 rounded-full bg-primary-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{n}</span>
        <div>
          <h3 className="font-semibold text-slate-800">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function Notice({ tone, icon: Icon, children }: { tone: 'red' | 'amber'; icon: typeof Info; children: React.ReactNode }) {
  return (
    <div className={cn('flex items-start gap-2 px-4 py-3 rounded-xl border text-sm',
      tone === 'red' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800')}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Logo "G" de Google (colores oficiales) para el botón de conexión */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-4 h-4 bg-white rounded-full p-px" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  )
}

function toStrings(
t: Thresholds): Record<keyof Thresholds, string> {
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])) as Record<keyof Thresholds, string>
}
