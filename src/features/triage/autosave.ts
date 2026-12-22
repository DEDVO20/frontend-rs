import type { AnswerMap, TriageAnswer } from './types'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/**
 * Cola de autoguardado: agrupa los cambios seguidos, manda un solo guardado a la
 * vez (así una respuesta vieja nunca pisa a una nueva) y conserva lo pendiente si
 * la red falla.
 */
export function createAutosave(
  save: (answers: AnswerMap) => Promise<unknown>,
  onState: (state: SaveState, error?: unknown) => void,
  delayMs = 800,
) {
  let pending: AnswerMap = {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<boolean> | null = null

  const hasPending = () => Object.keys(pending).length > 0

  async function run() {
    while (hasPending()) {
      const batch = pending
      pending = {}
      onState('saving')
      try {
        await save(batch)
      } catch (error) {
        // Lo que se haya respondido mientras tanto es más nuevo que el lote fallido
        pending = { ...batch, ...pending }
        onState('error', error)
        return false
      }
    }
    onState('saved')
    return true
  }

  /** Guarda ya lo pendiente. Devuelve false si algo quedó sin guardar. */
  function flush(): Promise<boolean> {
    clearTimeout(timer)
    if (running) return running.then(ok => (ok && hasPending() ? flush() : ok))
    if (!hasPending()) return Promise.resolve(true)
    running = run().finally(() => { running = null })
    return running
  }

  return {
    set(code: string, answer: TriageAnswer) {
      pending[code] = answer
      clearTimeout(timer)
      timer = setTimeout(() => void flush(), delayMs)
    },
    flush,
    isDirty: () => hasPending() || running !== null,
  }
}
