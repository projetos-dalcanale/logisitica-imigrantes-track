// FICHA DO PROCESSO EM PDF, com a identidade da empresa: faixa vermelha com
// o cliente e um bloco por contêiner, com os dados à esquerda e as etapas à
// direita (com o horário em que cada uma foi marcada). Montada como HTML e impressa
// pelo navegador ("Salvar como PDF"). Todo texto digitado é escapado.
import { EMPRESA, PRODUTO } from '../marca'
import { ordenarContainers } from './etapas'
import { chaveEtapa, ehCargaSolta, etapaExportFeita, etapaFeita, exportSteps, identificacaoUnidade, formatarDataHora, linhasDePlacas, stepsChecklistImport, terminaisDeDevolucao, terminalDevolucao, transportePorContainer } from './processos'

export const escapeHtml = (valor) =>
  valor === null || valor === undefined
    ? ''
    : String(valor).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const dataOuVazio = (valor) => (valor ? formatarDataHora(valor) : '')

// Etapas de um contêiner no mesmo formato para importação e exportação.
export const etapasDoContainer = (proc, ct) => {
  if (proc.type === 'import') {
    return stepsChecklistImport(proc).map((step) => {
      const chave = chaveEtapa(step)
      return {
        label: step.label,
        feito: etapaFeita(ct, step),
        concluidoEm: dataOuVazio(ct.checklist?.[`${chave}_em`]),
        agendado: step.type === 'datetime' ? dataOuVazio(ct.checklist?.[step.id]) : '',
      }
    })
  }
  return exportSteps.map((step) => ({
    label: step.label + (step.terminal && ct[step.terminal] ? ` · ${ct[step.terminal]}` : ''),
    feito: etapaExportFeita(ct, step),
    concluidoEm: dataOuVazio(ct[`${step.check}Em`]),
    agendado: dataOuVazio(ct[step.id]),
  }))
}

const CAMINHAO =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>'

const ESTILO = `
  .pf { font-family: -apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", Arial, sans-serif; color: #1d1d1f; font-size: 12px; line-height: 1.4; }
  .pf * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .pf-topo { display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 12px; color: #fff; background: #ce111e; }
  .pf-topo svg { flex: none; }
  .pf-topo h1 { margin: 0; font-size: 21px; font-weight: 700; line-height: 1.2; letter-spacing: -.02em; word-break: break-word; }
  .pf-topo p { margin: 1px 0 0; }
  .pf-topo-dir { margin-left: auto; flex: none; text-align: right; font-size: 11px; }
  .pf-topo-dir b { display: block; font-size: 12px; }
  .pf-dados { display: grid; grid-template-columns: 1fr 1fr; gap: 0 36px; margin: 16px 4px 0; }
  .pf-linha { display: flex; justify-content: space-between; gap: 14px; padding: 7px 0; border-bottom: 1px solid #ececf0; }
  .pf-linha span { flex: none; color: #6e6e73; }
  .pf-linha b { font-weight: 600; text-align: right; min-width: 0; overflow-wrap: anywhere; }
  .pf-linha .pf-vago { color: #86868b; font-weight: 400; }
  .pf-obs { margin: 14px 4px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .pf-obs span { color: #6e6e73; }
  .pf-ct { margin-top: 20px; border: 1px solid #e0e0e5; border-radius: 12px; overflow: hidden; break-inside: avoid; }
  .pf-ct-topo { display: flex; align-items: baseline; gap: 8px; padding: 11px 16px; background: #f5f5f7; }
  .pf-ct-topo b { font-size: 15px; }
  .pf-ct-topo span { color: #6e6e73; min-width: 0; overflow-wrap: anywhere; }
  .pf-ct-topo em { flex: none; margin-left: auto; font-style: normal; font-weight: 600; }
  .pf-cols { display: grid; grid-template-columns: 42% 58%; }
  .pf-cols > div { padding: 10px 16px 14px; }
  .pf-cols > div + div { border-left: 1px solid #ececf0; }
  .pf-sec { margin: 2px 0 4px; font-weight: 600; }
  .pf-linha + .pf-sec { margin-top: 12px; }
  .pf-linha:has(+ .pf-sec), .pf-cols .pf-linha:last-child { border-bottom: 0; }
  .pf-etapa { display: flex; align-items: center; gap: 9px; padding: 4px 0; color: #6e6e73; }
  .pf-bola { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid #c7c7cc; flex: none; display: flex; align-items: center; justify-content: center; }
  .pf-nome { flex: 1; }
  .pf-quando { flex: none; font-size: 11px; white-space: nowrap; }
  .pf-etapa.feito .pf-nome, .pf-etapa.agendado .pf-nome { color: #1d1d1f; font-weight: 500; }
  .pf-etapa.feito .pf-bola { background: #248a3d; border-color: #248a3d; }
  .pf-etapa.feito .pf-quando { color: #1f7a35; }
  .pf-etapa.agendado .pf-bola { border-color: #1d1d1f; }
  .pf-vazio { margin: 20px 4px 0; color: #6e6e73; }
  .pf-rodape { margin: 20px 4px 0; font-size: 10px; color: #6e6e73; }
`

const A_DEFINIR = 'A definir'

// Linha "rótulo / valor". Campo vazio não vira linha.
const linhas = (pares) =>
  pares
    .filter(([, valor]) => valor)
    .map(([rotulo, valor]) => `<div class="pf-linha"><span>${escapeHtml(rotulo)}</span><b${valor === A_DEFINIR ? ' class="pf-vago"' : ''}>${escapeHtml(valor)}</b></div>`)
    .join('')

