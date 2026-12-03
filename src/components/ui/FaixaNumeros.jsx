import { X } from 'lucide-react'

const PONTO = { warn: 'bg-yellow-500', danger: 'bg-red-500', success: 'bg-emerald-500' }
const COLUNAS = { 3: 'grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4' }

// Números do topo numa faixa baixa. Cada um é um botão: no Início leva à tela,
// nas listas filtra (`ativo` = filtro ligado; clicar de novo desliga).
export default function FaixaNumeros({ itens, className = '' }) {
  return (
    <div className={`card grid gap-px overflow-hidden bg-slate-700/80 ${COLUNAS[itens.length]} ${className}`}>
      {itens.map(({ id, label, value, tone, ativo, pressed, title, disabled, onClick }) => (
        <button
          key={id}
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-pressed={pressed}
          title={title}
          className="flex min-w-0 bg-navy-800 text-left focus-visible:shadow-[inset_0_0_0_3px_rgb(var(--blue-500)/0.35)]!"
        >
          <span className={`flex min-w-0 flex-1 flex-col gap-1 px-3.5 py-3 transition-colors sm:flex-row sm:items-center sm:gap-2.5 sm:px-5 ${ativo ? 'bg-slate-500/15' : disabled ? '' : 'hover:bg-slate-500/8'}`}>
            <span className={`font-display text-[20px] font-bold leading-none tabular-nums ${!value ? 'text-slate-500' : tone === 'danger' ? 'text-red-500' : 'text-ink'}`}>{value}</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className={`text-[13px] font-medium leading-tight ${ativo ? 'text-ink' : 'text-slate-400'}`}>{label}</span>
              {value > 0 && PONTO[tone] && <span className={`size-1.5 shrink-0 rounded-full ${PONTO[tone]}`} aria-hidden="true" />}
            </span>
            {ativo && <X className="size-4 shrink-0 text-slate-400 max-sm:hidden sm:ml-auto" strokeWidth={2.2} aria-hidden="true" />}
          </span>
        </button>
      ))}
    </div>
  )
}
