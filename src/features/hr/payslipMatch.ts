// Empareja archivos de desprendibles con colaboradores a partir del nombre del archivo:
// primero por número de documento (p. ej. "1020304050.pdf", "nomina_1.020.304.050_nov.pdf"),
// y si no aparece, por nombre completo ("Laura Gomez - noviembre.pdf").

export type MatchCandidate = { id: string; first_name: string; last_name: string; document_number: string }
export type MatchResult = { employeeId: string | null; by: 'documento' | 'nombre' | null }

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function matchPayslip(fileName: string, people: MatchCandidate[]): MatchResult {
  const base = fileName.replace(/\.[^.]+$/, '')
  // Une los dígitos separados por puntos o comas (1.020.304.050) y busca grupos de 5 o más
  const numbers = base.replace(/(\d)[.,](?=\d)/g, '$1').match(/\d{5,}/g) ?? []
  for (const n of numbers) {
    const hits = people.filter(p => p.document_number.replace(/\D/g, '') === n)
    if (hits.length === 1) return { employeeId: hits[0]!.id, by: 'documento' }
  }

  const words = new Set(plain(base).split(/[^a-z0-9]+/).filter(Boolean))
  const byName = people.filter(p => {
    const tokens = plain(`${p.first_name} ${p.last_name}`).split(/[^a-z0-9]+/).filter(t => t.length > 1)
    return tokens.length >= 2 && tokens.every(t => words.has(t))
  })
  if (byName.length === 1) return { employeeId: byName[0]!.id, by: 'nombre' }
  return { employeeId: null, by: null }
}
