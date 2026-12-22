import { useState } from 'react'
import { Activity, Download, Loader2, Star, Target, TriangleAlert, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { FintoLogo } from '@/components/ui/FintoLogo'
import { cn } from '@/lib/utils'
import { radarPoint, toPoints, wrapLabel } from './radar'
import { LEVEL_LABELS, fmtScore, type HealthMapData, type MapArea, type MapDimension, type TriageAreaId } from './types'

// Mapa de Salud Empresarial. Es una pieza de marca con colores fijos: se ve igual
// en el back-office, en el portal y en el link público, con o sin modo oscuro.

const AREA: Record<TriageAreaId, { head: string; stroke: string }> = {
  negocios:   { head: 'bg-brand-500', stroke: '#3d6bc1' },
  // Dorado un paso más oscuro que el encabezado para que la línea contraste sobre crema
  financiera: { head: 'bg-gold-600',  stroke: '#a07f3a' },
  humana:     { head: 'bg-navy-900',  stroke: '#1a2545' },
}
const TOP_PRIORITIES = 3
const RINGS = [1, 2, 3, 4, 5]
const RADIUS = 100

export function HealthMap({ companyName, date, map, preview, getPdf }: {
  companyName: string; date: string; map: HealthMapData
  /** Aún sin publicar: lo dice en el encabezado */
  preview?: boolean
  /** Si viene, muestra el botón para descargar el PDF */
  getPdf?: () => Promise<Blob>
}) {
  const [showAll, setShowAll] = useState(false)
  const names = new Map(map.areas.flatMap(a => a.dimensions.map(d => [d.code, d.name] as const)))
  const priorities = showAll ? map.priorities : map.priorities.slice(0, TOP_PRIORITIES)
  const month = new Date(date).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })

  return (
    <article className="@container rounded-2xl overflow-hidden bg-cream-50 text-navy-900 ring-1 ring-navy-900/10">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-navy-900 text-cream-100 border-b-4 border-gold-500 px-5 @3xl:px-8 py-4">
        <FintoLogo variant="white" height={34} />
        <p className="text-xs">Diagnostica · Decide · Crece<span className="mx-3 text-cream-100/40" aria-hidden>|</span><span className="inline-block first-letter:uppercase">{month}</span></p>
        {getPdf && <DownloadButton getPdf={getPdf} companyName={companyName} />}
      </header>

      <div className="p-5 @3xl:p-8 space-y-6">
        <div className="flex flex-col @3xl:flex-row @3xl:items-center justify-between gap-5">
          <div>
            <h1 className="font-display text-2xl @3xl:text-3xl font-bold">Mapa de Salud Empresarial</h1>
            <p className="mt-1">{companyName} · {preview ? 'Vista previa sin publicar' : 'Diagnóstico inicial'}</p>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-gold-500/30 rounded-xl bg-cream-100 ring-1 ring-gold-500/20 py-4 shrink-0">
            <Kpi icon={Activity} label="Salud general" value={map.score === null ? 'Sin datos' : `${fmtScore(map.score)} / 5`} hint={map.level ? LEVEL_LABELS[map.level] : undefined} />
            <Kpi icon={Star} label="Fortalezas" value={String(map.strengths.length)} />
            <Kpi icon={Target} label="Prioridades" value={String(map.priorities.length)} />
          </dl>
        </div>

        <div className="grid @3xl:grid-cols-3 gap-4">
          {map.areas.map(a => <AreaCard key={a.id} area={a} />)}
        </div>

        <section className="rounded-xl overflow-hidden bg-white ring-1 ring-navy-900/10">
          <h2 className="bg-navy-900 text-cream-100 font-display font-bold px-5 py-3">Prioridades de intervención</h2>
          {map.priorities.length === 0
            ? <p className="px-5 py-4 text-sm text-navy-900/70">No se identificaron dimensiones prioritarias.</p>
            : (
              <ol>
                {priorities.map((p, i) => (
                  <li key={p.dimension} className="flex items-center gap-4 px-5 py-3 border-b last:border-0 border-navy-900/10">
                    <span aria-hidden className="w-7 h-7 shrink-0 rounded-full bg-gold-700 text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
                    <div>
                      <p className="text-sm font-medium">{p.action}</p>
                      <p className="text-xs text-navy-900/60">{names.get(p.dimension)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          {map.priorities.length > TOP_PRIORITIES && (
            <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll}
              className="w-full px-5 py-3 text-sm font-semibold text-brand-700 border-t border-navy-900/10 hover:bg-cream-100">
              {showAll ? 'Ver solo las 3 primeras' : `Ver las ${map.priorities.length} prioridades`}
            </button>
          )}
        </section>

        <p className="text-xs text-navy-900/60">
          Escala de 1 a 5: Crítico hasta 1,9 · Bajo hasta 2,9 · En desarrollo hasta 3,9 · Consolidado hasta 4,4 · Avanzado desde 4,5.
          La cobertura es el porcentaje de afirmaciones aplicables que se pudieron puntuar.
        </p>
      </div>
    </article>
  )
}

function DownloadButton({ getPdf, companyName }: { getPdf: () => Promise<Blob>; companyName: string }) {
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try {
      const url = URL.createObjectURL(await getPdf())
      const a = document.createElement('a')
      a.href = url
      a.download = `Mapa de Salud - ${companyName.replace(/[\\/:*?"<>|]+/g, ' ').trim()}.pdf`
      document.body.appendChild(a); a.click(); a.remove()
      // Safari necesita la URL viva mientras empieza la descarga
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    } catch {
      toast.error('No se pudo descargar el PDF. Intenta de nuevo.')
    } finally { setBusy(false) }
  }
  return (
    <button type="button" onClick={() => void download()} disabled={busy}
      className="inline-flex items-center gap-2 rounded-lg border border-cream-100/40 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-60">
      {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Download className="w-4 h-4" aria-hidden />}Descargar PDF
    </button>
  )
}

function Kpi({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="px-3 @3xl:px-5">
      <dt className="flex items-center gap-1.5 text-xs text-navy-900/70"><Icon className="w-4 h-4 text-gold-600 shrink-0 hidden @sm:block" aria-hidden />{label}</dt>
      <dd className="font-display text-xl @3xl:text-2xl font-bold mt-0.5">{value}</dd>
      {hint && <dd className="text-xs text-navy-900/70">{hint}</dd>}
    </div>
  )
}

function AreaCard({ area }: { area: MapArea }) {
  const [active, setActive] = useState<string | null>(null)
  return (
    <section className="flex flex-col rounded-xl overflow-hidden bg-white ring-1 ring-navy-900/10">
      <h2 className={cn('text-white text-center font-display font-bold px-4 py-3', AREA[area.id].head)}>{area.name}</h2>
      <Radar area={area} active={active} onActive={setActive} />
      <p className="text-center pb-4">
        <span className="font-display text-2xl font-bold">{area.score === null ? 'Sin datos' : `${fmtScore(area.score)} / 5`}</span>
        {area.level && <span className="block text-xs text-navy-900/70">{LEVEL_LABELS[area.level]}</span>}
      </p>
      <ul className="border-t border-navy-900/10 text-xs">
        {area.dimensions.map(d => (
          <li key={d.code} onMouseEnter={() => setActive(d.code)} onMouseLeave={() => setActive(null)}
            className={cn('flex items-start justify-between gap-3 px-4 py-2 border-b last:border-0 border-navy-900/5', active === d.code && 'bg-cream-100')}>
            <span>{d.name}</span>
            <DimensionValue d={d} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function DimensionValue({ d }: { d: MapDimension }) {
  if (d.status === 'not_applicable') return <span className="shrink-0 text-navy-900/60">No aplica</span>
  return (
    <span className="shrink-0 text-right">
      <span className="font-semibold">{d.score === null || !d.level ? 'Sin datos' : `${fmtScore(d.score)} · ${LEVEL_LABELS[d.level]}`}</span>
      <span className={cn('flex items-center justify-end gap-1', d.low_coverage ? 'text-amber-800 font-medium' : 'text-navy-900/60')}>
        {d.low_coverage && <TriangleAlert className="w-3 h-3" aria-hidden />}
        Cobertura {Math.round((d.coverage ?? 0) * 100)} %{d.low_coverage && ' · poco confiable'}
      </span>
    </span>
  )
}

function Radar({ area, active, onActive }: { area: MapArea; active: string | null; onActive: (code: string | null) => void }) {
  const n = area.dimensions.length
  const { stroke } = AREA[area.id]
  // Una dimensión sin puntaje no se dibuja en 0: la figura une solo las que tienen dato
  const scored = area.dimensions.flatMap((d, i) => d.score === null ? [] : [{ d, score: d.score, at: radarPoint(i, n, d.score, RADIUS) }])
  const tip = scored.find(p => p.d.code === active)
  const summary = area.dimensions.map(d => `${d.short}: ${d.score === null ? 'sin puntaje' : fmtScore(d.score)}`).join('; ')

  return (
    <svg viewBox="-182 -136 364 266" role="img" aria-label={`${area.name}. ${summary}`} className="w-full max-w-md mx-auto px-2 pt-3">
      {RINGS.map(v => (
        <polygon key={v} points={toPoints(area.dimensions.map((_, i) => radarPoint(i, n, v, RADIUS)))} fill="none" stroke="#1a2545" strokeOpacity={v === 5 ? 0.35 : 0.14} />
      ))}
      {area.dimensions.map((d, i) => {
        const end = radarPoint(i, n, 5, RADIUS)
        const at = radarPoint(i, n, 5, RADIUS + 12)
        const lines = [...wrapLabel(d.short), ...(d.status === 'scored' ? [] : [d.status === 'no_data' ? '(sin datos)' : '(no aplica)'])]
        const anchor = Math.abs(at.x) < 5 ? 'middle' : at.x > 0 ? 'start' : 'end'
        // Arriba crece hacia arriba, abajo hacia abajo y a los lados se centra
        const top = at.y < -RADIUS * 0.9 ? at.y - (lines.length - 1) * 13 : at.y > RADIUS * 0.6 ? at.y + 8 : at.y - (lines.length - 1) * 6.5 + 4
        // Las etiquetas de abajo se acercan al centro para no salirse del recuadro
        const x = at.y > RADIUS * 0.6 ? at.x * 0.85 : at.x
        return (
          <g key={d.code}>
            <line x2={end.x} y2={end.y} stroke="#1a2545" strokeOpacity={0.14} />
            <text x={x} textAnchor={anchor} fontSize={12} fill="#1a2545" fontWeight={active === d.code ? 700 : 400}>
              {lines.map((l, k) => <tspan key={k} x={x} y={top + k * 13}>{l}</tspan>)}
            </text>
          </g>
        )
      })}
      {scored.length > 1 && <polygon points={toPoints(scored.map(p => p.at))} fill={stroke} fillOpacity={0.16} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />}
      {RINGS.map(v => <text key={v} x={4} y={-(v / 5) * RADIUS + 10} fontSize={9} fill="#1a2545" fillOpacity={0.6} stroke="#ffffff" strokeWidth={2.5} paintOrder="stroke">{v}</text>)}
      {scored.map(({ d, at }) => (
        <g key={d.code} onMouseEnter={() => onActive(d.code)} onMouseLeave={() => onActive(null)} onClick={() => onActive(d.code)}>
          <circle cx={at.x} cy={at.y} r={active === d.code ? 6 : 4.5} fill={stroke} stroke="#ffffff" strokeWidth={2} />
          <circle cx={at.x} cy={at.y} r={16} fill="transparent" />
        </g>
      ))}
      {tip && (
        <g transform={`translate(${tip.at.x} ${tip.at.y - 16})`} pointerEvents="none">
          <rect x={-19} y={-17} width={38} height={20} rx={5} fill="#1a2545" />
          <text textAnchor="middle" y={-3} fontSize={11} fontWeight={700} fill="#fff7e4">{fmtScore(tip.score)}</text>
        </g>
      )}
    </svg>
  )
}
