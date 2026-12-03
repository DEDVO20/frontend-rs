import { useThemeStore } from '@/stores/themeStore'
import { cn } from '@/lib/utils'

/**
 * Iconos de marca Finto. Cada icono existe en dos variantes de color ya "horneadas"
 * en el SVG (no se pueden recolorear por CSS): `navy` (para fondos claros) y
 * `white` (para fondos oscuros como el sidebar o el modo oscuro).
 *
 * Archivos en: src/assets/finto/icons/{sidebar,tabs,misc}/<nombre>-<color>.svg
 */

const modules = import.meta.glob('../../assets/finto/icons/{sidebar,tabs,misc}/*.svg', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
}) as Record<string, string>

const REGISTRY: Record<string, string> = {}
for (const [path, url] of Object.entries(modules)) {
  REGISTRY[path.split('/').pop()!] = url
}

export type FintoIconName =
  // sidebar
  | 'dashboard' | 'perfil-empresa' | 'tareas' | 'documentos' | 'solicitudes' | 'finto-web' | 'usuario'
  // tabs
  | 'general' | 'facturacion' | 'recaudo' | 'cartera' | 'comercial'
  // misc
  | 'check' | 'check-circle' | 'info' | 'clock' | 'folders' | 'download' | 'shield'
  | 'coin' | 'hand-coin' | 'wallet' | 'briefcase' | 'people' | 'support' | 'building'
  | 'doc-money' | 'gear-idea' | 'bank-gear' | 'security-lock' | 'devices' | 'analytics' | 'globe'

const FILE_NAMES: Readonly<Partial<Record<FintoIconName, string>>> = {
  'analytics': 'analitica',
  'bank-gear': 'banco-engranaje',
  'briefcase': 'maletin',
  'building': 'edificio',
  'check': 'marca-de-verificacion',
  'check-circle': 'circulo-con-verificacion',
  'clock': 'reloj',
  'coin': 'moneda',
  'dashboard': 'panel-de-control',
  'devices': 'dispositivos',
  'doc-money': 'documento-con-moneda',
  'download': 'descargar-documento',
  'folders': 'carpetas',
  'gear-idea': 'engranaje-con-bombilla',
  'globe': 'globo-terraqueo',
  'hand-coin': 'mano-con-moneda',
  'info': 'informacion',
  'people': 'equipo',
  'security-lock': 'escudo-con-candado',
  'shield': 'escudo',
  'support': 'soporte',
  'wallet': 'billetera',
}

const FILE_COLORS = { navy: 'azul-marino', white: 'blanco' } as const

type Variant = 'navy' | 'white' | 'auto'

interface Props {
  name: FintoIconName
  /** `auto` sigue el tema: navy en claro, blanco en oscuro. Default: auto */
  variant?: Variant
  className?: string
  /** tamaño en px (aplica a width y height). Default: 24 */
  size?: number
  alt?: string
}

export function FintoIcon({ name, variant = 'auto', className, size = 24, alt = '' }: Props) {
  const theme = useThemeStore((s) => s.theme)
  const resolved = variant === 'auto' ? (theme === 'dark' ? 'white' : 'navy') : variant
  const fileName = FILE_NAMES[name] ?? name
  const url = REGISTRY[`${fileName}-${FILE_COLORS[resolved]}.svg`]
    ?? REGISTRY[`${fileName}-azul-marino.svg`] ?? REGISTRY[`${fileName}-blanco.svg`]

  if (!url) {
    if (import.meta.env.DEV) console.warn(`[FintoIcon] icono no encontrado: ${name}.${resolved}`)
    return null
  }

  return (
    <img
      src={url}
      alt={alt}
      width={size}
      height={size}
      className={cn('inline-block shrink-0 select-none', className)}
      draggable={false}
    />
  )
}
