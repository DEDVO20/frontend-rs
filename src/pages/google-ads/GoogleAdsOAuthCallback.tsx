import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, XCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { Card, CardBody } from '@/components/ui/Card'

/**
 * Regreso de Google después de "Conectar con Google": envía el código al backend,
 * que guarda el acceso cifrado, y vuelve a la configuración de la empresa.
 */
export function GoogleAdsOAuthCallback() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  // Error devuelto por Google en la URL (p. ej. el usuario canceló): se muestra sin llamar al backend
  const [error, setError] = useState<string | null>(() => {
    const googleError = params.get('error')
    if (!googleError && params.get('code') && params.get('state')) return null
    return googleError === 'access_denied'
      ? 'Cancelaste la autorización en Google. Vuelve a intentarlo cuando quieras.'
      : `Google no completó la autorización${googleError ? ` (${googleError})` : ''}.`
  })
  const sent = useRef(false)

  useEffect(() => {
    const code = params.get('code')
    const state = params.get('state')
    if (sent.current || error || !code || !state) return
    sent.current = true

    api.post('/api/google-ads/oauth/callback', { code, state })
      .then(async ({ data }) => {
        qc.setQueryData(queryKeys.googleAdsAccounts(data.companyId), data.accounts)
        await qc.invalidateQueries({ queryKey: queryKeys.googleAds })
        if (data.accountsError) toast.warning(`Cuenta de Google autorizada, pero no se pudieron leer sus cuentas: ${data.accountsError}`)
        else toast.success('Cuenta de Google autorizada. Elige la cuenta de Google Ads a monitorear.')
        navigate(`/app/google-ads?companyId=${data.companyId}&tab=config`, { replace: true })
      })
      .catch((err: { response?: { data?: { error?: string } } }) => setError(err.response?.data?.error ?? 'No se pudo completar la conexión con Google.'))
  }, [params, navigate, qc, error])

  return (
    <div className="p-4 md:p-6">
    <Card>
      <CardBody className="py-12 flex flex-col items-center gap-3 text-center">
        {error ? (
          <>
            <XCircle className="w-8 h-8 text-red-500" />
            <p className="text-sm text-slate-700 max-w-lg">{error}</p>
            <Link to="/app/google-ads" className="text-sm font-semibold text-primary-700 underline">Volver a Google Ads</Link>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
            <p className="text-sm text-slate-600">Conectando con Google…</p>
          </>
        )}
      </CardBody>
    </Card>
    </div>
  )
}
