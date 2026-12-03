import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Briefcase, Copy, Plus, Users } from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import { copyJobLink, fmtDate, useVacancies, vacancyMeta } from '@/features/hr/api'
import { VacancyModal, VacancyStatusBadge } from '@/features/hr/Recruitment'
import { EmptyState, HrPage, PButton, PCard, SelectInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'

export function RecruitmentPage() {
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  return (
    <HrPage title="Selección" subtitle="Gestión humana" right={<PButton icon={Plus} onClick={() => setCreating(true)}>Nueva vacante</PButton>}>
      <HrScope>
        <VacancyList onCreate={() => setCreating(true)} />
        {creating && <VacancyModal vacancy={null} onClose={() => setCreating(false)} onSaved={v => navigate(`/app/hr/recruitment/${v.id}`)} />}
      </HrScope>
    </HrPage>
  )
}

function VacancyList({ onCreate }: { onCreate: () => void }) {
  const t = useTone()
  const [status, setStatus] = useState<'active' | 'all'>('active')
  const { data: rows = [], isLoading, error } = useVacancies(status)
  if (error) return <QueryError error={error} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SelectInput value={status} onChange={e => setStatus(e.target.value as 'active' | 'all')} className="w-auto" aria-label="Filtrar vacantes">
          <option value="active">Activas</option>
          <option value="all">Todas (incluye cerradas)</option>
        </SelectInput>
        <p className={cn('text-sm', t.muted)}>Comparte el link de cada vacante; las postulaciones llegan al tablero.</p>
      </div>
      {isLoading ? <div className="py-10 flex justify-center"><PageLoader /></div> : rows.length === 0 ? (
        <PCard>
          <EmptyState icon={Briefcase} title="Sin vacantes"
            text="Crea una vacante, comparte su link público y recibe las hojas de vida en un tablero por etapas: preselección, entrevista, pruebas, oferta y contratación."
            action={<PButton icon={Plus} onClick={onCreate}>Nueva vacante</PButton>} />
        </PCard>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map(v => (
            <PCard key={v.id} className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/app/hr/recruitment/${v.id}`} className={cn('font-semibold hover:underline', t.strong)}>{v.title}</Link>
                <VacancyStatusBadge status={v.status} />
              </div>
              <p className={cn('text-xs', t.faint)}>{vacancyMeta(v) || 'Sin detalles'}</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['Candidatos', v.funnel?.total ?? 0],
                  ['En proceso', v.funnel?.active ?? 0],
                  ['Contratados', `${v.funnel?.hired ?? 0}/${v.openings}`],
                ].map(([label, n]) => (
                  <div key={label} className={cn('rounded-lg py-2', t.softBg)}>
                    <p className={cn('text-lg font-bold', t.strong)}>{n}</p>
                    <p className={cn('text-[11px]', t.faint)}>{label}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                <span className={cn('text-xs', t.faint)}>{v.closes_at ? `Cierra el ${fmtDate(v.closes_at)}` : `Creada el ${fmtDate(v.created_at)}`}</span>
                <div className="flex items-center gap-1">
                  {v.status !== 'closed' && v.status !== 'draft' && (
                    <button onClick={() => copyJobLink(v)} className={t.iconBtn} title="Copiar link público" aria-label={`Copiar link de ${v.title}`}><Copy className="w-4 h-4" /></button>
                  )}
                  <Link to={`/app/hr/recruitment/${v.id}`} className={t.iconBtn} title="Abrir tablero" aria-label={`Abrir tablero de ${v.title}`}><Users className="w-4 h-4" /></Link>
                </div>
              </div>
            </PCard>
          ))}
        </div>
      )}
    </div>
  )
}
