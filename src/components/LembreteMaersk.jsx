import { TriangleAlert } from 'lucide-react'
import { useSolicitacaoMaersk } from '../hooks/useSolicitacaoMaersk'
import { quandoRelativo, proximaEtapa } from '../lib/etapas'
import { TEXTO_MAERSK, faltaSolicitarMaersk } from '../lib/maersk'
import Referencia from './ui/Referencia'

// Laranja cheio: o lembrete não pode passar despercebido. No escuro o laranja é
// claro, então o texto fica preto.
export const FAIXA_MAERSK = 'bg-yellow-500 text-white dark:text-black'
const BOTAO = 'inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] font-semibold transition-opacity hover:opacity-85'

// Faixa no alto do cartão da lista (só avisa; marca-se na ficha ou no Início).
export function FaixaMaersk({ className = '' }) {
  return (
    <div className={`flex items-center gap-2 px-5 py-2 text-[13px] font-semibold ${FAIXA_MAERSK} ${className}`}>
      <TriangleAlert className="size-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      {TEXTO_MAERSK}
    </div>
  )
}

// Ficha: faixa grande acima da próxima etapa.
export function LembreteMaerskFicha({ proc }) {
  const marcar = useSolicitacaoMaersk()
  if (!faltaSolicitarMaersk(proc)) return null
  return (
    <section aria-label={TEXTO_MAERSK} className={`flex flex-wrap items-center gap-3 rounded-card px-4 py-3.5 ${FAIXA_MAERSK}`}>
      <TriangleAlert className="size-6 shrink-0" strokeWidth={2.2} aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-[17px] font-semibold leading-tight">{TEXTO_MAERSK}</p>
        <p className="mt-0.5 text-[13px]">Ainda não foi marcada como feita</p>
      </div>
      <button type="button" onClick={() => marcar(proc, true)} className={`${BOTAO} bg-white text-black`}>Já solicitei</button>
    </section>
  )
}

// Início: um quadro no topo com todas as que faltam. Some quando não há nenhuma.
export function QuadroMaersk({ processes, now, onOpen }) {
  const marcar = useSolicitacaoMaersk()
  const faltam = processes.filter(faltaSolicitarMaersk)
  if (!faltam.length) return null
  return (
    <section aria-labelledby="maersk-titulo" className="card overflow-hidden ring-2 ring-yellow-500">
      <div className={`flex items-center gap-2.5 px-4 py-2.5 ${FAIXA_MAERSK}`}>
        <TriangleAlert className="size-5 shrink-0" strokeWidth={2.3} aria-hidden="true" />
        <h2 id="maersk-titulo" className="min-w-0 flex-1 text-[15px] font-semibold">{TEXTO_MAERSK}</h2>
        <span className="shrink-0 text-[13px] font-medium tabular-nums">{faltam.length} {faltam.length > 1 ? 'processos' : 'processo'}</span>
      </div>
      <ul className="divide-y divide-slate-700/80">
        {faltam.map((proc) => {
          const etapa = proximaEtapa(proc)
          const retirada = etapa?.id === 'agVazio' && etapa.data !== null && `Retirada do vazio ${quandoRelativo(etapa.data, now)}`
          const nome = proc.exportador || 'Sem nome'
          return (
            <li key={proc.id} className="flex items-center gap-3 pr-4 transition-colors hover:bg-navy-700/40">
              <button type="button" onClick={() => onOpen(proc.id)} className="min-w-0 flex-1 px-4 py-2.5 text-left">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[15px] font-semibold text-ink">{nome}</span>
                  <Referencia proc={proc} />
                </span>
                <span className="block truncate text-[13px] text-slate-400">
                  {[proc.booking ? `Booking ${proc.booking}` : 'Sem booking', retirada].filter(Boolean).join(' · ')}
                </span>
              </button>
              <button type="button" aria-label={`Já solicitei: ${nome}`} onClick={() => marcar(proc, true)} className={`${BOTAO} ${FAIXA_MAERSK}`}>Já solicitei</button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
