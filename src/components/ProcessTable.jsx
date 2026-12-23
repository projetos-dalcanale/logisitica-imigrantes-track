import { Fragment, useMemo, useRef, useState } from 'react'
import * as HoverCard from '@radix-ui/react-hover-card'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import ProcessoPrevia from './ProcessoPrevia'
import { ExportIcon, ImportIcon } from './ui/icons'
import Checkbox from './ui/Checkbox'
import Referencia from './ui/Referencia'
import { TOM_TEXTO } from './ProcessCard'
import { FAIXA_MAERSK } from './LembreteMaersk'
import { agruparPorUrgencia, quandoRelativo } from '../lib/etapas'
import { COLUNAS, linhaDaTabela, ordenarLinhas } from '../lib/tabela'
import { TEXTO_MAERSK, faltaSolicitarMaersk } from '../lib/maersk'

// A tabela nunca passa da largura da tela: as colunas têm largura fixa, menos
// Cliente e Próxima ação, que dividem o que sobra. Cada processo usa até duas
// linhas (três quando a referência desce para baixo de um nome comprido); o que
// ainda não couber é cortado e aparece inteiro na dica.
const LARGURA = {
  documento: 'w-[12rem]',
  conteiner: 'w-[9.5rem]',
  transporte: 'w-[10rem] @[1400px]:w-[14rem]',
  etapas: 'w-[6.5rem]',
  prazo: 'w-[7.25rem]',
}

// Colunas que somem quando a tabela fica estreita (container query do
// wrapper: vale a largura da tabela, não a da janela, então com o painel
// lateral aberto sobram as colunas principais).
const VISIBILIDADE = {
  conteiner: 'hidden @3xl:table-cell',
  documento: 'hidden @4xl:table-cell',
  transporte: 'hidden @[1150px]:table-cell',
}

const COLUNAS_QUE_SOMEM = Object.keys(VISIBILIDADE)

const TOM_TITULO = { danger: 'text-red-500', warn: 'text-yellow-500', brand: 'text-ink', neutral: 'text-ink', success: 'text-emerald-500' }

const celula = 'px-2.5 py-2 align-middle leading-snug'

// Duas linhas de texto na célula (a de baixo menor), cada uma cortada se não couber.
function DuasLinhas({ cima, baixo }) {
  if (!cima && !baixo) return <span className="text-slate-500">—</span>
  return (
    <>
      <span className="block truncate" title={cima || undefined}>{cima || '—'}</span>
      {baixo && <span className="block truncate text-[12px] text-slate-500" title={baixo}>{baixo}</span>}
    </>
  )
}

function CabecalhoColuna({ coluna, ordem, onOrdenar }) {
  const titulos = [coluna, coluna.segunda].filter(Boolean)
  const ativa = titulos.some((t) => t.id === ordem?.coluna)
  const Seta = ordem?.direcao === 'desc' ? ArrowDown : ArrowUp
  return (
    <th
      scope="col"
      aria-sort={ativa ? (ordem.direcao === 'desc' ? 'descending' : 'ascending') : 'none'}
      className={`sticky top-14 z-10 bg-navy-800 px-2.5 py-2 text-left text-[12px] font-semibold ${LARGURA[coluna.id] || ''} ${VISIBILIDADE[coluna.id] || ''}`}
    >
      {titulos.map((t, i) => (
        <Fragment key={t.id}>
          {i > 0 && <span className="mx-1 text-slate-500" aria-hidden="true">·</span>}
          <button
            type="button"
            onClick={() => onOrdenar(t.id)}
            className={`-mx-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-ink ${t.id === ordem?.coluna ? 'text-ink' : 'text-slate-400'}`}
          >
            {t.label}
            {t.id === ordem?.coluna && <Seta className="size-3" strokeWidth={2.6} aria-hidden="true" />}
          </button>
        </Fragment>
      ))}
    </th>
  )
}

// Quanto falta: barra fina + "feitas/total".
function Etapas({ feitas, total }) {
  if (!total) return <span className="text-slate-500">—</span>
  const completo = feitas === total
  return (
    <span className="flex items-center gap-2">
      <span className="h-1 w-10 shrink-0 overflow-hidden rounded-full bg-slate-500/15" aria-hidden="true">
        <span className={`block h-full rounded-full ${completo ? 'bg-emerald-500' : 'bg-slate-400'}`} style={{ width: `${(feitas / total) * 100}%` }} />
      </span>
      <span className="text-[12px] tabular-nums text-slate-400">{feitas}/{total}</span>
    </span>
  )
}

