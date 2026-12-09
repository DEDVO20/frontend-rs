import { COMPATIBLE_SOFTWARE } from './software'

export function CompatibleWith({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs uppercase tracking-[0.2em] text-cream-100/50 mb-5">Compatible con</p>
      <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {COMPATIBLE_SOFTWARE.map(name => (
          <li key={name} className="font-display text-2xl md:text-3xl font-bold text-cream-100/80 tracking-tight">
            {name}
          </li>
        ))}
      </ul>
    </div>
  )
}
