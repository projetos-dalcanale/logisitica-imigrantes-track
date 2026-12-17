import { useEffect, useMemo, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { Check, ChevronDown, ChevronRight, Copy, Download, Image as ImageIcon, Plus, Search, Type } from 'lucide-react'
import { ExportIcon, ImportIcon } from './ui/icons'
import { useToast } from '../contexts/ToastContext'
import { filtroDaLista } from '../lib/busca'
import { camposDeBusca } from '../lib/processos'
import { processosRecentes } from '../lib/recentes'
import { comContainers, dadosDoProcesso, montarStatus, rotuloContainer } from '../lib/status'
import { agendamentosDosContainers, caixasDePrevisao, dadosDosContainers, desenharStatus, filtrosDeAgendamento, gradeDeAgendamentos, htmlDaImagem, imagemDoCanvas, imagemReduzida, opcoesDeStatus, rotuloDaUnidade, trocarProcesso } from '../lib/statusImagem'
import Button from './ui/Button'
import EmptyState from './ui/EmptyState'
import Referencia from './ui/Referencia'
import Segmented from './ui/Segmented'

const RASCUNHO = 'logitrack-status-rascunho'
const FRASES_DETALHES = ['Previsão de entrega às __h.', 'Previsão de chegada ao terminal às __h.', 'Motorista: __.']

const lerRascunho = () => {
  try {
    return JSON.parse(localStorage.getItem(RASCUNHO) || '{}')
  } catch {
    return {}
  }
}

// Plano B para copiar quando o navegador bloqueia a área de transferência
// moderna: seleciona um elemento escondido e usa o "copiar" clássico, que
// também leva a formatação.
const copiarPorSelecao = ({ html, texto }) => {
  const el = document.createElement(html ? 'div' : 'textarea')
  el.className = 'fixed -left-[9999px] top-0'
  if (html) {
    el.contentEditable = 'true'
    el.innerHTML = html
  } else {
    el.value = texto
  }
  document.body.appendChild(el)
  const selecao = window.getSelection()
  if (html) {
    const faixa = document.createRange()
    faixa.selectNodeContents(el)
    selecao.removeAllRanges()
    selecao.addRange(faixa)
  } else {
    el.select()
  }
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  selecao.removeAllRanges()
  el.remove()
  return ok
}

const resumoDoc = (proc) => {
  const { documento, containers } = dadosDoProcesso(proc)
  return [documento && `${documento.rotulo} ${documento.numero}`, containers.join(', ')].filter(Boolean).join(' · ')
}

// Uma linha de processo: ícone do tipo, cliente e documento/contêineres.
function ResumoProcesso({ proc }) {
  const Icon = proc.type === 'import' ? ImportIcon : ExportIcon
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-500/10 text-ink">
        <Icon className="size-4" strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-ink">{dadosDoProcesso(proc).cliente || 'Sem nome'}</span>
          <Referencia proc={proc} />
        </span>
        <span className="block truncate text-xs text-slate-500">{resumoDoc(proc) || '—'}</span>
      </span>
    </>
  )
}

