// Mini-dashboards ilustrativos de la landing (datos de ejemplo, solo SVG).
import type { ReactNode } from 'react'

const BLUE = '#5c86d0'
const TEAL = '#2dd4bf'
const GOLD = '#cdaf6a'
const GRID = 'rgba(255,255,255,0.08)'

function Panel({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg bg-navy-950/70 ring-1 ring-white/5 p-2.5 ${className}`}>
      <p className="text-[10px] font-semibold text-cream-100/80 mb-1.5">{title}</p>
      {children}
    </div>
  )
}

function Bars({ values, colors = [BLUE], height = 56 }: { values: number[]; colors?: string[]; height?: number }) {
  const w = 100 / values.length
  return (
    <svg viewBox={`0 0 100 ${height}`} className="w-full" style={{ height }} aria-hidden>
      {[0.25, 0.5, 0.75].map(f => (
        <line key={f} x1="0" x2="100" y1={height * f} y2={height * f} stroke={GRID} strokeWidth="0.5" />
      ))}
      {values.map((v, i) => (
        <rect key={i} x={i * w + w * 0.2} width={w * 0.6} y={height - v * height} height={v * height}
          rx="1" fill={colors[i % colors.length]} />
      ))}
    </svg>
  )
}

function Line({ points, color = TEAL, area = false, height = 56 }: { points: number[]; color?: string; area?: boolean; height?: number }) {
  const step = 100 / (points.length - 1)
  const coords = points.map((p, i) => `${i * step},${height - p * height}`)
  return (
    <svg viewBox={`0 0 100 ${height}`} className="w-full" style={{ height }} preserveAspectRatio="none" aria-hidden>
      {[0.33, 0.66].map(f => (
        <line key={f} x1="0" x2="100" y1={height * f} y2={height * f} stroke={GRID} strokeWidth="0.5" />
      ))}
      {area && <polygon points={`0,${height} ${coords.join(' ')} 100,${height}`} fill={color} opacity="0.2" />}
      <polyline points={coords.join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

function Gauge({ value, color = BLUE, label }: { value: number; color?: string; label: string }) {
  // Semicírculo de 180°; value entre 0 y 1
  const r = 40
  const len = Math.PI * r
  return (
    <svg viewBox="0 0 100 58" className="w-full h-14" aria-hidden>
      <path d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke={GRID} strokeWidth="9" strokeLinecap="round" />
      <path d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${len * value} ${len}`} />
      <text x="50" y="50" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff7e4">{label}</text>
    </svg>
  )
}

function Donut() {
  const r = 15.9
  return (
    <svg viewBox="0 0 42 42" className="w-full h-14" aria-hidden>
      <circle cx="21" cy="21" r={r} fill="none" stroke={GRID} strokeWidth="6" />
      <circle cx="21" cy="21" r={r} fill="none" stroke={BLUE} strokeWidth="6" strokeDasharray="62 38" strokeDashoffset="25" />
      <circle cx="21" cy="21" r={r} fill="none" stroke={TEAL} strokeWidth="6" strokeDasharray="38 62" strokeDashoffset="-37" />
    </svg>
  )
}

function Funnel() {
  const rows = [
    { w: 92, c: '#3d6bc1' },
    { w: 72, c: '#5c86d0' },
    { w: 52, c: '#8aaadd' },
    { w: 32, c: GOLD },
  ]
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 100 64" className="w-1/2 h-16" aria-hidden>
        {rows.map((r, i) => {
          const next = rows[i + 1]?.w ?? r.w - 16
          const y = i * 16
          return (
            <polygon key={i} fill={r.c}
              points={`${50 - r.w / 2},${y} ${50 + r.w / 2},${y} ${50 + next / 2},${y + 14} ${50 - next / 2},${y + 14}`} />
          )
        })}
      </svg>
      <ul className="space-y-1 text-[9px] text-cream-100/60">
        <li><span className="font-bold text-cream-100 text-[10px]">1.240</span> prospectos</li>
        <li><span className="font-bold text-cream-100 text-[10px]">28%</span> propuestas</li>
        <li><span className="font-bold text-cream-100 text-[10px]">15%</span> cierres</li>
      </ul>
    </div>
  )
}

export function CommercialDashboard() {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Panel title="Embudo de ventas" className="col-span-2"><Funnel /></Panel>
      <Panel title="Estado de recaudo">
        <p className="text-lg font-bold text-teal-300 leading-none">86%</p>
        <p className="text-[9px] text-cream-100/50 mt-1">Recaudado del mes</p>
      </Panel>
      <Panel title="Cartera vencida">
        <p className="flex items-center gap-1 text-lg font-bold text-gold-400 leading-none">
          <span aria-hidden>▲</span> 4
        </p>
        <p className="text-[9px] text-cream-100/50 mt-1">Alertas activas</p>
      </Panel>
    </div>
  )
}

export function FinancialDashboard() {
  return (
    <div className="grid grid-cols-5 gap-2">
      <Panel title="Flujo de caja" className="col-span-3">
        <Bars values={[0.35, 0.5, 0.42, 0.6, 0.55, 0.7, 0.66, 0.82]} colors={[BLUE, TEAL]} />
      </Panel>
      <Panel title="Impuestos" className="col-span-2"><Donut /></Panel>
      <Panel title="Rentabilidad por línea" className="col-span-3">
        <Line points={[0.2, 0.32, 0.3, 0.45, 0.5, 0.62, 0.78]} color={GOLD} />
      </Panel>
      <Panel title="Gastos" className="col-span-2">
        <Bars values={[0.5, 0.65, 0.45, 0.7]} colors={[GOLD, BLUE]} />
      </Panel>
    </div>
  )
}

export function TeamDashboard() {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Panel title="Costo de nómina">
        <Bars values={[0.45, 0.55, 0.5, 0.7, 0.85]} colors={[GOLD, BLUE]} />
      </Panel>
      <Panel title="Productividad"><Gauge value={0.76} label="76%" /></Panel>
      <Panel title="Novedades de personal">
        <Line points={[0.3, 0.45, 0.35, 0.6, 0.5, 0.72]} color={TEAL} area />
      </Panel>
      <Panel title="Estado SG-SST"><Gauge value={0.9} color={TEAL} label="90%" /></Panel>
    </div>
  )
}
