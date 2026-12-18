import { combina } from './busca'

// Regras de negócio dos processos, sem nada de tela — reaproveitadas pelos
// cards, pelo modal de detalhes, pelo resumo e pela exportação.

// CHECKLIST DE IMPORTAÇÃO (nesta ordem exata). Nas etapas "datetime" a data
// é só o agendamento (informativo) e o check "<id>_check" marca que o
// carregamento/devolução aconteceu de fato.
export const importChecklistSteps = [
  { id: 'ag_carga', label: 'Carregamento concluído', type: 'datetime' },
  { id: 'gerar_cte', label: 'Gerar CTe', type: 'checkbox' },
  { id: 'gerar_ciot', label: 'Gerar CIOT', type: 'checkbox' },
  { id: 'gerar_mdfe', label: 'Gerar MDFE', type: 'checkbox' },
  { id: 'encerrar_mdfe', label: 'Encerrar MDFE', type: 'checkbox' },
  { id: 'carga_entregue', label: 'Carga entregue', type: 'checkbox', so: 'baixa' },
  { id: 'ag_vazio', label: 'Devolução concluída', type: 'datetime', so: 'devolucao' },
]

// CARGA SOLTA (só importação): em vez de contêiner, uma carga descrita em
// texto (`proc.carga`, ex.: "104 caixas"). Por dentro continua com uma
// unidade em `containers`, que guarda o checklist, e segue as etapas da
// baixa (não há contêiner para devolver).
export const MODALIDADES = [
  { value: 'conteiner', label: 'Contêiner' },
  { value: 'solta', label: 'Carga solta' },
]
export const ehCargaSolta = (proc) => proc?.type === 'import' && proc?.modalidade === 'solta'

// Como a unidade aparece nas listas: número do contêiner ou a descrição da
// carga (sem descrição, só "Carga solta").
export const identificacaoUnidade = (proc, ct) =>
  ehCargaSolta(proc) ? (proc.carga || '').trim() || 'Carga solta' : (ct?.numero || '').trim()

// "Baixa de Contêiner" (sem devolução) não tem a etapa de devolução do vazio,
// mas tem a de carga entregue; a devolução é o contrário. Carga solta segue a
// baixa. Processos antigos sem finalizacaoVazio contam como "devolucao".
export const stepsChecklistImport = (proc) => {
  const finalizacao = proc?.finalizacaoVazio === 'baixa' || ehCargaSolta(proc) ? 'baixa' : 'devolucao'
  return importChecklistSteps.filter((step) => !step.so || step.so === finalizacao)
}

// Campo do checklist que marca a etapa como feita.
export const chaveEtapa = (step) => (step.type === 'checkbox' ? step.id : `${step.id}_check`)

// Contêineres de baixa de antes da etapa "Carga entregue" não têm o campo:
// para eles, MDFE encerrado conta como carga entregue.
const cargaEntregueAntiga = (checklist) => !('carga_entregue' in checklist) && checklist.encerrar_mdfe === 'true'

// Uma etapa do checklist de importação está feita neste contêiner?
export const etapaFeita = (ct, step) => {
  const checklist = ct.checklist || {}
  if (step.id === 'carga_entregue' && cargaEntregueAntiga(checklist)) return true
  return checklist[chaveEtapa(step)] === 'true'
}

// Na primeira gravação de um contêiner antigo, fixa o "Carga entregue" com o
// valor que ele já mostrava, para a regra acima não valer mais dali em diante.
export const fixarCargaEntregue = (checklist) =>
  'carga_entregue' in checklist ? checklist : { ...checklist, carga_entregue: cargaEntregueAntiga(checklist) ? 'true' : '' }

// Checklist "zerado" para um novo contêiner de importação. Etapas datetime
// ganham um campo extra "<id>_check" que marca a etapa como concluída.
export const novoChecklistImport = () => {
  const checklist = {}
  importChecklistSteps.forEach((step) => {
    checklist[step.id] = ''
    if (step.type === 'datetime') checklist[`${step.id}_check`] = ''
  })
  return checklist
}

