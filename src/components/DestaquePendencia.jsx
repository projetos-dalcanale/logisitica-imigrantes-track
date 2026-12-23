import { TriangleAlert } from 'lucide-react'

// Borda da pendência destacada: grossa e no laranja dos lembretes, para não passar
// despercebida. A margem e o recuo se compensam: a caixa fica alinhada com as outras linhas.
export const BORDA_DESTAQUE = 'm-1 rounded-xl px-3 ring-[3px] ring-inset ring-yellow-500'

export function IconeDestaque({ className = '' }) {
  return <TriangleAlert role="img" aria-label="Destacada" className={`size-5 shrink-0 text-yellow-500 ${className}`} strokeWidth={2.4} />
}

// Liga e desliga o destaque (cadastro e edição).
export function BotaoDestacar({ ligado, onChange }) {
  return (
    <button
      type="button"
      aria-pressed={ligado}
      onClick={() => onChange(!ligado)}
      title="Borda laranja para toda a equipe"
      className={`inline-flex h-9 shrink-0 select-none items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-medium transition-colors ${ligado ? 'bg-yellow-500 text-white dark:text-black' : 'bg-navy-700/70 text-ink hover:bg-navy-700'}`}
    >
      <TriangleAlert className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
      Destacar
    </button>
  )
}
