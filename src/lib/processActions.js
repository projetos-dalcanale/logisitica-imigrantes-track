import { addDoc, collection, deleteDoc, doc, getDoc, updateDoc } from 'firebase/firestore'
import { db } from './banco'
import { aplicarEtapa, aplicarEtapasExport, fixarCargaEntregue, novoChecklistImport } from './processos'
import { trackSave } from './saveStatus'

// Gravações no Firestore relacionadas aos processos.

const processRef = (id) => doc(db, 'processes', id)

export const criarProcesso = (data) => addDoc(collection(db, 'processes'), data)
export const atualizarProcesso = (id, data) => trackSave(updateDoc(processRef(id), data))
export const excluirProcesso = (id) => deleteDoc(processRef(id))

// Contêiner "zerado" para o tipo de processo.
export const novoContainer = (type, id, numero = '', tipo = '') => {
  const ct = { id, numero, tipo, motorista: '', placaCavalo: '', placaCarreta: '', checklist: {} }
  if (type === 'import') {
    ct.checklist = novoChecklistImport()
  } else {
    Object.assign(ct, {
      tara: '', lacre: '', deadlineDraft: '', deadlineCarga: '',
      agVazio: '', agVazioCheck: '', termVazioExp: '', estufagem: '', estufagemCheck: '',
      agCheio: '', agCheioCheck: '', termCheioExp: '',
      cteCheck: '', ciotCheck: '', mdfeCheck: '', encerrarMdfeCheck: '',
    })
  }
  return ct
}

// Altera um campo de um contêiner (ex: numero, tara, deadlineDraft).
export const atualizarCampoContainer = (proc, ctId, field, value) =>
  atualizarProcesso(proc.id, {
    containers: proc.containers.map((c) => (c.id === ctId ? { ...c, [field]: value } : c)),
  })

// Marca/preenche uma etapa do checklist de importação (sempre salvo como texto).
export const atualizarChecklist = (proc, ctId, stepId, value) =>
  atualizarProcesso(proc.id, {
    containers: proc.containers.map((c) => {
      if (c.id !== ctId) return c
      const checklist = { ...fixarCargaEntregue(c.checklist || {}), [stepId]: String(value) }
      // Marcar/desmarcar guarda quando a etapa foi concluída (linha do tempo).
      if (typeof value === 'boolean') checklist[`${stepId}_em`] = value ? new Date().toISOString() : ''
      return { ...c, checklist }
    }),
  })

// Marca/desmarca etapas da exportação numa gravação só.
export const marcarEtapasExport = (proc, ctId, steps, feito) =>
  atualizarProcesso(proc.id, {
    containers: proc.containers.map((c) => (c.id === ctId ? aplicarEtapasExport(c, steps, feito) : c)),
  })

// Próxima etapa da ficha: marca em um ou vários contêineres numa gravação só.
export const marcarEtapa = (proc, etapaId, ctIds) => atualizarProcesso(proc.id, { containers: aplicarEtapa(proc, etapaId, ctIds, true) })

// "Desfazer": parte do processo como está agora (a ficha pode já ter fechado
// ou mudado), para não apagar o que foi alterado depois.
export const desmarcarEtapa = async (procId, etapaId, ctIds) => {
  const atual = await getDoc(processRef(procId))
  if (atual.exists()) await atualizarProcesso(procId, { containers: aplicarEtapa(atual.data(), etapaId, ctIds, false) })
}

export const adicionarContainer = (proc) =>
  atualizarProcesso(proc.id, {
    containers: [...(proc.containers || []), novoContainer(proc.type, `c_${Date.now()}_new`)],
  })

export const removerContainer = (proc, ctId) =>
  atualizarProcesso(proc.id, { containers: proc.containers.filter((c) => c.id !== ctId) })

// Outro processo ativo já usa este número de contêiner?
export const numeroContainerDuplicado = (processes, numero, ignorar = {}) =>
  processes.some(
    (p) =>
      p.status !== 'archived' &&
      (p.containers || []).some((c) => c.numero === numero && !(p.id === ignorar.procId && c.id === ignorar.ctId))
  )
