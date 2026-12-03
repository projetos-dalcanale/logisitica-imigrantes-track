import { Suspense, lazy, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { CalendarDays } from 'lucide-react'
import { diaLocal, formatarDia, paraData } from '../../lib/pendencias'

// O calendário só é baixado quando um campo é aberto (a lista de Pendências faz
// parte da abertura do app).
const Calendario = lazy(() => import('./Calendario'))

// Só o dia (sem hora), com o mesmo calendário dos campos de data e hora. Valor
// "AAAA-MM-DD"; escolher um dia já grava e fecha. `variant`: "field" (caixa) ou
// "plain" (linha de lista, à direita).
export default function DateField({ id, value = '', onChange, label, variant = 'field', className = '' }) {
  const [open, setOpen] = useState(false)
  const dia = paraData(value)
  const texto = formatarDia(value) || 'Escolher o dia'

  const escolher = (data) => {
    onChange(diaLocal(data.getTime()))
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`${label}: ${texto}`}
          className={variant === 'plain' ? `rounded-lg text-[15px] font-medium tabular-nums text-ink outline-none transition-colors hover:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-500/50 ${className}` : `field flex items-center gap-2 text-left ${className}`}
        >
          {variant !== 'plain' && <CalendarDays className="size-4 shrink-0 text-slate-500" aria-hidden="true" />}
          <span className="truncate tabular-nums">{texto}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={variant === 'plain' ? 'end' : 'start'}
          sideOffset={6}
          collisionPadding={12}
          // O foco vai para o dia escolhido (o calendário cuida disso), não para a seta do mês.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-[70] rounded-card bg-navy-800 p-3 shadow-lift ring-[0.5px] ring-black/5 dark:ring-white/10 data-[state=open]:animate-[pop-in_.14s_ease-out]"
        >
          {/* Altura reservada: a janelinha não pula enquanto o calendário é baixado nem de um mês para o outro. */}
          <div className="min-h-[19rem] min-w-[15.75rem]">
            <Suspense fallback={null}>
              <Calendario dia={dia} onEscolher={escolher} autoFocus />
            </Suspense>
          </div>
          <div className="mt-2 flex justify-end border-t border-slate-700/70 pt-2">
            <button type="button" onClick={() => escolher(new Date())} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:bg-navy-700 hover:text-ink">
              Hoje
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