const secao = (titulo, pares) => {
  const html = linhas(pares)
  return html ? `<div class="pf-sec">${titulo}</div>${html}` : ''
}

const CHECK = '<svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>'

const etapaHtml = (e) => {
  const classe = e.feito ? ' feito' : e.agendado ? ' agendado' : ''
  const quando = e.feito ? e.concluidoEm : e.agendado && `Agendado ${e.agendado}`
  return `<div class="pf-etapa${classe}"><span class="pf-bola">${e.feito ? CHECK : ''}</span><span class="pf-nome">${escapeHtml(e.label)}</span><span class="pf-quando">${escapeHtml(quando)}</span></div>`
}

const tituloDoProcesso = (proc) => (proc.type === 'import' ? proc.importador : proc.exportador) || 'Sem nome'

const documentoDoProcesso = (proc) => {
  if (proc.type !== 'import') return ['Booking', proc.booking]
  return proc.documentoNumero ? [proc.documentoTipo || 'Documento', proc.documentoNumero] : ['Documento', proc.documento]
}

// Nome sugerido ao salvar o PDF: "Cliente - DTA 26-0012345".
export const nomeDoPdf = (proc) => {
  const [rotulo, numero] = documentoDoProcesso(proc)
  const documento = numero && (rotulo === 'Documento' ? numero : `${rotulo} ${numero}`)
  return [tituloDoProcesso(proc), documento].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '-')
}

// O que falta no transporte aparece como "A definir"; no arquivado não há mais o que definir.
const linhasDeTransporte = (proc, t) => {
  const vago = proc.status === 'archived' ? '' : A_DEFINIR
  return [['Motorista', t.motorista || vago], ...linhasDePlacas(t).map(([rotulo, valor]) => [rotulo, valor || (rotulo === 'Placa cavalo' || rotulo === 'Placa truck' ? vago : '')])]
}

export const montarHtmlProcesso = (proc, agora = new Date()) => {
  const isImport = proc.type === 'import'
  const solta = ehCargaSolta(proc)
  const devolve = isImport && !solta && proc.finalizacaoVazio !== 'baixa'
  const transporte = transportePorContainer(proc)
  const gravados = proc.containers || []
  // Blocos na ordem das datas de agendamento; o transporte é buscado pelo contêiner (não pela posição).
  const cts = ordenarContainers(proc)
  const multi = cts.length > 1
  const titulo = tituloDoProcesso(proc)

  const dados = isImport
    ? [documentoDoProcesso(proc), ['Armador', proc.armador], ['Terminal de carregamento', proc.termCarga]]
    : [documentoDoProcesso(proc), ['Armador', proc.armador], ['Navio', proc.navio], ['Referência', proc.referencia]]
  if (isImport && !solta) {
    const terminal = !multi && terminaisDeDevolucao(proc)[0]
    dados.push(['Destino do contêiner', devolve ? `Devolução${terminal ? ` · ${terminal}` : ''}` : 'Baixa (sem devolução)'])
  }
  if (!cts.length) dados.push(...linhasDeTransporte(proc, transporte[0]))

  const blocos = cts.map((ct, i) => {
    const etapas = etapasDoContainer(proc, ct)
    const feitas = etapas.filter((e) => e.feito).length
    const info = isImport
      ? secao('Devolução', devolve && multi ? [['Terminal de devolução', terminalDevolucao(proc, ct)]] : [])
      : secao('Contêiner', [['Tara', ct.tara], ['Lacre', ct.lacre], ['Deadline Draft', dataOuVazio(ct.deadlineDraft)], ['Deadline Carga', dataOuVazio(ct.deadlineCarga)]])
    const nome = solta ? 'Carga solta' : ct.numero || `Contêiner ${i + 1}`
    const detalhe = solta ? identificacaoUnidade(proc) : [!ct.numero && 'Sem número', ct.tipo].filter(Boolean).join(' · ')
    return `<div class="pf-ct">
      <div class="pf-ct-topo"><b>${escapeHtml(nome)}</b><span>${escapeHtml(detalhe)}</span><em>${feitas} de ${etapas.length} etapas</em></div>
      <div class="pf-cols">
        <div>${secao('Transporte', linhasDeTransporte(proc, transporte[gravados.indexOf(ct)]))}${info}</div>
        <div><div class="pf-sec">Andamento</div>${etapas.map(etapaHtml).join('')}</div>
      </div>
    </div>`
  })

  const sub = [
    isImport ? 'Importação' : 'Exportação',
    solta ? 'Carga solta' : `${cts.length} ${cts.length === 1 ? 'contêiner' : 'contêineres'}`,
    proc.status === 'archived' && 'Arquivado',
  ].filter(Boolean)

  return `<style>${ESTILO}</style>
  <div class="pf">
    <div class="pf-topo">
      ${CAMINHAO}
      <div><h1>${escapeHtml(titulo)}</h1><p>${sub.join(' · ')}</p></div>
      <div class="pf-topo-dir"><b>${escapeHtml(EMPRESA)}</b>Gerado em ${formatarDataHora(agora)}</div>
    </div>
    <div class="pf-dados">${linhas(dados)}</div>
    ${proc.observacoes?.trim() ? `<div class="pf-obs"><span>Observações: </span>${escapeHtml(proc.observacoes.trim())}</div>` : ''}
    ${blocos.join('') || '<p class="pf-vazio">Nenhum contêiner neste processo.</p>'}
    <div class="pf-rodape">${escapeHtml(EMPRESA)} · ${PRODUTO}</div>
  </div>`
}