// ETAPAS DA EXPORTAÇÃO (nesta ordem). Cada uma tem a data agendada (`id`)
// e o check (`check`) que marca que aconteceu de fato. Deadline Draft e
// Deadline Carga são só informativos e não contam como etapa.
// `semData`: documento, só tem o check. `chip`: aparece agrupado na linha
// "Documentos" da ficha; nas contas e no PDF é uma etapa como as outras.
export const exportSteps = [
  { id: 'agVazio', check: 'agVazioCheck', label: 'Retirada do vazio', feito: 'Vazio retirado', terminal: 'termVazioExp', cat: 'vazio' },
  { id: 'estufagem', check: 'estufagemCheck', label: 'Estufagem', feito: 'Estufagem concluída' },
  { id: 'gerar_cte', check: 'cteCheck', label: 'Gerar CTe', feito: 'CTe gerado', semData: true, chip: 'CTe' },
  { id: 'gerar_ciot', check: 'ciotCheck', label: 'Gerar CIOT', feito: 'CIOT gerado', semData: true, chip: 'CIOT' },
  { id: 'gerar_mdfe', check: 'mdfeCheck', label: 'Gerar MDFE', feito: 'MDFE gerado', semData: true, chip: 'MDFE' },
  { id: 'agCheio', check: 'agCheioCheck', label: 'Depósito do cheio', feito: 'Cheio depositado', terminal: 'termCheioExp', cat: 'cheio' },
  { id: 'encerrar_mdfe', check: 'encerrarMdfeCheck', label: 'Encerrar MDFE', feito: 'MDFE encerrado', semData: true },
]

// Contêineres de antes dos documentos não têm os campos: com o cheio já
// depositado, os documentos contam como feitos.
const documentoAntigo = (ct, step) => !!step.semData && !(step.check in ct) && ct.agCheioCheck === 'true'

// Uma etapa da exportação está feita neste contêiner?
export const etapaExportFeita = (ct, step) => ct[step.check] === 'true' || documentoAntigo(ct, step)

// Na primeira marcação de um contêiner antigo, fixa os documentos com o valor
// que ele já mostrava, para o depósito do cheio não mexer mais neles.
const fixarDocumentosExport = (ct) => {
  const fixados = {}
  exportSteps.forEach((step) => {
    if (step.semData && !(step.check in ct)) fixados[step.check] = etapaExportFeita(ct, step) ? 'true' : ''
  })
  return { ...ct, ...fixados }
}

// Contêiner com as etapas marcadas/desmarcadas, guardando quando foi concluído.
// Quem já estava no estado pedido não muda (mantém o horário original).
export const aplicarEtapasExport = (ct, steps, feito, agora = new Date().toISOString()) => {
  const novo = fixarDocumentosExport(ct)
  steps.forEach((step) => {
    if ((novo[step.check] === 'true') === feito) return
    novo[step.check] = feito ? 'true' : ''
    novo[`${step.check}Em`] = feito ? agora : ''
  })
  return novo
}

// Contêineres do processo com UMA etapa (pelo id) marcada ou desmarcada nos
// escolhidos, na importação ou na exportação. Os outros ficam como estão.
export const aplicarEtapa = (proc, etapaId, ctIds, feito, agora = new Date().toISOString()) =>
  (proc.containers || []).map((ct) => {
    if (!ctIds.includes(ct.id)) return ct
    if (proc.type === 'export') return aplicarEtapasExport(ct, exportSteps.filter((s) => s.id === etapaId), feito, agora)
    const chave = chaveEtapa(importChecklistSteps.find((s) => s.id === etapaId))
    return { ...ct, checklist: { ...fixarCargaEntregue(ct.checklist || {}), [chave]: String(feito), [`${chave}_em`]: feito ? agora : '' } }
  })

const pad = (n) => String(n).padStart(2, '0')

// "2026-09-20T14:30" -> "20/09/2026 14:30"
export const formatarDataHora = (valor) => {
  if (!valor) return '—'
  const data = new Date(valor)
  if (isNaN(data.getTime())) return '—'
  return `${pad(data.getDate())}/${pad(data.getMonth() + 1)}/${data.getFullYear()} ${pad(data.getHours())}:${pad(data.getMinutes())}`
}

// Versão compacta (sem ano) para os cards. null se não houver data válida.
export const formatarDataHoraCurta = (valor) => {
  if (!valor) return null
  const data = new Date(valor)
  if (isNaN(data.getTime())) return null
  return `${pad(data.getDate())}/${pad(data.getMonth() + 1)} ${pad(data.getHours())}:${pad(data.getMinutes())}`
}

// DÍGITO VERIFICADOR (ISO 6346): letras valem de 10 a 38, pulando múltiplos de 11.
const isoLetterValues = {}
{
  let v = 10
  for (const letra of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    while (v % 11 === 0) v++
    isoLetterValues[letra] = v++
  }
}

const calcularDigitoVerificador = (dezCaracteres) => {
  let soma = 0
  for (let i = 0; i < 10; i++) {
    const c = dezCaracteres[i]
    const valor = /[0-9]/.test(c) ? parseInt(c, 10) : isoLetterValues[c]
    soma += valor * Math.pow(2, i)
  }
  const resto = soma % 11
  return resto === 10 ? 0 : resto
}

