import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronRight, CircleAlert, Plus, X } from 'lucide-react'
import { formatarValor, totalFrete } from '../lib/fretes'
import EmptyState from './ui/EmptyState'
import Button from './ui/Button'
import SearchField from './ui/SearchField'

// Cor do avatar escolhida pelo nome (sempre a mesma para o mesmo cliente),
// como no app Contatos.
const CORES_AVATAR = [
  'from-[#ff8a80] to-[#e5484d]',
  'from-[#ffb366] to-[#f76b15]',
  'from-[#7dd3a8] to-[#30a46c]',
  'from-[#6cc4f5] to-[#0090ff]',
  'from-[#a78bfa] to-[#6e56cf]',
  'from-[#f9a8d4] to-[#d6409f]',
  'from-[#9ca3af] to-[#6b7280]',
]
const corAvatar = (nome) => {
  let h = 0
  for (const c of nome || '') h = (h * 31 + c.charCodeAt(0)) >>> 0
  return CORES_AVATAR[h % CORES_AVATAR.length]
}

const inicial = (nome) => {
  const c = (nome || '#').trim().charAt(0).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  return /[A-Z]/.test(c) ? c : '#'
}

function FreteRow({ frete, onOpen }) {
  const campos = frete.campos || []
  const temValorEmReais = campos.some((c) => (c.tipo || 'moeda') === 'moeda')
  return (
    <button
      type="button"
      onClick={() => onOpen(frete.id)}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-navy-700/40 active:bg-navy-700/70"
    >
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b ${corAvatar(frete.cliente)} text-[13px] font-semibold text-white`}>
        {(frete.cliente || '?').trim().slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium text-ink">{frete.cliente || 'Sem nome'}</div>
        <div className="truncate text-[13px] text-slate-400">
          {[`${campos.length} ${campos.length === 1 ? 'campo' : 'campos'}`, frete.observacoes && 'Com observações'].filter(Boolean).join(' · ')}
        </div>
      </div>
      {temValorEmReais && (
        <div className="max-w-[45%] shrink-0 text-right">
          <div className="truncate text-[11px] text-slate-500">Total</div>
          <div className="font-display text-[17px] font-semibold tracking-[-0.01em] tabular-nums text-ink">
            <span className="mr-0.5 text-[12px] font-medium text-slate-400">R$</span>
            {formatarValor(totalFrete(campos))}
          </div>
        </div>
      )}
      <ChevronRight className="size-4 shrink-0 text-slate-500/70" strokeWidth={2.4} />
    </button>
  )
}

// CONSULTA DE FRETES: índice de clientes por letra (como o app Contatos),
// com busca por cliente e observações.
export default function FreteList({ fretes, loading, erro, onOpen, onNew, searchRef }) {
  const [busca, setBusca] = useState('')
  const termo = busca.toLowerCase().trim()
  const visiveis = termo ? fretes.filter((f) => [f.cliente, f.observacoes].filter(Boolean).join(' ').toLowerCase().includes(termo)) : fretes

  const grupos = []
  visiveis.forEach((f) => {
    const l = inicial(f.cliente)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo?.letra === l) ultimo.itens.push(f)
    else grupos.push({ letra: l, itens: [f] })
  })

  if (erro === 'permission-denied') {
    return (
      <div className="card flex gap-3 p-5 text-sm">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-yellow-500" />
        <div>
          <p className="font-semibold text-ink">Sua conta não tem acesso à tabela de fretes.</p>
          <p className="mt-1 text-slate-400">Fale com o administrador do LogiTrack para liberar o acesso e depois recarregue a página.</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <SearchField inputRef={searchRef} value={busca} onChange={setBusca} placeholder="Buscar cliente…" hint="/" className="mb-5" />

      {loading ? (
        <div className="card divide-y divide-slate-700/80 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex animate-pulse items-center gap-3 px-4 py-3">
              <div className="size-9 rounded-full bg-slate-500/15" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-40 rounded bg-slate-500/15" />
                <div className="h-3 w-56 rounded bg-slate-500/10" />
              </div>
            </div>
          ))}
        </div>
      ) : visiveis.length === 0 ? (
        termo ? (
          <EmptyState search title="Nenhum cliente encontrado" description={`Nada encontrado para “${busca}”.`} action={<Button variant="gray" size="sm" icon={X} onClick={() => setBusca('')}>Limpar busca</Button>} />
        ) : (
          <EmptyState art="tabela" title="Nenhum frete cadastrado" description="Cadastre o primeiro cliente para tirar a tabela de fretes do papel." action={<Button size="sm" icon={Plus} onClick={onNew}>Novo cliente</Button>} />
        )
      ) : (
        <>
          <div className="gap-x-4 xl:columns-2">
            {grupos.map((g) => (
              <motion.section key={g.letra} className="mb-5 break-inside-avoid" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                <h3 className="mb-1.5 px-4 text-[13px] font-semibold text-slate-400">{g.letra}</h3>
                <div className="card divide-y divide-slate-700/80 overflow-hidden">
                  {g.itens.map((f) => (
                    <FreteRow key={f.id} frete={f} onOpen={onOpen} />
                  ))}
                </div>
              </motion.section>
            ))}
          </div>
          <p className="text-center text-[13px] text-slate-500">{visiveis.length} {visiveis.length === 1 ? 'cliente' : 'clientes'}</p>
        </>
      )}
    </>
  )
}