// Tela sem processo: os últimos criados, a um clique.
function ProcessosRecentes({ processos, onEscolher }) {
  return (
    <div className="card overflow-hidden">
      <div className="px-5 pb-3 pt-5">
        <h3 className="text-[15px] font-semibold text-ink">Comece por um processo recente</h3>
        <p className="mt-0.5 text-[13px] text-slate-500">Ou procure qualquer outro no campo “Processo”. A imagem aparece aqui.</p>
      </div>
      <div className="divide-y divide-slate-700/80 border-t border-slate-700/80">
        {processos.map((p) => (
          <button key={p.id} type="button" onClick={() => onEscolher(p.id)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-navy-700/40">
            <ResumoProcesso proc={p} />
            <ChevronRight className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}

// Processo escolhido, situação ainda não: a imagem deste processo, apagada, só
// para mostrar como vai ficar (não dá para copiar).
function Amostra({ proc, opcao, fontesProntas }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) desenharStatus(ref.current, { proc, titulo: opcao.titulo, detalhes: '', etapa: opcao.etapa, tabela: !!opcao.tabela, grade: null, destaque: [] })
  }, [proc, opcao, fontesProntas])
  return (
    <div className="relative rounded-card bg-navy-700/40 p-3 sm:p-4">
      <canvas ref={ref} aria-hidden="true" className="mx-auto block h-auto w-full max-w-[720px] opacity-30" />
      <p className="absolute inset-x-0 top-1/2 mx-auto w-max max-w-[90%] -translate-y-1/2 rounded-full bg-navy-800 px-4 py-2 text-center text-sm font-medium text-ink shadow-lift">
        Escolha a situação para montar a imagem
      </p>
    </div>
  )
}

// Seleção do processo com busca por cliente, documento ou contêiner.
function EscolherProcesso({ processos, valor, onChange }) {
  const [aberto, setAberto] = useState(false)
  const atual = processos.find((p) => p.id === valor)
  return (
    <Popover.Root open={aberto} onOpenChange={setAberto}>
      <Popover.Trigger asChild>
        <button type="button" className="field flex min-h-12 items-center justify-between gap-3 text-left">
          {atual ? (
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-medium text-ink">{dadosDoProcesso(atual).cliente || 'Sem nome'}</span>
                <Referencia proc={atual} />
              </span>
              <span className="block truncate text-[13px] text-slate-400">{resumoDoc(atual) || '—'}</span>
            </span>
          ) : (
            <span className="text-slate-500">Selecione o processo</span>
          )}
          <ChevronDown className={`size-4 shrink-0 text-slate-500 transition-transform ${aberto ? 'rotate-180' : ''}`} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-[70] w-[var(--radix-popover-trigger-width)] min-w-[280px] overflow-hidden rounded-xl bg-navy-800 shadow-lift ring-[0.5px] ring-black/5 dark:ring-white/10 data-[state=open]:animate-[pop-in_.14s_ease-out]"
        >
          <Command loop filter={filtroDaLista}>
            <div className="flex items-center gap-2 border-b border-slate-700/70 px-3">
              <Search className="size-4 text-slate-500" />
              <Command.Input placeholder="Cliente, DTA/DI/DUIMP, booking ou contêiner…" className="h-10 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-500" />
            </div>
            <Command.List className="custom-scrollbar max-h-72 overflow-y-auto p-1.5">
              <Command.Empty className="py-6 text-center text-sm text-slate-500">Nenhum processo encontrado.</Command.Empty>
              {processos.map((p) => (
                <Command.Item
                  key={p.id}
                  value={p.id}
                  keywords={camposDeBusca(p)}
                  onSelect={() => {
                    onChange(p.id)
                    setAberto(false)
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5"
                >
                  <ResumoProcesso proc={p} />
                  {p.id === valor && <Check className="size-4 shrink-0 text-ink" strokeWidth={2.6} />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}


// STATUS PARA CLIENTES: escolhe o processo e a situação e gera uma imagem
// nas cores da empresa (com barra de progresso e os dados do processo) para
// copiar e colar no e-mail do cliente. O rascunho fica salvo neste
// navegador. Vindo do botão "Status" da ficha, a tela é recriada (key) já
// com aquele processo.
export default function StatusClientes({ processes, loading, procInicial, onTrocarProcesso }) {
  const showToast = useToast()
  const detalhesRef = useRef(null)
  const canvasRef = useRef(null)
  const ativos = processes
    .filter((p) => p.status === 'active' || p.id === procInicial)
    .sort((a, b) => dadosDoProcesso(a).cliente.localeCompare(dadosDoProcesso(b).cliente, 'pt-BR'))

  const [rascunho] = useState(() => {
    const salvo = lerRascunho()
    return procInicial ? trocarProcesso(salvo, procInicial, processes.find((p) => p.id === procInicial)) : salvo
  })
  const [procId, setProcId] = useState(() => rascunho.procId || '')
  const [statusId, setStatusId] = useState(() => rascunho.statusId || '')
  const [titulo, setTitulo] = useState(() => rascunho.titulo || '')
  const [detalhes, setDetalhes] = useState(() => rascunho.detalhes || '')
  const [filtroAgend, setFiltroAgend] = useState(() => rascunho.filtroAgend || 'ambos')
  // Contêineres de que o status fala (ids). null = todos; só importa com 2 ou mais.
  const [ctIds, setCtIds] = useState(() => (Array.isArray(rascunho.ctIds) ? rascunho.ctIds : null))
  // Previsões do navio digitadas (texto livre: "18/11 às 08:00").
  const [gate, setGate] = useState(() => rascunho.gate || '')
  const [deadline, setDeadline] = useState(() => rascunho.deadline || '')
  const [fontesProntas, setFontesProntas] = useState(false)

  const procCompleto = ativos.find((p) => p.id === procId)
  const todosIds = (procCompleto?.containers || []).map((c) => c.id)
  const multi = todosIds.length > 1
  // Só os ids que ainda existem; sem nenhum (ex.: contêiner removido) vale "todos".
  const marcadosValidos = multi && ctIds ? todosIds.filter((id) => ctIds.includes(id)) : todosIds
  const escolhidos = marcadosValidos.length ? marcadosValidos : todosIds
  const chaveEscolhidos = escolhidos.join('|')
  // O processo "como o status o vê": só os contêineres escolhidos. Tudo abaixo (imagem, tabelas, texto) usa este.
  const proc = useMemo(
    () => (multi ? comContainers(procCompleto, escolhidos) : procCompleto),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `escolhidos` vem de `chaveEscolhidos`
    [procCompleto, multi, chaveEscolhidos]
  )
  const alternarContainer = (id) =>
    setCtIds(escolhidos.includes(id) ? (escolhidos.length > 1 ? escolhidos.filter((x) => x !== id) : escolhidos) : [...escolhidos, id])
  const opcoes = proc ? opcoesDeStatus(proc) : []
  const opcao = opcoes.find((o) => o.id === statusId) || null
  // "Status dos agendamentos": cheios, vazios ou os dois. Se a escolha guardada não existe
  // para este processo (ex.: Vazios numa baixa), vale a última opção (Os dois, ou Cheios).
  const filtros = proc ? filtrosDeAgendamento(proc) : []
  const filtro = filtros.some((f) => f.value === filtroAgend) ? filtroAgend : filtros.at(-1)?.value || 'cheios'
  const caixasDestaque = useMemo(() => (opcao?.previsoes && proc ? caixasDePrevisao(proc, { gate, deadline }) : []), [opcao, proc, gate, deadline])

  useEffect(() => {
    try {
      localStorage.setItem(RASCUNHO, JSON.stringify({ procId, statusId, titulo, detalhes, filtroAgend, ctIds, gate, deadline }))
    } catch { /* navegador sem localStorage */ }
  }, [procId, statusId, titulo, detalhes, filtroAgend, ctIds, gate, deadline])

  // A imagem usa a fonte do app; espera ela carregar antes de desenhar.
  useEffect(() => {
    let vivo = true
    Promise.all([document.fonts.load('700 28px "Inter Variable"'), document.fonts.load('400 16px "Inter Variable"')])
      .catch(() => {})
      .finally(() => vivo && setFontesProntas(true))
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    if (!proc || !opcao || !canvasRef.current) return
    desenharStatus(canvasRef.current, {
      proc,
      titulo: titulo.trim() || opcao.titulo,
      detalhes: detalhes.trim(),
      etapa: opcao.etapa,
      tabela: !!opcao.tabela,
      grade: opcao.agendamentos ? gradeDeAgendamentos(proc, filtro) : null,
      destaque: caixasDestaque,
    })
  }, [proc, opcao, titulo, detalhes, filtro, caixasDestaque, fontesProntas])

  // Situações com texto pronto (ex.: Dados do contêiner) preenchem os
  // detalhes; ao sair delas, o texto pronto que não foi mexido é limpo.
  const escolherStatus = (o) => {
    const anterior = opcoes.find((x) => x.id === statusId)
    setStatusId(o.id)
    setTitulo(o.titulo)
    if (o.detalhes) setDetalhes(o.detalhes)
    else if (anterior?.detalhes && detalhes.trim() === anterior.detalhes) setDetalhes('')
  }

  const escolherProcesso = (id) => {
    if (id === procId) return
    const novo = trocarProcesso({ procId, statusId }, id, ativos.find((p) => p.id === id))
    setProcId(novo.procId)
    setStatusId(novo.statusId)
    setTitulo(novo.titulo)
    setDetalhes(novo.detalhes)
    setCtIds(novo.ctIds)
    setGate(novo.gate)
    setDeadline(novo.deadline)
    onTrocarProcesso?.()
  }

  // Acrescenta a frase numa linha nova e seleciona o "__" para completar.
  const inserirFrase = (frase) => {
    const base = detalhes.trimEnd()
    const novo = `${base}${base ? '\n' : ''}${frase}`
    setDetalhes(novo)
    requestAnimationFrame(() => {
      const el = detalhesRef.current
      if (!el) return
      el.focus()
      const i = novo.lastIndexOf('__')
      if (i >= base.length) el.setSelectionRange(i, i + 2)
    })
  }

  const textoParaEmail = () => {
    let tabela = ''
    if (opcao.tabela) {
      tabela = dadosDosContainers(proc).map((c) => `Contêiner ${c.numero} · Tara: ${c.tara} · Lacre: ${c.lacre}`).join('\n')
    } else if (opcao.agendamentos) {
      const { colunas, linhas } = agendamentosDosContainers(proc, filtro)
      tabela = linhas.map((l) => [`${rotuloDaUnidade(proc)} ${l.numero}`, ...colunas.map((c, k) => `${c.rotulo}: ${l.valores[k]}`)].join(' · ')).join('\n')
    } else if (caixasDestaque.length) {
      tabela = caixasDestaque.map(([r, v]) => `${r}: ${v}`).join('\n')
    }
    return montarStatus(proc, [titulo.trim() || opcao.titulo, detalhes.trim(), tabela].filter(Boolean).join('\n\n'))
  }

  const copiarImagem = async () => {
    const canvas = canvasRef.current
    // Vai como HTML (imagem nítida com a largura travada) e, para quem só
    // aceita imagem, uma versão já no tamanho do e-mail.
    const html = htmlDaImagem(canvas, `Status: ${titulo || opcao.titulo}`)
    try {
      // Os Blobs vão como promessa para o navegador manter a permissão do clique.
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'image/png': imagemReduzida(canvas),
        }),
      ])
      showToast('Imagem copiada. É só colar no e-mail.')
    } catch {
      if (copiarPorSelecao({ html })) showToast('Imagem copiada. É só colar no e-mail.')
      else showToast('Não foi possível copiar. Use “Baixar imagem” e anexe no e-mail.', 'error')
    }
  }

  // Alguns Outlooks descartam a versão em HTML e não colam nada; para eles
  // vai só a imagem, já reduzida para a largura do e-mail.
  const copiarSoImagem = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagemReduzida(canvasRef.current) })])
      showToast('Imagem copiada. É só colar no e-mail.')
    } catch {
      showToast('Não foi possível copiar. Use “Baixar imagem” e anexe no e-mail.', 'error')
    }
  }

  const baixarImagem = async () => {
    const blob = await imagemDoCanvas(canvasRef.current)
    const url = URL.createObjectURL(blob)
    const nome = `status-${dadosDoProcesso(proc).cliente || 'processo'}`.normalize('NFD').replace(/[^\w-]+/g, '-').toLowerCase()
    const a = document.createElement('a')
    a.href = url
    a.download = `${nome}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const copiarTexto = async (texto, aviso) => {
    try {
      await navigator.clipboard.writeText(texto)
      showToast(aviso)
    } catch {
      if (copiarPorSelecao({ texto })) showToast(aviso)
      else showToast('Não foi possível copiar.', 'error')
    }
  }

  if (!loading && ativos.length === 0) {
    return <EmptyState title="Nenhum processo em andamento" description="Os processos ativos aparecem aqui para enviar o status ao cliente." />
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="min-w-0 space-y-5">
        <div>
          <label className="label">Processo</label>
          <EscolherProcesso processos={ativos} valor={procId} onChange={escolherProcesso} />
        </div>

        {multi && (
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <label className="label !mb-0">Contêineres do status</label>
              {escolhidos.length < todosIds.length && (
                <button type="button" className="text-[13px] font-medium text-slate-400 hover:text-ink" onClick={() => setCtIds(null)}>
                  Marcar todos
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Contêineres do status">
              {procCompleto.containers.map((ct) => {
                const marcado = escolhidos.includes(ct.id)
                return (
                  <button
                    key={ct.id}
                    type="button"
                    role="checkbox"
                    aria-checked={marcado}
                    onClick={() => alternarContainer(ct.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${marcado ? 'bg-ink text-navy-800 shadow-sm' : 'bg-navy-700/70 text-slate-300 hover:bg-navy-700 hover:text-ink'}`}
                  >
                    {marcado && <Check className="size-3.5" strokeWidth={2.8} aria-hidden="true" />}
                    {rotuloContainer(ct) || 'Sem número'}
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">Marque só os contêineres de que vai falar (pelo menos um).</p>
          </div>
        )}

        {proc && (
          <div>
            <label className="label">Situação</label>
            <div className="flex flex-wrap gap-1.5">
              {opcoes.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => escolherStatus(o)}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${o.id === statusId ? 'bg-ink text-navy-800 shadow-sm' : 'bg-navy-700/70 text-slate-300 hover:bg-navy-700 hover:text-ink'}`}
                >
                  {o.id === 'outro' ? 'Outro' : o.titulo}
                </button>
              ))}
            </div>
          </div>
        )}

        {opcao?.agendamentos && filtros.length > 1 && (
          <div>
            <label className="label">Incluir</label>
            <Segmented size="sm" className="max-w-xs" options={filtros} value={filtro} onChange={setFiltroAgend} />
          </div>
        )}

        {opcao?.previsoes && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="status-gate" className="label">Abertura do gate</label>
              <input id="status-gate" type="text" value={gate} maxLength={60} onChange={(e) => setGate(e.target.value)} placeholder="Ex.: 18/11 às 08:00" className="field" />
            </div>
            <div>
              <label htmlFor="status-deadline" className="label">Deadline</label>
              <input id="status-deadline" type="text" value={deadline} maxLength={60} onChange={(e) => setDeadline(e.target.value)} placeholder="Ex.: 21/11 às 17:00" className="field" />
            </div>
          </div>
        )}

        {opcao && (
          <>
            <div>
              <label htmlFor="status-titulo" className="label">Título</label>
              <input id="status-titulo" type="text" value={titulo} maxLength={80} onChange={(e) => setTitulo(e.target.value)} placeholder={opcao.titulo} className="field" />
            </div>
            <div>
              <label htmlFor="status-detalhes" className="label">Detalhes (opcional)</label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {FRASES_DETALHES.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => inserirFrase(f)}
                    className="inline-flex items-center gap-1 rounded-full bg-navy-700/70 px-2.5 py-1 text-[13px] text-slate-300 transition-colors hover:bg-navy-700 hover:text-ink"
                  >
                    <Plus className="size-3" strokeWidth={2.6} />
                    {f.replace(/ (às )?__h?\.?$/, '').replace(/:$/, '')}
                  </button>
                ))}
              </div>
              <textarea
                id="status-detalhes"
                ref={detalhesRef}
                value={detalhes}
                onChange={(e) => setDetalhes(e.target.value)}
                rows={4}
                maxLength={600}
                placeholder="Ex.: Carregamento liberado e veículo em rota, com previsão de entrega às 15h."
                className="field resize-y leading-relaxed"
              />
            </div>
          </>
        )}
      </section>

      <section className="min-w-0">
        <label className="label">Imagem para o e-mail</label>
        {opcao ? (
          <>
            <div className="rounded-card bg-navy-700/40 p-3 sm:p-4">
              <canvas ref={canvasRef} className="mx-auto block h-auto w-full max-w-[720px]" role="img" aria-label={`Status: ${titulo || opcao.titulo}`} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="lg" icon={Copy} onClick={copiarImagem} className="flex-1">Copiar imagem</Button>
              <Button size="lg" variant="gray" icon={Download} onClick={baixarImagem}>Baixar</Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Button variant="plain" size="sm" icon={ImageIcon} className="px-0" onClick={copiarSoImagem} title="Use se o Outlook não colar nada com “Copiar imagem”">Copiar só imagem</Button>
              <Button variant="plain" size="sm" icon={Copy} className="px-0" onClick={() => copiarTexto(textoParaEmail().assunto, 'Assunto copiado.')}>Copiar assunto</Button>
              <Button variant="plain" size="sm" icon={Type} className="px-0" onClick={() => copiarTexto(textoParaEmail().texto, 'Texto copiado.')}>Copiar como texto</Button>
            </div>
          </>
        ) : proc ? (
          <Amostra proc={proc} opcao={opcoes[0]} fontesProntas={fontesProntas} />
        ) : (
          !loading && <ProcessosRecentes processos={processosRecentes(ativos, 6)} onEscolher={escolherProcesso} />
        )}
      </section>
    </div>
  )
}