function Linha({ proc, linha, now, selecionado, marcado, foco, previa, onOpen, onMarcar, onFoco }) {
  // A prévia só abre com o mouse em cima: o Radix também abre no foco, e o foco
  // volta para a linha ao fechar a janela da ficha ou ao andar com as setas.
  const [aberta, setAberta] = useState(false)
  const mouseSobre = useRef(false)
  const Icon = linha.tipo === 'import' ? ImportIcon : ExportIcon
  const atrasado = linha.prazo !== null && linha.prazo < now
  const vazio = <span className="text-slate-500">—</span>
  const mover = (e, passo) => {
    e.preventDefault()
    const linhas = [...e.currentTarget.closest('tbody').querySelectorAll('tr[data-linha]')]
    const i = linhas.indexOf(e.currentTarget)
    const alvo = passo === 'inicio' ? linhas[0] : passo === 'fim' ? linhas.at(-1) : linhas[i + passo]
    alvo?.focus()
  }
  const aoTeclar = (e) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onOpen(linha.id)
    } else if (e.key === ' ') {
      e.preventDefault()
      onMarcar(linha.id)
    } else if (e.key === 'ArrowDown') mover(e, 1)
    else if (e.key === 'ArrowUp') mover(e, -1)
    else if (e.key === 'Home') mover(e, 'inicio')
    else if (e.key === 'End') mover(e, 'fim')
  }
  return (
    <HoverCard.Root
      openDelay={500}
      closeDelay={100}
      open={previa && !selecionado && aberta}
      onOpenChange={(o) => setAberta(o && mouseSobre.current)}
    >
    <HoverCard.Trigger asChild>
    <tr
      data-linha={linha.id}
      tabIndex={foco ? 0 : -1}
      aria-selected={marcado}
      aria-current={selecionado ? 'true' : undefined}
      onPointerEnter={(e) => {
        mouseSobre.current = e.pointerType === 'mouse'
      }}
      onPointerLeave={() => {
        mouseSobre.current = false
      }}
      onClick={() => onOpen(linha.id)}
      onFocus={(e) => e.target === e.currentTarget && onFoco(linha.id)}
      onKeyDown={aoTeclar}
      className={`cursor-pointer border-t border-slate-700/80 outline-none transition-colors hover:bg-navy-700/40 focus-visible:bg-navy-700/60 focus-visible:shadow-[inset_0_0_0_2px_rgb(var(--blue-500)/0.45)] ${selecionado ? 'bg-navy-700/60' : marcado ? 'bg-navy-700/30' : ''}`}
    >
      <td className="w-10 pl-3 pr-0 align-middle">
        <Checkbox label={`Selecionar ${linha.cliente || 'processo sem nome'}`} checked={marcado} onChange={() => onMarcar(linha.id)} />
      </td>
      <td className={`${celula} font-medium text-ink`}>
        <span className="flex items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-slate-500" strokeWidth={2.2} aria-label={linha.tipo === 'import' ? 'Importação' : 'Exportação'} />
          {/* A referência fica ao lado do nome e desce quando não cabe: o nome nunca perde espaço para ela. */}
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="line-clamp-2" title={linha.cliente || undefined}>{linha.cliente || <span className="font-normal text-slate-500">Sem nome</span>}</span>
            <Referencia proc={proc} className="max-w-full" />
          </span>
        </span>
      </td>
      <td className={`${celula} text-slate-400 ${VISIBILIDADE.documento}`}><DuasLinhas cima={linha.documento} baixo={linha.armador} /></td>
      <td className={`${celula} text-slate-400 ${VISIBILIDADE.conteiner}`} title={linha.conteiner || undefined}>{linha.conteiner ? <span className="line-clamp-2 font-mono text-[12px]">{linha.conteiner}</span> : vazio}</td>
      <td className={`${celula} text-slate-400 ${VISIBILIDADE.transporte}`}><DuasLinhas cima={linha.motorista} baixo={linha.placa} /></td>
      <td className={`${celula} whitespace-nowrap`}><Etapas feitas={linha.etapasFeitas} total={linha.etapasTotal} /></td>
      <td className={`${celula} font-medium ${TOM_TEXTO[linha.acao.tom]}`} title={linha.acao.texto}>
        {faltaSolicitarMaersk(proc) && <span className={`mb-1 block w-fit rounded-lg px-2 py-0.5 text-[12px] font-semibold ${FAIXA_MAERSK}`} title={TEXTO_MAERSK}>Solicitar na Maersk</span>}
        <span className="line-clamp-2">{linha.acao.texto}</span>
      </td>
      <td className={`${celula} whitespace-nowrap tabular-nums ${atrasado ? 'font-medium text-red-500' : 'text-slate-400'}`}>
        {linha.prazo !== null ? quandoRelativo(linha.prazo, now) : vazio}
      </td>
    </tr>
    </HoverCard.Trigger>
    <HoverCard.Portal>
      <HoverCard.Content
        side="bottom"
        align="start"
        alignOffset={48}
        sideOffset={4}
        collisionPadding={12}
        className="previa-card z-[70] w-80 rounded-card bg-navy-800 p-4 shadow-float ring-[0.5px] ring-black/10 dark:ring-white/15"
      >
        <ProcessoPrevia proc={proc} now={now} />
      </HoverCard.Content>
    </HoverCard.Portal>
    </HoverCard.Root>
  )
}

