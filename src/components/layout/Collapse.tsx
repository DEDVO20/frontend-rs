import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Despliega/pliega su contenido con una animación de altura. Cerrado, no recibe foco. */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid transition-[grid-template-rows] duration-200 ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
      <div className={cn('overflow-hidden', className)} inert={!open}>{children}</div>
    </div>
  )
}
