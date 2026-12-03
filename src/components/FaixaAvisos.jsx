import { RotateCw, WifiOff } from 'lucide-react'
import { useOnline } from '../hooks/useOnline'
import { useVersaoNova } from '../hooks/useVersaoNova'

// Faixa no topo do app: sem internet ou versão nova. Empurra a tela para baixo
// (não cobre nada) e some quando deixa de valer. Sem internet vem primeiro.
export default function FaixaAvisos() {
  const online = useOnline()
  const versaoNova = useVersaoNova()
  return (
    <div role="status" className="shrink-0">
      {!online ? (
        <div className="flex min-h-9 items-center justify-center gap-2 bg-yellow-500/15 px-4 py-1.5 text-center text-[13px] font-medium text-ink">
          <WifiOff className="size-4 shrink-0 text-yellow-500" strokeWidth={2.2} aria-hidden="true" />
          Sem internet. Deixe o app aberto: o que você mudar será salvo quando a conexão voltar.
        </div>
      ) : versaoNova ? (
        <div className="flex min-h-9 items-center justify-center gap-3 bg-slate-500/15 px-4 py-1 text-[13px] font-medium text-ink">
          Há uma versão nova do LogiTrack.
          <button type="button" onClick={() => window.location.reload()} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-ink px-3 text-[13px] font-semibold text-navy-800 transition-opacity hover:opacity-85">
            <RotateCw className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
            Atualizar
          </button>
        </div>
      ) : null}
    </div>
  )
}