// true/false quando os 11 caracteres já foram digitados; null se incompleto.
export const validarNumeroContainer = (valor) => {
  const clean = (valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const letters = (clean.match(/[A-Z]/g) || []).join('')
  const digits = (clean.match(/[0-9]/g) || []).join('')
  if (letters.length !== 4 || digits.length !== 7) return null
  return calcularDigitoVerificador(letters + digits.slice(0, 6)) === parseInt(digits[6], 10)
}

// Formata no padrão "ABCD 123.456-7", aceitando colagem fora de ordem.
export const mascaraNumeroContainer = (valor) => {
  const clean = (valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const letters = (clean.match(/[A-Z]/g) || []).slice(0, 4).join('')
  const digits = (clean.match(/[0-9]/g) || []).slice(0, 7).join('')
  let out = letters
  if (digits.length > 0) out += ' ' + digits.slice(0, 3)
  if (digits.length > 3) out += '.' + digits.slice(3, 6)
  if (digits.length > 6) out += '-' + digits.slice(6, 7)
  return out
}

// LEMBRETE DE DEADLINE DRAFT (só exportação)
export const draftAlertConfig = {
  aviso:    { icon: 'clock', iconColor: 'text-yellow-500', text: 'text-yellow-500', soft: 'bg-yellow-500/10', badge: 'bg-yellow-500/12 text-yellow-500', dot: 'bg-yellow-500' },
  atencao:  { icon: 'clock', iconColor: 'text-blue-500', text: 'text-blue-500', soft: 'bg-blue-500/8', badge: 'bg-blue-500/10 text-blue-500', dot: 'bg-blue-400' },
  urgente:  { icon: 'alert', iconColor: 'text-red-500', text: 'text-red-500', soft: 'bg-red-500/10', badge: 'bg-red-500/12 text-red-500', dot: 'bg-red-500' },
  atrasado: { icon: 'alert', iconColor: 'text-red-500', text: 'text-red-500', soft: 'bg-red-500/14', badge: 'bg-red-500 text-white', dot: 'bg-red-500' },
}

// Com Numeração, Tara e Lacre preenchidos o Draft já foi cumprido.
export const draftJaCumprido = (ct) =>
  !!((ct.numero || '').trim() && (ct.tara || '').trim() && (ct.lacre || '').trim())

// Aviso para o Deadline Draft mais próximo entre os contêineres pendentes:
// 3/2/1 dia(s) ou atrasado. null se não houver aviso.
export const getDraftDeadlineInfo = (proc, now = Date.now()) => {
  if (proc.type !== 'export' || proc.status !== 'active' || !proc.containers) return null

  let maisProxima = null
  proc.containers.forEach((ct) => {
    if (!ct.deadlineDraft || draftJaCumprido(ct)) return
    const data = new Date(ct.deadlineDraft)
    if (isNaN(data.getTime())) return
    if (!maisProxima || data < maisProxima) maisProxima = data
  })
  if (!maisProxima) return null

  const diffMs = maisProxima.getTime() - now
  if (diffMs <= 0) {
    const diasAtraso = Math.floor(-diffMs / 86400000)
    return {
      nivel: 'atrasado',
      texto: diasAtraso > 0 ? `Draft atrasado há ${diasAtraso} dia${diasAtraso > 1 ? 's' : ''}` : 'Draft venceu hoje',
    }
  }

  const diasRestantes = Math.ceil(diffMs / 86400000)
  if (diasRestantes > 3) return null
  const nivel = diasRestantes === 1 ? 'urgente' : diasRestantes === 2 ? 'atencao' : 'aviso'
  return { nivel, texto: `Draft vence em ${diasRestantes} dia${diasRestantes > 1 ? 's' : ''}` }
}

// Progresso 0-100: etapas concluídas (checks marcados) em todos os contêineres.
export const getProcessProgress = (proc) => {
  if (!proc.containers || proc.containers.length === 0) return 0
  let total = 0
  let done = 0

  if (proc.type === 'import') {
    const steps = stepsChecklistImport(proc)
    proc.containers.forEach((ct) => {
      steps.forEach((step) => {
        total++
        if (etapaFeita(ct, step)) done++
      })
    })
  } else {
    proc.containers.forEach((ct) => {
      exportSteps.forEach((step) => {
        total++
        if (etapaExportFeita(ct, step)) done++
      })
    })
  }

  return total === 0 ? 0 : Math.round((done / total) * 100)
}

// Tudo por onde se procura um processo (lista, Ctrl+K e Status). O tipo do
// documento entra para valer copiar do cartão ("DI 26/…", "Booking 135…").
export const camposDeBusca = (proc) => [
  proc.importador, proc.exportador, proc.armador, proc.referencia, proc.navio, proc.carga,
  proc.documentoTipo, proc.documentoNumero, proc.documento, proc.booking && 'Booking', proc.booking,
  proc.motorista, proc.placas, proc.placaCavalo, proc.placaCarreta,
  ...(proc.containers || []).flatMap((c) => [c.numero, c.motorista, c.placas, c.placaCavalo, c.placaCarreta]),
].filter(Boolean)

// Filtra pela aba (import/export/archive) e pela busca rápida.
export const filtrarProcessos = (processes, tab, searchQuery) => {
  const filtered = processes.filter((p) => {
    if (!combina([...camposDeBusca(p), p.observacoes], searchQuery)) return false
    if (tab === 'archive') return p.status === 'archived'
    return p.status === 'active' && p.type === tab
  })

  return filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export const DOC_TIPOS = [
  { value: 'DI', label: 'DI' },
  { value: 'DTA', label: 'DTA' },
  { value: 'DUIMP', label: 'DUIMP' },
]

export const DESTINOS = [
  { value: 'devolucao', label: 'Devolução' },
  { value: 'baixa', label: 'Baixa' },
]

// PLACAS: cavalo e carreta em campos separados (placaCavalo, placaCarreta). O
// campo antigo `placas` (texto livre) continua guardado e só aparece enquanto
// cavalo e carreta estiverem vazios no mesmo lugar (processo ou contêiner).
const placasDe = (origem) => ({
  cavalo: (origem?.placaCavalo || '').trim(),
  carreta: (origem?.placaCarreta || '').trim(),
  antigas: (origem?.placas || '').trim(),
})
const temPlacas = (p) => Boolean(p.cavalo || p.carreta || p.antigas)

// VEÍCULO: carreta (cavalo + carreta, o padrão) ou truck (uma placa só, gravada
// em placaCavalo). Carga solta sempre vai de truck; nos outros processos a
// equipe marca "Truck" (ex.: contêiner de 20'). Fica em `veiculo`: '' ou
// 'truck', no processo ou, com 2+ contêineres, em cada contêiner (quem não
// marcou usa o do processo). A placa da carreta continua guardada, só some.
export const VEICULOS = [
  { value: '', label: 'Carreta' },
  { value: 'truck', label: 'Truck' },
]
export const ehTruck = (proc, ct) => {
  if (ehCargaSolta(proc)) return true
  const multi = (proc?.containers || []).length > 1
  const v = multi ? (ct?.veiculo ?? proc?.veiculo) : (proc?.veiculo ?? ct?.veiculo)
  return v === 'truck'
}

export const temPlacasAntigas = (origem) => {
  const p = placasDe(origem)
  return Boolean(p.antigas) && !p.cavalo && !p.carreta
}

// MOTORISTA E PLACAS POR CONTÊINER. Com um contêiner só, valem os campos do
// processo. Com mais de um, cada contêiner pode ter o seu motorista e as suas
// placas; quem ainda não tem usa os do processo (dados antigos continuam
// aparecendo). `placas` é o texto compacto para listas: "cavalo / carreta" ou,
// sem nenhum dos dois, o texto antigo.
export const transportePorContainer = (proc) => {
  const cts = proc.containers || []
  const multi = cts.length > 1
  const monta = (ct) => {
    const doProcesso = placasDe(proc)
    const doContainer = placasDe(ct)
    const escolhida = multi ? (temPlacas(doContainer) ? doContainer : doProcesso) : temPlacas(doProcesso) ? doProcesso : doContainer
    const truck = ehTruck(proc, ct)
    // De truck, a placa da carreta (se sobrou de antes) não conta.
    const p = truck ? { ...escolhida, carreta: '' } : escolhida
    return {
      ctId: ct.id,
      numero: ct.numero || '',
      motorista: (multi ? ct.motorista || proc.motorista : proc.motorista || ct.motorista) || '',
      placas: p.cavalo || p.carreta ? [p.cavalo, p.carreta].filter(Boolean).join(' / ') : p.antigas,
      placaCavalo: p.cavalo,
      placaCarreta: p.carreta,
      placasAntigas: p.antigas,
      truck,
    }
  }
  return cts.length ? cts.map(monta) : [monta({})]
}

// Sugestão (placeholder) de placa para um contêiner da ficha: só aparece se o
// contêiner ainda não tem nenhuma placa (cavalo, carreta ou texto antigo), já
// que nesse caso ele usa as do processo inteiras; campo a campo não há herança.
// `campo`: 'cavalo' | 'carreta'. Processo antigo (só o texto livre) sugere esse
// texto no campo do cavalo.
export const sugestaoDePlaca = (proc, ct, campo) => {
  if (temPlacas(placasDe(ct))) return ''
  const doProcesso = placasDe(proc)
  if (campo === 'carreta') return doProcesso.carreta
  return doProcesso.cavalo || (temPlacasAntigas(proc) ? doProcesso.antigas : '')
}

// Linhas "rótulo / valor" das placas para a ficha em PDF: cavalo e carreta,
// "Placa truck" quando é truck, ou "Placas" quando só existe o texto antigo.
export const linhasDePlacas = (t) =>
  !t.placaCavalo && !t.placaCarreta && t.placasAntigas
    ? [['Placas', t.placasAntigas]]
    : t.truck
      ? [['Placa truck', t.placaCavalo || '']]
      : [['Placa cavalo', t.placaCavalo || ''], ['Placa carreta', t.placaCarreta || '']]

// TERMINAL DE DEVOLUÇÃO DO VAZIO (importação), mesma regra de motorista e
// placas: com um contêiner só vale o do processo; com mais de um, cada
// contêiner pode ter o seu e quem não tem usa o do processo. Baixa, carga
// solta e exportação não têm devolução (a exportação guarda os terminais no
// próprio contêiner, em termVazioExp e termCheioExp).
export const terminalDevolucao = (proc, ct) => {
  if (proc.type !== 'import' || proc.finalizacaoVazio === 'baixa' || ehCargaSolta(proc)) return ''
  const doProcesso = (proc.termVazio || '').trim()
  const doContainer = (ct?.termVazio || '').trim()
  return (proc.containers || []).length > 1 ? doContainer || doProcesso : doProcesso || doContainer
}

// Terminais de devolução distintos do processo (CSV e PDF).
export const terminaisDeDevolucao = (proc) => {
  const cts = proc.containers || []
  return distintos(cts.length ? cts.map((ct) => terminalDevolucao(proc, ct)) : [terminalDevolucao(proc, null)])
}

// Ao passar para "Baixa" não há devolução: zera o terminal de cada contêiner.
export const limparTerminaisDevolucao = (containers) => containers.map((ct) => (ct.termVazio ? { ...ct, termVazio: '' } : ct))

// O que gravar ao salvar os Detalhes de uma importação. Na Baixa o terminal do
// processo é apagado e, só se algum contêiner tiver terminal próprio, o dos
// contêineres também: sem isso o array `containers` não é regravado, para não
// sobrescrever uma edição que outra pessoa fez no contêiner.
export const atualizacaoDosDetalhes = (proc, dados) => {
  if (dados.finalizacaoVazio !== 'baixa') return dados
  const cts = proc.containers || []
  const patch = { ...dados, termVazio: '' }
  return cts.some((ct) => ct.termVazio) ? { ...patch, containers: limparTerminaisDevolucao(cts) } : patch
}

// A retirada do vazio precisa ser antes do Deadline Draft. true quando as
// duas datas existem e o vazio ficou para depois (ou na mesma hora).
export const vazioDepoisDoDraft = (agVazio, deadlineDraft) => {
  const vazio = new Date(agVazio || '').getTime()
  const draft = new Date(deadlineDraft || '').getTime()
  return !isNaN(vazio) && !isNaN(draft) && vazio >= draft
}

// Valores distintos e preenchidos (ex: os motoristas de um processo).
export const distintos = (valores) => [...new Set(valores.map((v) => (v || '').trim()).filter(Boolean))]

// Placas para exibição: "abc1d23" -> "ABC-1D23" (Mercosul) e "abc1234" ->
// "ABC-1234" (antiga). Funciona com várias placas no mesmo texto; o que não
// for placa fica como está. O valor salvo não muda.
export const formatarPlacas = (texto) =>
  (texto || '').replace(/\b([A-Za-z]{3})[-\s]?(\d[A-Za-z0-9]\d{2})\b/g, (_, l, n) => `${l.toUpperCase()}-${n.toUpperCase()}`)

// Referência que a equipe cadastra na exportação (ex: "FAT 26151"), mostrada
// no card ao lado do cliente para diferenciar processos do mesmo cliente.
export const referenciaDoCard = (proc) => (proc?.type === 'export' ? (proc.referencia || '').trim() : '')