// LISTA EM TABELA (PC). Sem ordenação escolhida, as linhas ficam separadas por
// urgência como nos cartões; clicar num título ordena (asc → desc → volta).
export default function ProcessTable({ processes, now, onOpen, selecionadoId, selecionados, onAlternarSelecao, onSelecionarTodos, semGrupos }) {
  const [ordem, setOrdem] = useState(null) // { coluna, direcao } | null
  const [focoId, setFocoId] = useState(null)
  // Prévia só onde há mouse de verdade (não em tela de toque).
  const comMouse = useMediaQuery('(hover: hover)')

  const porId = useMemo(() => new Map(processes.map((p) => [p.id, linhaDaTabela(p, now)])), [processes, now])
  const procPorId = useMemo(() => new Map(processes.map((p) => [p.id, p])), [processes])
  const todas = processes.map((p) => porId.get(p.id))

  const ordenar = (coluna) =>
    setOrdem((o) => (o?.coluna !== coluna ? { coluna, direcao: 'asc' } : o.direcao === 'asc' ? { coluna, direcao: 'desc' } : null))

  let blocos
  if (ordem) blocos = [{ id: 'todos', itens: ordenarLinhas(todas, ordem.coluna, ordem.direcao) }]
  else if (semGrupos) blocos = [{ id: 'todos', itens: todas }]
  else blocos = agruparPorUrgencia(processes, now).map((g) => ({ ...g, itens: g.itens.map((p) => porId.get(p.id)) }))

  const primeiro = blocos[0]?.itens[0]?.id
  const todosMarcados = todas.length > 0 && todas.every((l) => selecionados.has(l.id))

  return (
    <div className="@container card">
      <table className="w-full table-fixed border-collapse text-[13px]">
        <thead>
          <tr>
            <th scope="col" className="sticky top-14 z-10 w-10 rounded-tl-card bg-navy-800 pl-3 pr-0 py-2 text-left">
              <Checkbox label="Selecionar todos" checked={todosMarcados} onChange={() => onSelecionarTodos(!todosMarcados, todas.map((l) => l.id))} />
            </th>
            {COLUNAS.map((c) => (
              <CabecalhoColuna key={c.id} coluna={c} ordem={ordem} onOrdenar={ordenar} />
            ))}
          </tr>
        </thead>
        <tbody className="[&_tr:last-child_td:first-child]:rounded-bl-card [&_tr:last-child_td:last-child]:rounded-br-card">
          {blocos.map((bloco) => (
            <Fragment key={bloco.id}>
              {bloco.label && (
                <tr className="border-t border-slate-700/80">
                  {/* Ocupa as colunas sempre visíveis; as que somem têm célula própria,
                      senão a tabela contaria colunas que não existem nesta largura. */}
                  <th scope="rowgroup" colSpan={COLUNAS.length + 1 - COLUNAS_QUE_SOMEM.length} className="bg-navy-700/30 px-4 py-1.5 text-left">
                    <span className={`font-display text-[13px] font-semibold ${TOM_TITULO[bloco.tom]}`}>{bloco.label}</span>
                    <span className="ml-2 text-[12px] font-medium tabular-nums text-slate-500">{bloco.itens.length}</span>
                  </th>
                  {COLUNAS_QUE_SOMEM.map((id) => (
                    <td key={id} className={`bg-navy-700/30 ${VISIBILIDADE[id]}`} />
                  ))}
                </tr>
              )}
              {bloco.itens.map((linha) => (
                <Linha
                  key={linha.id}
                  proc={procPorId.get(linha.id)}
                  linha={linha}
                  now={now}
                  selecionado={linha.id === selecionadoId}
                  marcado={selecionados.has(linha.id)}
                  foco={(focoId && porId.has(focoId) ? focoId : primeiro) === linha.id}
                  previa={comMouse}
                  onOpen={onOpen}
                  onMarcar={onAlternarSelecao}
                  onFoco={setFocoId}
                />
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
