import { useEffect, useState } from 'react'
import { TextArea, TextInput } from '@/features/hr/ui'

const DELAY_MS = 700

/**
 * Campo de texto que se guarda solo: al dejar de escribir y al salir del campo.
 * Si el guardado falla, lo escrito se conserva y se reintenta al salir o al editar.
 */
export function AutoSaveText({ value, onSave, label, maxLength, placeholder, rows, requiredMessage }: {
  value: string; onSave: (text: string) => void; label: string; maxLength: number; placeholder?: string
  /** Con filas se muestra como área de texto */
  rows?: number
  /** Si viene, no se guarda vacío y se muestra este aviso */
  requiredMessage?: string
}) {
  // null: sin editar, se muestra el valor guardado
  const [draft, setDraft] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    // El valor cambió por fuera (p. ej. se restableció): lo ya enviado queda viejo
    if (draft !== null && draft === sent && value !== draft.trim()) setDraft(null)
  }

  const text = draft ?? value
  const missing = !!requiredMessage && !text.trim()
  const unsaved = draft !== null && draft.trim() !== value && !missing

  const save = () => {
    if (!unsaved || draft === null) return
    setSent(draft)
    onSave(draft.trim())
  }

  useEffect(() => {
    if (!unsaved || draft === null || draft === sent) return
    const timer = setTimeout(() => { setSent(draft); onSave(draft.trim()) }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [unsaved, draft, sent, onSave])

  const props = {
    value: text, maxLength, placeholder, 'aria-label': label, 'aria-invalid': missing || undefined,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: save,
  }
  return (
    <div className="w-full">
      {rows ? <TextArea rows={rows} {...props} /> : <TextInput {...props} />}
      {missing && <p role="alert" className="text-xs text-red-600 mt-1">{requiredMessage}</p>}
    </div>
  )
}
