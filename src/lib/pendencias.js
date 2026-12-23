// PENDÊNCIAS: tarefas do dia a dia da equipe (ex.: "encerrar MDF-e do motorista
// X"). Cada uma tem um título, um dia (AAAA-MM-DD, no fuso local, sem horário) e,
// se quiser, um processo vinculado. Aqui ficam só as regras, sem tela nem
// Firestore (as gravações estão em pendenciasDb.js).
import { dadosDoProcesso } from './status'
import { referenciaDoCard } from './processos'

// Quantos dias uma pendência feita continua aparecendo em "Feitas recentemente".
export const DIAS_FEITAS = 7
const TITULO_MAX = 200
const DIA_MS = 86400000
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const pad = (n) => String(n).padStart(2, '0')

// Dia (AAAA-MM-DD) do fuso local; nunca derivado de UTC.
export const diaLocal = (now = Date.now()) => {
  const d = new Date(now)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// "AAAA-MM-DD" -> Date à meia-noite local (null se o dia não existe).
export const paraData = (dia) => {
  if (typeof dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null
  const [a, m, d] = dia.split('-').map(Number)
  const data = new Date(a, m - 1, d)
  return data.getFullYear() === a && data.getMonth() === m - 1 && data.getDate() === d ? data : null
}

// "Qui, 03 dez" (o mesmo jeito dos campos de data e hora da ficha).
export const formatarDia = (dia) => {
  const d = paraData(dia)
  if (!d) return ''
  const semana = DIAS_SEMANA[d.getDay()]
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${pad(d.getDate())} ${MESES[d.getMonth()]}`
}

const somarDias = (dia, n) => {
  const d = paraData(dia)
  d.setDate(d.getDate() + n)
  return diaLocal(d.getTime())
}

export const novaPendencia = (now = Date.now()) => ({
  titulo: '', data: diaLocal(now), feito: false, feitoEm: null, feitoPor: null, processoId: null, processoRotulo: null,
})

// Mensagem de erro ou null. O título é contado sem os espaços das pontas
// (é assim que é gravado) e a regra do Firestore também limita a 200.
export const validarPendencia = ({ titulo, data }) => {
  const t = String(titulo || '').trim()
  if (!t) return 'Escreva o que precisa ser feito.'
  if (t.length > TITULO_MAX) return `O título pode ter no máximo ${TITULO_MAX} caracteres.`
  if (!paraData(data)) return 'Escolha um dia válido.'
  return null
}

// Destaque laranja: só enquanto a pendência está aberta (feita, a borda some; ao
// desfazer, volta).
export const destacada = (item) => !!item.destaque && !item.feito

// Posição escolhida pela equipe dentro do dia (arrastando). Quem nunca foi
// arrastada (ou mudou de dia) não tem posição e vai para o fim, por criação.
const posicao = (x) => (Number.isFinite(x.ordem) ? x.ordem : Infinity)

const porDiaECriacao = (a, b) => {
  if (a.data !== b.data) return a.data < b.data ? -1 : 1
  const pa = posicao(a)
  const pb = posicao(b)
  if (pa !== pb) return pa < pb ? -1 : 1
  return String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
}

// Separa uma lista já ordenada em blocos do mesmo dia (Atrasadas e Próximos
// dias juntam vários dias; a ordem só pode ser trocada dentro de um dia).
export const blocosPorDia = (itens) => {
  const blocos = []
  for (const item of itens) {
    const ultimo = blocos[blocos.length - 1]
    if (ultimo && ultimo.dia === item.data) ultimo.itens.push(item)
    else blocos.push({ dia: item.data, itens: [item] })
  }
  return blocos
}

// Nova ordem de um dia depois de arrastar `deId` para o lugar de `paraId`.
// Devolve só as pendências cuja posição mudou: [{ id, ordem }] (0, 1, 2...).
// Arrastar para fora do dia, ou para o mesmo lugar, não muda nada.
export const reordenarDia = (itensDoDia, deId, paraId) => {
  const ids = itensDoDia.map((x) => x.id)
  const de = ids.indexOf(deId)
  const para = ids.indexOf(paraId)
  if (de < 0 || para < 0 || de === para) return []
  ids.splice(para, 0, ids.splice(de, 1)[0])
  const atual = new Map(itensDoDia.map((x) => [x.id, x.ordem]))
  return ids.map((id, ordem) => ({ id, ordem })).filter(({ id, ordem }) => atual.get(id) !== ordem)
}

// Agrupa as pendências para a tela e para o Início. Atrasada = não feita com
// dia anterior a hoje (a de hoje NÃO é atrasada). Feitas: só as dos últimos
// DIAS_FEITAS dias, da mais recente para a mais antiga.
export const agendaPendencias = (lista, now = Date.now()) => {
  const hoje = diaLocal(now)
  const amanha = somarDias(hoje, 1)
  const limite = new Date(now)
  limite.setDate(limite.getDate() - DIAS_FEITAS)
  const desde = limite.getTime()

  const abertas = lista.filter((x) => !x.feito).sort(porDiaECriacao)
  const feitas = lista
    .filter((x) => x.feito && x.feitoEm && new Date(x.feitoEm).getTime() >= desde)
    .sort((a, b) => new Date(b.feitoEm).getTime() - new Date(a.feitoEm).getTime())
  return {
    atrasadas: abertas.filter((x) => x.data < hoje),
    hoje: abertas.filter((x) => x.data === hoje),
    amanha: abertas.filter((x) => x.data === amanha),
    proximas: abertas.filter((x) => x.data > amanha),
    feitas,
  }
}

// "hoje", "amanhã", "ontem", "há 3 dias", "seg 26/10" (até 6 dias) ou "30/11".
export const quandoDia = (data, now = Date.now()) => {
  const alvo = paraData(data)
  if (!alvo) return ''
  const base = new Date(now)
  base.setHours(0, 0, 0, 0)
  const dias = Math.round((alvo.getTime() - base.getTime()) / DIA_MS)
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'amanhã'
  if (dias === -1) return 'ontem'
  if (dias < -1) return `há ${-dias} dias`
  const dm = `${pad(alvo.getDate())}/${pad(alvo.getMonth() + 1)}`
  return dias < 7 ? `${DIAS_SEMANA[alvo.getDay()]} ${dm}` : dm
}

// Texto que identifica o processo numa pendência: cliente, a referência da
// exportação (ex: "FAT 26151", se houver) e o documento (ou, sem documento, os
// contêineres).
export const rotuloProcesso = (proc) => {
  const { cliente, documento, containers } = dadosDoProcesso(proc)
  const detalhe = documento ? `${documento.rotulo} ${documento.numero}` : containers.join(', ')
  return [cliente || 'Sem nome', referenciaDoCard(proc), detalhe].filter(Boolean).join(' · ')
}


// Processos ativos para escolher no vínculo, em ordem alfabética; rótulo
// repetido ganha (2), (3) na ordem do id (estável entre aberturas).
export const opcoesDeProcesso = (processes) => {
  const usados = new Map()
  return processes
    .filter((proc) => proc.status === 'active')
    .map((proc) => ({ id: proc.id, base: rotuloProcesso(proc) }))
    .sort((a, b) => a.base.localeCompare(b.base, 'pt-BR') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(({ id, base }) => {
      const n = (usados.get(base) || 0) + 1
      usados.set(base, n)
      return { id, rotulo: n === 1 ? base : `${base} (${n})` }
    })
}

// Pendências com a etiqueta do processo montada agora, a partir do processo
// ligado (pelo id): referência, booking ou cliente mudados aparecem sem editar a
// pendência. Usa o mesmo rótulo da lista de escolha (com "(2)" para rótulos
// iguais), então lista, edição e texto gravado batem. Processo fora dos ativos
// (arquivado, excluído, de outra pessoa) ou pendência sem vínculo: fica o texto
// gravado. Pendência sem mudança volta o mesmo objeto.
export const comRotulosAtuais = (pendencias, processes) => {
  const porId = new Map(opcoesDeProcesso(processes).map((o) => [o.id, o.rotulo]))
  return pendencias.map((item) => {
    const atual = item.processoId && porId.get(item.processoId)
    return !atual || atual === item.processoRotulo ? item : { ...item, processoRotulo: atual }
  })
}

// Etiquetas gravadas que ficaram desatualizadas, para quem é dono do processo
// gravar a atual ([{ id, processoRotulo }]): cada conta só carrega os próprios
// processos, então é assim que os colegas passam a ver a etiqueta nova.
export const rotulosParaGravar = (pendencias, processes) => {
  const atuais = comRotulosAtuais(pendencias, processes)
  return atuais.filter((item, i) => item !== pendencias[i]).map(({ id, processoRotulo }) => ({ id, processoRotulo }))
}

// Rótulo que a edição mostra para o vínculo gravado: o atual do processo (achado
// pelo id, mesmo que o cliente ou o documento tenham mudado) ou, se ele não está
// mais na lista (arquivado, excluído), o texto gravado.
export const rotuloDoVinculo = ({ processoId, processoRotulo }, opcoes) =>
  opcoes.find((o) => o.id === processoId)?.rotulo || processoRotulo || ''

// Vínculo a gravar na edição. `rotulo` null = a pessoa não mexeu no campo: o
// mesmo processo (pelo id), com o rótulo atualizado. Vazio: sem vínculo. Um
// rótulo da lista: aquele processo. O texto gravado de um processo que saiu da
// lista: mantém o vínculo como estava.
export const vinculoEscolhido = (pendencia, opcoes, rotulo) => {
  const gravado = { processoId: pendencia.processoId || null, processoRotulo: pendencia.processoRotulo || null }
  if (rotulo === null) return gravado.processoId || gravado.processoRotulo ? { ...gravado, processoRotulo: rotuloDoVinculo(pendencia, opcoes) || null } : gravado
  if (!rotulo) return { processoId: null, processoRotulo: null }
  const escolhido = opcoes.find((o) => o.rotulo === rotulo)
  return escolhido ? { processoId: escolhido.id, processoRotulo: escolhido.rotulo } : gravado
}
