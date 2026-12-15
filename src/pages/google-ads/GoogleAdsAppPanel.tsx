import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Copy, KeyRound, XCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'
import { Button } from '@/components/ui/Button'
import { fmtDateTime, type GoogleAdsAppSettings } from './googleAdsTypes'

const inputCls = 'w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-slate-50 disabled:text-slate-500'
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1'

const SOURCE_LABEL: Record<GoogleAdsAppSettings['source'], string> = {
  db:    'Guardada en la plataforma',
  env:   'Tomada de las variables del servidor (respaldo)',
  mixed: 'Parte en la plataforma y parte en las variables del servidor',
  none:  'Sin configurar',
}

/**
 * App de Google de la plataforma: client ID, client secret y developer token.
 * Se configura una sola vez y la usan todas las empresas; los secretos se guardan
 * cifrados y nunca se devuelven al navegador.
 */
export function GoogleAdsAppPanel({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient()
  const { data: app, isLoading } = useQuery<GoogleAdsAppSettings>({
    queryKey: queryKeys.googleAdsApp,
    queryFn:  async () => (await api.get('/api/google-ads/app')).data,
  })
  const [clientId, setClientId] = useState<string | null>(null)
  const [secret, setSecret] = useState('')
  const [devToken, setDevToken] = useState('')
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  const clientIdValue = clientId ?? app?.client_id ?? ''

  const saveMut = useMutation({
    mutationFn: async () => (await api.put('/api/google-ads/app', {
      client_id: clientIdValue.trim(),
      ...(secret.trim() ? { client_secret: secret.trim() } : {}),
      ...(devToken.trim() ? { developer_token: devToken.trim() } : {}),
    })).data as GoogleAdsAppSettings,
    onSuccess: async () => {
      setSecret('')
      setDevToken('')
      setClientId(null)
      await qc.invalidateQueries({ queryKey: queryKeys.googleAds })
      toast.success('App de Google guardada')
      testMut.mutate()
    },
    onError: (err: any) => toast.error(err.response?.data?.error ?? 'No se pudo guardar la app de Google'),
  })

  const testMut = useMutation({
    mutationFn: async () => (await api.post('/api/google-ads/app/test')).data as { ok: boolean; message: string },
    onSuccess: (res) => setTestResult(res),
    onError: (err: any) => setTestResult({ ok: false, message: err.response?.data?.error ?? 'No se pudo probar la app' }),
  })

  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success('Copiado'))

  if (isLoading || !app) return <p className="text-sm text-slate-500">Cargando…</p>

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600">
        <KeyRound className="w-5 h-5 text-primary-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-800">App de Google de la plataforma</p>
          <p>
            Es la identidad del tablero ante Google: se configura una sola vez y la usan todas las empresas.
            No da acceso a ninguna cuenta; cada empresa autoriza la suya con “Conectar con Google”.
          </p>
          <p className="text-xs">Estado: <b>{SOURCE_LABEL[app.source]}</b>{app.updated_at ? ` · actualizada ${fmtDateTime(app.updated_at)}` : ''}</p>
        </div>
      </div>

      <div>
        <label className={labelCls}>URI de redireccionamiento autorizado</label>
        <div className="flex gap-2">
          <input readOnly value={app.redirect_uri} className={cn(inputCls, 'font-mono text-xs bg-slate-50 min-w-0')} />
          <Button variant="secondary" onClick={() => copy(app.redirect_uri)}><Copy className="w-4 h-4" /></Button>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          Pégala en Google Cloud → Credenciales → tu cliente OAuth (tipo “Aplicación web”) → “URIs de redireccionamiento autorizados”.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="ga-app-client">Client ID</label>
          <input id="ga-app-client" value={clientIdValue} onChange={e => setClientId(e.target.value)} disabled={!canEdit} placeholder="1234-abc.apps.googleusercontent.com" className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="ga-app-secret">Client secret</label>
          <input
            id="ga-app-secret" type="password" autoComplete="new-password" value={secret} onChange={e => setSecret(e.target.value)} disabled={!canEdit}
            placeholder={app.has_client_secret ? '•••••••• guardado (escribe para reemplazarlo)' : 'GOCSPX-…'} className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="ga-app-dev">Developer token</label>
          <input
            id="ga-app-dev" type="password" autoComplete="new-password" value={devToken} onChange={e => setDevToken(e.target.value)} disabled={!canEdit}
            placeholder={app.has_developer_token ? '•••••••• guardado (escribe para reemplazarlo)' : 'Del MCC: Herramientas → Centro de API'} className={inputCls}
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-400 -mt-2">Los secretos se guardan cifrados y no se vuelven a mostrar. El client ID y el secret deben ser del mismo cliente OAuth.</p>

      {testResult && (
        <div className={cn('flex items-center gap-2 px-4 py-3 rounded-xl border text-sm',
          testResult.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800')}>
          {testResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          {testResult.message}
        </div>
      )}

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => saveMut.mutate()} loading={saveMut.isPending}>Guardar</Button>
          <Button variant="secondary" onClick={() => testMut.mutate()} loading={testMut.isPending} disabled={!app.ready}>Probar</Button>
        </div>
      )}
    </div>
  )
}
