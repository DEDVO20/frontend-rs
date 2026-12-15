import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, KeyRound, Megaphone, XCircle } from 'lucide-react'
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

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50">
        <Megaphone className="w-5 h-5 text-primary-600 shrink-0 mt-0.5" />
        <div className="text-sm text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">Cuenta de Google Ads de esta empresa</p>
          <p>
            Cada día se traen las métricas de los últimos 28 días, se comparan la última semana y la anterior con estos umbrales,
            la IA escribe un diagnóstico y se envía el informe según la regla de notificación.
          </p>
          {conn && !conn.platform_ready && (
            <p className="text-red-700">Falta configurar la app de Google (client ID, secret y developer token): usa el botón “App de Google” arriba.</p>
          )}
          {conn && !conn.diagnosis_enabled && (
            <p className="text-amber-700">El diagnóstico IA está desactivado (falta ANTHROPIC_API_KEY en el servidor).</p>
          )}
        </div>
      </div>

      {conn && (
        <div className={cn(
          'flex items-center gap-2 px-4 py-3 rounded-xl border text-sm',
          conn.last_test_ok === true ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : conn.last_test_ok === false ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-white text-slate-600',
        )}>
          {conn.last_test_ok === true ? <CheckCircle2 className="w-4 h-4" /> : conn.last_test_ok === false ? <XCircle className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
          <span className="flex-1">
            {conn.last_test_ok === null
              ? 'Conexión guardada, aún sin probar.'
              : `${conn.last_test_ok ? 'Última prueba correcta' : 'Última prueba fallida'} · ${fmtDateTime(conn.last_test_at)} · ${conn.last_test_message ?? ''}`}
          </span>
          {!conn.active && <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">Inactiva</span>}
        </div>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200">
          <div className="text-sm">
            <p className="font-semibold text-slate-800">Cuenta de Google</p>
            {conn?.has_own_token ? (
              <p className="text-slate-600">
                Autorizada{conn.oauth_email ? <> por <b>{conn.oauth_email}</b></> : ''}{conn.connected_at ? ` · ${fmtDateTime(conn.connected_at)}` : ''}
              </p>
            ) : conn?.uses_platform_token ? (
              <p className="text-slate-600">Usa el acceso por defecto de la plataforma.</p>
            ) : (
              <p className="text-slate-500">Inicia sesión con un usuario de Google que tenga acceso a la cuenta de Google Ads de la empresa.</p>
            )}
          </div>
          {canEdit && (
            <Button variant={conn?.has_own_token ? 'secondary' : 'primary'} onClick={() => connectMut.mutate()} loading={connectMut.isPending}>
              {conn?.has_own_token ? 'Reconectar con Google' : 'Conectar con Google'}
            </Button>
          )}
        </div>

        {conn?.has_own_token && (
          <div>
            <label className={labelCls} htmlFor="ga-account">Cuenta de Google Ads a monitorear *</label>
            {accountsQuery.isLoading ? (
              <p className="text-sm text-slate-500">Buscando las cuentas de este usuario…</p>
            ) : accountsQuery.isError ? (
              <p className="text-sm text-red-700">
                {(accountsQuery.error as any)?.response?.data?.error ?? 'No se pudieron leer las cuentas.'}{' '}
                <button type="button" className="underline" onClick={() => accountsQuery.refetch()}>Reintentar</button>
              </p>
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
                {accounts.filter(a => !a.manager).map(a => (
                  <option key={`${a.customer_id}|${a.login_customer_id ?? ''}`} value={`${a.customer_id}|${a.login_customer_id ?? ''}`}>
                    {a.name} · {fmtCustomerId(a.customer_id)}{a.login_customer_id ? ` (vía MCC ${fmtCustomerId(a.login_customer_id)})` : ''}{a.currency ? ` · ${a.currency}` : ''}
                  </option>
                ))}
                {customerId && !accounts.some(a => a.customer_id === customerId.replace(/\D/g, '')) && (
                  <option value={`${customerId.replace(/\D/g, '')}|${loginId.replace(/\D/g, '')}`}>{fmtCustomerId(customerId)} (guardada)</option>
                )}
              </select>
            )}
            {!accountsQuery.isLoading && !accountsQuery.isError && accounts.filter(a => !a.manager).length === 0 && (
              <p className="text-[11px] text-amber-700 mt-1">Este usuario de Google no tiene cuentas con campañas. Reconecta con otro usuario o ingresa el ID manualmente.</p>
            )}
          </div>
        )}

        <details className="group" open={showManual}>
          <summary className="text-xs font-semibold text-slate-500 cursor-pointer select-none">Avanzado: ingresar los datos manualmente</summary>
          <div className="grid gap-4 sm:grid-cols-2 mt-3">
            <div>
              <label className={labelCls} htmlFor="ga-customer">ID de la cuenta cliente</label>
              <input id="ga-customer" value={customerId} onChange={e => setCustomerId(e.target.value)} disabled={!canEdit} placeholder="700-206-6347" className={inputCls} />
              <p className="text-[11px] text-slate-400 mt-1">La cuenta donde están las campañas (no el MCC).</p>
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
              <p className="text-[11px] text-slate-400 mt-1">No hace falta si usaste “Conectar con Google”. Se guarda cifrado y no se vuelve a mostrar.</p>
            </div>
          </div>
        </details>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-800 mb-1">Contexto del negocio para la IA</h3>
        <p className="text-xs text-slate-500 mb-2">Producto, estrategia de puja, keywords importantes, landing y cambios recientes. La IA lo usa para interpretar las cifras.</p>
        <textarea
          value={context}
          onChange={e => setContext(e.target.value)}
          disabled={!canEdit}
          rows={6}
          maxLength={8000}
          placeholder="Ej.: Asesoras de seguros, campaña principal Search_Seguros_Allianz. Maximizar conversiones desde el 29/05. Conversiones: formulario y llamadas. Landing: www…"
          className={inputCls}
        />
        <div className="grid gap-4 sm:grid-cols-2 mt-3">
          <div>
            <label className={labelCls} htmlFor="ga-learning">Aprendizaje de Smart Bidding hasta</label>
            <DateInput id="ga-learning" value={learningUntil} onChange={e => setLearningUntil(e.target.value)} disabled={!canEdit} className={inputCls} />
            <p className="text-[11px] text-slate-400 mt-1">Mientras dure, el CPA alto y pocas conversiones no generan alertas.</p>
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-800 mb-2">Umbrales</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {THRESHOLD_FIELDS.map(f => (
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
                className={inputCls}
              />
              {f.hint && <p className="text-[11px] text-slate-400 mt-1">{f.hint}</p>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-800 mb-2">Notificaciones</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="ga-mode">Cuándo enviar el informe diario</label>
            <select id="ga-mode" value={notifyMode} onChange={e => setNotifyMode(e.target.value as any)} disabled={!canEdit} className={inputCls}>
              <option value="issues">Solo si hay algo en atención o crítico</option>
              <option value="always">Todos los días</option>
              <option value="never">Nunca (solo en la app)</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ga-wa">WhatsApp (separados por coma)</label>
            <input id="ga-wa" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} disabled={!canEdit} placeholder="+573001234567" className={inputCls} />
            <p className="text-[11px] text-slate-400 mt-1">Fuera de la ventana de 24 h WhatsApp solo entrega plantillas aprobadas; el correo siempre llega.</p>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="ga-emails">Correos</label>
            <EmailListInput id="ga-emails" state={emails} disabled={!canEdit} />
          </div>
        </div>
      </section>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} disabled={!canEdit} className="rounded" />
        Conexión activa (se analiza automáticamente cada día a las 7:30 a. m.)
      </label>

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => saveMut.mutate()} loading={saveMut.isPending} disabled={!customerId.trim()}>
            {isNew ? 'Guardar y activar' : 'Guardar cambios'}
          </Button>
          {conn?.customer_id && <Button variant="secondary" onClick={() => testMut.mutate()} loading={testMut.isPending}>Probar conexión</Button>}
        </div>
      )}
    </div>
  )
}

function toStrings(t: Thresholds): Record<keyof Thresholds, string> {
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])) as Record<keyof Thresholds, string>
}
