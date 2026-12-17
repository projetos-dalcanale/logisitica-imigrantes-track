import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useToast } from '../../contexts/ToastContext'
import { proximaEtapa, quandoRelativo } from '../../lib/etapas'
import { mensagemDeErro } from '../../lib/mensagens'
import { desmarcarEtapa, marcarEtapa } from '../../lib/processActions'
import Button from '../ui/Button'

// PRÓXIMA ETAPA, no alto da ficha: marca sem precisar rolar até o contêiner.
// Com 2 ou mais contêineres, marca em todos os que faltam ou um por um.
export default function ProximaEtapa({ proc, now }) {
  const showToast = useToast()
  // Depois de marcar, o botão já é o da etapa seguinte: trava um instante para
  // um clique duplo não marcar duas.
  const [travado, setTravado] = useState(false)
  const espera = useRef(null)
  useEffect(() => () => clearTimeout(espera.current), [])

  const etapa = proximaEtapa(proc)
  if (!etapa) return null
  const { titulo, data, agendamento, pendentes, total } = etapa
  const varios = total > 1
  const passou = data !== null && data < now

  const marcar = (alvos) => {
    setTravado(true)
    clearTimeout(espera.current)
    espera.current = setTimeout(() => setTravado(false), 700)
    const ids = alvos.map((c) => c.id)
    marcarEtapa(proc, etapa.id, ids)
    showToast(`${titulo}: ${ids.length > 1 ? `marcado em ${ids.length} contêineres` : 'marcado'}.`, 'success', {
      chave: `etapa-${proc.id}`,
      detalhe: varios && ids.length === 1 ? alvos[0].nome : undefined,
      acao: { rotulo: 'Desfazer', onClick: () => desfazer(etapa.id, ids) },
    })
  }
  const desfazer = async (etapaId, ids) => {
    try {
      await desmarcarEtapa(proc.id, etapaId, ids)
    } catch (error) {
      console.error('Erro ao desfazer:', error)
      showToast(mensagemDeErro('desfazer', error), 'error')
    }
  }

  const quando = data !== null ? `${passou ? 'Era para' : 'Agendado para'} ${quandoRelativo(data, now)}` : agendamento ? 'Sem data agendada' : null
  const falta = varios && `Falta em ${pendentes.length} de ${total} contêineres`

  return (
    <section aria-label="Próxima etapa" className="card px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-slate-400">Próxima etapa</p>
          <p className="truncate text-[15px] font-semibold text-ink">{titulo}</p>
          {(quando || falta) && (
            <p className="mt-0.5 text-[12px] font-medium text-slate-400">
              {quando && <span className={passou ? 'text-red-500' : ''}>{quando}</span>}
              {quando && falta && ' · '}
              {falta}
            </p>
          )}
        </div>
        <Button variant="gray" icon={Check} disabled={travado} onClick={() => marcar(pendentes)}>
          {varios && pendentes.length > 1 ? `Marcar nos ${pendentes.length}` : 'Marcar como feito'}
        </Button>
      </div>
      {varios && pendentes.length > 1 && (
        <div className="mt-2.5 border-t border-slate-700/60 pt-2.5">
          <p className="mb-1.5 text-[12px] text-slate-400">Ou marque só em:</p>
          <div className="custom-scrollbar flex max-h-[6.5rem] flex-wrap gap-1.5 overflow-y-auto">
            {pendentes.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={travado}
                aria-label={`Marcar ${titulo} em ${c.nome}`}
                onClick={() => marcar([c])}
                className="rounded-lg bg-navy-700/70 px-2.5 py-1 font-mono text-[12px] text-slate-300 transition-colors hover:bg-navy-700 hover:text-ink"
              >
                {c.nome}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
