// NÚMEROS DO TOPO DAS LISTAS: cada item guarda quais processos ele conta, e é
// por esses ids que a lista filtra ao clicar. O primeiro é sempre a lista toda.
import { getDraftDeadlineInfo, getProcessProgress } from './processos'

const DIA = 86400000

// Algum carregamento agendado nas próximas 24 h (e ainda não concluído)?
const carregaEm24h = (proc, now) =>
  (proc.containers || []).some((c) => {
    if (c.checklist?.ag_carga_check === 'true') return false
    const t = new Date(c.checklist?.ag_carga || '').getTime()
    return !isNaN(t) && t >= now && t - now <= DIA
  })

// Prazo de Draft só existe na exportação; na importação o foco é carregamento e conclusão.
export const resumoDaAba = (processes, tab, now = Date.now()) => {
  const daAba = processes.filter((p) => (tab === 'archive' ? p.status === 'archived' : p.status === 'active' && p.type === tab))
  const item = (id, label, tone, criterio = () => true) => ({ id, label, tone, ids: new Set(daAba.filter(criterio).map((p) => p.id)) })

  if (tab === 'archive') {
    return [
      item('todos', 'Arquivados', 'neutral'),
      item('importacoes', 'Importações', 'neutral', (p) => p.type === 'import'),
      item('exportacoes', 'Exportações', 'neutral', (p) => p.type === 'export'),
    ]
  }
  if (tab === 'import') {
    return [
      item('todos', 'Em andamento', 'neutral'),
      item('em24h', 'Carregam em 24 h', 'warn', (p) => carregaEm24h(p, now)),
      item('prontos', 'Prontos p/ arquivar', 'success', (p) => getProcessProgress(p) === 100),
    ]
  }
  const nivelDraft = (p) => getDraftDeadlineInfo(p, now)?.nivel
  return [
    item('todos', 'Em andamento', 'neutral'),
    item('draft', 'Draft em até 3 dias', 'warn', (p) => nivelDraft(p) && nivelDraft(p) !== 'atrasado'),
    item('atrasado', 'Draft atrasado', 'danger', (p) => nivelDraft(p) === 'atrasado'),
  ]
}
