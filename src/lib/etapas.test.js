import { describe, expect, it } from 'vitest'
import { agendaDoDia, agruparPorUrgencia, atrasadosPorProcesso, carregamentoNoCard, compromissos, contagemEtapas, etapasDoContainer, etapasProcesso, grupoUrgencia, ordenarContainers, primeiroAgendamento, proximaAcao, proximaEtapa, proximoPrazo, quandoRelativo } from './etapas'
import { novoChecklistImport } from './processos'

// Sexta-feira, 2 out 2026, 10:00 (horário local).
const NOW = new Date(2026, 9, 2, 10, 0).getTime()
const em = (dias, h = 14) => {
  const d = new Date(2026, 9, 2 + dias, h, 0)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`
}

const imp = (checklists, extra = {}) => ({
  id: 'i', type: 'import', status: 'active',
  containers: checklists.map((c, i) => ({ id: `c${i}`, checklist: { ...novoChecklistImport(), ...c } })),
  ...extra,
})
const exp = (containers) => ({ id: 'e', type: 'export', status: 'active', containers })
const tudoFeito = { ag_carga: em(-2), ag_carga_check: 'true', gerar_cte: 'true', gerar_ciot: 'true', gerar_mdfe: 'true', encerrar_mdfe: 'true', ag_vazio: em(-1), ag_vazio_check: 'true' }

describe('datas relativas', () => {
  it('fala hoje, amanhã, ontem e o dia da semana na semana que vem', () => {
    expect(quandoRelativo(em(0), NOW)).toBe('hoje 14:00')
    expect(quandoRelativo(em(1, 8), NOW)).toBe('amanhã 08:00')
    expect(quandoRelativo(em(-1), NOW)).toBe('ontem 14:00')
    expect(quandoRelativo(em(3), NOW)).toBe('seg 05/10 14:00')
    expect(quandoRelativo(em(10), NOW)).toBe('12/10 14:00')
    expect(quandoRelativo('', NOW)).toBeNull()
  })
})

describe('etapas do processo', () => {
  it('importação: conta quantos contêineres cumpriram cada etapa', () => {
    const etapas = etapasProcesso(imp([{ gerar_cte: 'true' }, {}]))
    expect(etapas).toHaveLength(6)
    expect(etapas.find((e) => e.id === 'gerar_cte')).toMatchObject({ feitos: 1, total: 2 })
  })

  it('exportação: etapas físicas e documentos, na ordem (prazos não contam)', () => {
    const etapas = etapasProcesso(exp([{ deadlineDraft: em(5), agVazio: em(-1), agVazioCheck: 'true', estufagem: em(1) }]))
    expect(etapas.map((e) => e.label)).toEqual(['Retirada do vazio', 'Estufagem', 'Gerar CTe', 'Gerar CIOT', 'Gerar MDFE', 'Depósito do cheio', 'Encerrar MDFE'])
    expect(etapas.map((e) => e.feitos)).toEqual([1, 0, 0, 0, 0, 0, 0])
  })
})

describe('próxima ação', () => {
  it('pede contêiner quando não há nenhum', () => {
    expect(proximaAcao({ type: 'import', containers: [] }, NOW).texto).toBe('Adicionar contêiner')
  })

  it('importação: pede o agendamento e depois mostra quando é o carregamento', () => {
    expect(proximaAcao(imp([{}]), NOW)).toMatchObject({ texto: 'Agendar carregamento', tom: 'neutral' })
    expect(proximaAcao(imp([{ ag_carga: em(1) }]), NOW)).toMatchObject({ texto: 'Carregamento amanhã 14:00 · confirmar', tom: 'brand' })
    expect(proximaAcao(imp([{ ag_carga: em(0) }]), NOW).tom).toBe('warn')
    expect(proximaAcao(imp([{ ag_carga: em(-1) }]), NOW)).toMatchObject({ texto: 'Carregamento ontem 14:00 · confirmar', tom: 'danger' })
  })

  it('importação: segue para a próxima etapa e diz quantos contêineres faltam', () => {
    const feito = { ag_carga: em(-1), ag_carga_check: 'true' }
    expect(proximaAcao(imp([{ ...feito, gerar_cte: 'true' }, feito]), NOW).texto).toBe('Gerar CTe · falta 1 de 2')
  })

  it('tudo feito: pronto para arquivar', () => {
    expect(proximaAcao(imp([tudoFeito]), NOW).tom).toBe('success')
  })

  it('exportação: agendar, depois confirmar cada etapa na ordem', () => {
    expect(proximaAcao(exp([{ deadlineDraft: em(1, 8) }]), NOW).texto).toBe('Agendar retirada do vazio')
    expect(proximaAcao(exp([{ agVazio: em(1) }]), NOW)).toMatchObject({ texto: 'Retirada do vazio amanhã 14:00 · confirmar', tom: 'brand' })
    expect(proximaAcao(exp([{ agVazio: em(-1), agVazioCheck: 'true' }]), NOW).texto).toBe('Agendar estufagem')
    expect(proximaAcao(exp([{ agVazioCheck: 'true', estufagem: em(-1) }]), NOW).tom).toBe('danger')
  })

  it('exportação: depois da estufagem pede os documentos, sem pedir data', () => {
    const estufado = { agVazioCheck: 'true', estufagemCheck: 'true' }
    expect(proximaAcao(exp([estufado]), NOW)).toMatchObject({ texto: 'Gerar CTe', tom: 'neutral' })
    expect(proximaAcao(exp([{ ...estufado, cteCheck: 'true' }, estufado]), NOW).texto).toBe('Gerar CTe · falta 1 de 2')
  })

  it('exportação: depois do depósito falta encerrar o MDFE', () => {
    const ct = { agVazioCheck: 'true', estufagemCheck: 'true', cteCheck: 'true', ciotCheck: 'true', mdfeCheck: 'true', agCheioCheck: 'true', encerrarMdfeCheck: '' }
    expect(proximaAcao(exp([ct]), NOW).texto).toBe('Encerrar MDFE')
  })
})

describe('grupos de urgência', () => {
  it('atrasado quando um agendamento ou Draft pendente já passou', () => {
    expect(grupoUrgencia(imp([{ ag_carga: em(-1) }]), NOW)).toBe('atrasados')
    expect(grupoUrgencia(exp([{ deadlineDraft: em(-1) }]), NOW)).toBe('atrasados')
  })

  it('Draft cumprido não atrasa', () => {
    expect(grupoUrgencia(exp([{ deadlineDraft: em(-1), numero: 'X', tara: '1', lacre: '2' }]), NOW)).toBe('semData')
  })

  it('separa por hoje, próximos 7 dias, mais adiante e sem data', () => {
    expect(grupoUrgencia(imp([{ ag_carga: em(0, 18) }]), NOW)).toBe('hoje')
    expect(grupoUrgencia(exp([{ agCheio: em(4) }]), NOW)).toBe('semana')
    expect(grupoUrgencia(exp([{ estufagem: em(20) }]), NOW)).toBe('adiante')
    expect(grupoUrgencia(exp([{ deadlineCarga: em(2) }]), NOW)).toBe('semData')
    expect(grupoUrgencia(imp([{}]), NOW)).toBe('semData')
  })

  it('concluído vai para prontos para arquivar', () => {
    expect(grupoUrgencia(imp([tudoFeito]), NOW)).toBe('prontos')
  })

  it('exportação: agendamento passado sem check atrasa; tudo marcado fica pronta', () => {
    expect(grupoUrgencia(exp([{ agVazio: em(-1) }]), NOW)).toBe('atrasados')
    const feito = { agVazioCheck: 'true', estufagemCheck: 'true', agCheioCheck: 'true' }
    expect(grupoUrgencia(exp([{ ...feito, deadlineCarga: em(5) }]), NOW)).toBe('prontos')
  })

  it('agrupa na ordem certa, mantendo a ordem dentro do grupo e sem grupos vazios', () => {
    const a = { ...imp([{}]), id: 'a' }
    const b = { ...imp([{ ag_carga: em(-1) }]), id: 'b' }
    const c = { ...imp([{}]), id: 'c' }
    const grupos = agruparPorUrgencia([a, b, c], NOW)
    expect(grupos.map((g) => g.id)).toEqual(['atrasados', 'semData'])
    expect(grupos[1].itens.map((p) => p.id)).toEqual(['a', 'c'])
  })
})

describe('agenda da página inicial', () => {
  it('lista compromissos com nome e contêiner, inclusive prazos da exportação', () => {
    const lista = compromissos(exp([{ numero: 'X1', agVazio: em(1), deadlineDraft: em(2), deadlineCarga: em(3) }]))
    expect(lista.map((c) => c.rotulo)).toEqual(['Retirada do vazio', 'Deadline Draft', 'Deadline Carga'])
    expect(lista[0]).toMatchObject({ numero: 'X1', feito: false, pendente: true })
  })

  it('separa atrasados, hoje e amanhã e ignora o que já foi feito e os arquivados', () => {
    const a = { ...imp([{ ag_carga: em(-1) }]), id: 'a' }
    const b = { ...imp([{ ag_carga: em(0, 18) }]), id: 'b' }
    const c = { ...imp([{ ag_carga: em(1, 9) }]), id: 'c' }
    const feito = { ...imp([{ ag_carga: em(0, 16), ag_carga_check: 'true' }]), id: 'd' }
    const arquivado = { ...imp([{ ag_carga: em(0, 17) }]), id: 'e', status: 'archived' }
    const ag = agendaDoDia([c, b, a, feito, arquivado], NOW)
    expect(ag.atrasados.map((x) => x.proc.id)).toEqual(['a'])
    expect(ag.hoje.map((x) => x.proc.id)).toEqual(['b'])
    expect(ag.amanha.map((x) => x.proc.id)).toEqual(['c'])
  })
})

describe('etapas de um contêiner', () => {
  it('importação com devolução: 6 etapas, conta as feitas só deste contêiner', () => {
    const p = imp([{ gerar_cte: 'true' }, {}])
    expect(etapasDoContainer(p, p.containers[0])).toEqual({ feitas: 1, total: 6 })
    expect(etapasDoContainer(p, p.containers[1])).toEqual({ feitas: 0, total: 6 })
  })

  it('importação com baixa troca a devolução por "carga entregue" (6 etapas)', () => {
    const p = imp([{ carga_entregue: 'true' }], { finalizacaoVazio: 'baixa' })
    expect(etapasDoContainer(p, p.containers[0])).toEqual({ feitas: 1, total: 6 })
  })

  it('exportação: 7 etapas', () => {
    const p = exp([{ agVazioCheck: 'true', estufagemCheck: 'true' }])
    expect(etapasDoContainer(p, p.containers[0])).toEqual({ feitas: 2, total: 7 })
  })
})

describe('próximo prazo', () => {
  const t = (valor) => new Date(valor).getTime()

  it('sem nenhuma data, não há prazo', () => {
    expect(proximoPrazo(imp([{}]), NOW)).toBeNull()
    expect(proximoPrazo({ id: 'x', type: 'import', containers: [] }, NOW)).toBeNull()
  })

  it('pega o compromisso pendente mais cedo, inclusive o atrasado', () => {
    const p = imp([{ ag_carga: em(2), ag_vazio: em(-1) }])
    expect(proximoPrazo(p, NOW)).toBe(t(em(-1)))
  })

  it('ignora o que já foi feito', () => {
    const p = imp([{ ag_carga: em(-2), ag_carga_check: 'true', ag_vazio: em(3) }])
    expect(proximoPrazo(p, NOW)).toBe(t(em(3)))
  })

  it('exportação: o Deadline Draft pendente conta; o Deadline Carga (informativo) não', () => {
    expect(proximoPrazo(exp([{ deadlineDraft: em(1) }]), NOW)).toBe(t(em(1)))
    expect(proximoPrazo(exp([{ deadlineCarga: em(1) }]), NOW)).toBeNull()
  })
})

describe('ordem dos contêineres pelas datas de agendamento', () => {
  const ids = (proc) => ordenarContainers(proc).map((c) => c.id)

  it('quem carrega hoje vem antes de quem carrega na segunda, sem alterar a ordem gravada', () => {
    const proc = imp([{ ag_carga: em(3) }, { ag_carga: em(0) }])
    expect(ids(proc)).toEqual(['c1', 'c0'])
    expect(proc.containers.map((c) => c.id)).toEqual(['c0', 'c1'])
    expect(ordenarContainers(proc)).not.toBe(proc.containers)
  })

  it('contêiner sem data vai para o fim e os sem data mantêm a ordem gravada', () => {
    expect(ids(imp([{}, { ag_carga: em(1) }]))).toEqual(['c1', 'c0'])
    expect(ids(imp([{}, {}, { ag_carga: em(1) }]))).toEqual(['c2', 'c0', 'c1'])
  })

  it('marcar uma etapa como feita não muda a ordem: vale só a data agendada', () => {
    expect(ids(imp([{ ag_carga: em(3) }, { ag_carga: em(0) }]))).toEqual(['c1', 'c0'])
    expect(ids(imp([{ ag_carga: em(3) }, { ag_carga: em(0), ag_carga_check: 'true' }]))).toEqual(['c1', 'c0'])
    expect(ids(imp([{ ag_carga: em(3), ag_carga_check: 'true' }, { ag_carga: em(0) }]))).toEqual(['c1', 'c0'])
  })

  it('contêiner com tudo cumprido continua no lugar da sua data', () => {
    expect(ids(imp([tudoFeito, { ag_carga: em(4) }]))).toEqual(['c0', 'c1'])
  })

  it('empate de data mantém a ordem gravada', () => {
    expect(ids(imp([{ ag_carga: em(1) }, { ag_carga: em(1) }, { ag_carga: em(0) }]))).toEqual(['c2', 'c0', 'c1'])
  })

  it('na baixa a devolução do vazio não entra na conta', () => {
    const cts = [{ ag_vazio: em(0) }, { ag_carga: em(2) }]
    expect(ids(imp(cts, { finalizacaoVazio: 'baixa' }))).toEqual(['c1', 'c0'])
    expect(ids(imp(cts))).toEqual(['c0', 'c1'])
  })

  it('exportação usa vazio, estufagem e depósito do cheio; o Deadline Draft não influencia', () => {
    const proc = exp([
      { id: 'a', agVazio: em(5), agVazioCheck: 'true', estufagem: em(3), deadlineDraft: em(-9) },
      { id: 'b', agCheio: em(1) },
    ])
    expect(ids(proc)).toEqual(['b', 'a'])
  })

  it('primeiroAgendamento devolve o menor horário agendado (cumprido ou não) ou null', () => {
    const proc = imp([{ ag_carga: em(3), ag_vazio: em(1) }, {}, { ag_carga: em(-1), ag_carga_check: 'true', ag_vazio: em(5) }])
    const [a, b, c] = proc.containers
    expect(primeiroAgendamento(proc, a)).toBe(new Date(2026, 9, 3, 14, 0).getTime())
    expect(primeiroAgendamento(proc, b)).toBeNull()
    expect(primeiroAgendamento(proc, c)).toBe(new Date(2026, 9, 1, 14, 0).getTime())
  })

  it('um contêiner só e processo sem contêineres não quebram', () => {
    expect(ids(imp([{}]))).toEqual(['c0'])
    expect(ordenarContainers({ type: 'import' })).toEqual([])
    expect(ordenarContainers({ type: 'export', containers: [] })).toEqual([])
  })
})

describe('contagemEtapas (a mesma conta no cartão, na tabela e na ficha)', () => {
  it('soma as etapas feitas de todos os contêineres', () => {
    expect(contagemEtapas(imp([{ gerar_cte: 'true' }, {}]))).toEqual({ feitas: 1, total: 12 })
  })
  it('sem contêiner não há etapas', () => {
    expect(contagemEtapas(imp([]))).toEqual({ feitas: 0, total: 0 })
  })
})

describe('próxima etapa (no alto da ficha)', () => {
  const ct = (id, checklist = {}) => ({ id, numero: id.toUpperCase(), checklist: { ...novoChecklistImport(), ...checklist } })

  it('é a primeira etapa que falta em algum contêiner, com quem ainda não fez', () => {
    const proc = { type: 'import', containers: [ct('a', { ag_carga_check: 'true' }), ct('b', { ag_carga: '2026-12-20T09:00' }), ct('c', { ag_carga: '2026-12-18T09:00' })] }
    expect(proximaEtapa(proc)).toEqual({
      id: 'ag_carga', titulo: 'Carregamento', data: new Date('2026-12-18T09:00').getTime(), agendamento: true, total: 3,
      pendentes: [{ id: 'c', nome: 'C' }, { id: 'b', nome: 'B' }],
    })
  })

  it('documento não tem data; contêiner sem número ganha a posição', () => {
    const proc = { type: 'import', containers: [{ ...ct('a', { ag_carga_check: 'true' }), numero: '' }] }
    expect(proximaEtapa(proc)).toMatchObject({ id: 'gerar_cte', titulo: 'Gerar CTe', data: null, agendamento: false, pendentes: [{ id: 'a', nome: 'Contêiner 1' }] })
  })

  it('não há próxima etapa com tudo feito ou sem contêiner', () => {
    expect(proximaEtapa({ type: 'import', containers: [] })).toBeNull()
    const feito = Object.fromEntries(['agVazio', 'estufagem', 'cte', 'ciot', 'mdfe', 'agCheio', 'encerrarMdfe'].map((k) => [`${k}Check`, 'true']))
    expect(proximaEtapa({ type: 'export', containers: [{ id: 'x', ...feito }] })).toBeNull()
  })
})

describe('atrasados por processo (Início)', () => {
  const now = new Date('2026-12-17T12:00:00').getTime()
  const ct = (id, numero, data) => ({ id, numero, checklist: { ag_carga: data } })
  const proc = (id, containers) => ({ id, type: 'import', status: 'active', importador: id, containers })
  const atrasados = (...procs) => atrasadosPorProcesso(agendaDoDia(procs, now).atrasados)

  it('um processo com vários contêineres atrasados é uma linha só, com o horário mais antigo', () => {
    const linhas = atrasados(
      proc('p1', [ct('a', 'AAAA 1', '2026-12-16T15:00'), ct('b', 'BBBB 2', '2026-12-15T08:00'), ct('c', 'CCCC 3', '2026-12-16T09:00')]),
      proc('p2', [ct('d', 'DDDD 4', '2026-12-16T07:00')])
    )
    expect(linhas.map((l) => [l.proc.id, l.numero, l.mais])).toEqual([['p1', 'BBBB 2', 2], ['p2', 'DDDD 4', 0]])
    expect(linhas[0].t).toBe(new Date('2026-12-15T08:00').getTime())
    expect(linhas[0].rotulo).toBe('Carregamento')
  })

  it('compromissos diferentes do mesmo contêiner: junta os nomes, sem contar o contêiner duas vezes', () => {
    const p = { id: 'x', type: 'export', status: 'active', exportador: 'X', containers: [{ id: 'a', numero: 'AAAA 1', deadlineDraft: '2026-12-15T10:00', estufagem: '2026-12-16T10:00' }] }
    const itens = [{ proc: p, t: 1, rotulo: 'Deadline Draft', numero: 'AAAA 1' }, { proc: p, t: 2, rotulo: 'Estufagem', numero: 'AAAA 1' }]
    expect(atrasadosPorProcesso(itens)).toEqual([{ proc: p, t: 1, rotulo: 'Deadline Draft e Estufagem', numero: 'AAAA 1', mais: 0 }])
  })
})

describe('grupo "Falta documento"', () => {
  const carregou = { ag_carga: em(-1), ag_carga_check: 'true', gerar_cte: 'true' }
  const grupo = (p) => grupoUrgencia(p, NOW)

  it('carregou e a próxima etapa é um documento: não é "sem data", falta documento', () => {
    expect(grupo(imp([carregou]))).toBe('documento')
    expect(grupo(imp([{ ...tudoFeito, encerrar_mdfe: '' }]))).toBe('documento')
    expect(grupo(exp([{ numero: 'X', tara: '1', lacre: '2', agVazio: em(-2), agVazioCheck: 'true', estufagem: em(-1), estufagemCheck: 'true', cteCheck: 'true', ciotCheck: '' }]))).toBe('documento')
  })
  it('falta marcar data de carregar ou devolver: continua em "sem data marcada"', () => {
    expect(grupo(imp([{}]))).toBe('semData')
    expect(grupo(imp([{ ...tudoFeito, ag_vazio: '', ag_vazio_check: '' }]))).toBe('semData')
  })
  it('com data por vir ou atrasada, a data manda', () => {
    expect(grupo(imp([{ ...carregou, ag_vazio: em(2) }]))).toBe('semana')
    expect(grupo(imp([{ ...carregou, ag_vazio: em(-1, 8) }]))).toBe('atrasados')
  })
  it('a lista mostra o grupo antes dos sem data', () => {
    const p = (id, c) => ({ ...imp([c]), id })
    expect(agruparPorUrgencia([p('a', {}), p('b', carregou)], NOW).map((g) => g.label)).toEqual(['Falta documento', 'Sem data marcada'])
  })
})

describe('data de carregamento no cartão', () => {
  it('não repete a data quando a próxima ação já é esse carregamento', () => {
    expect(carregamentoNoCard(imp([{ ag_carga: em(0) }]))).toBeNull()
    expect(carregamentoNoCard(imp([{ ag_carga: em(-1), ag_carga_check: 'true' }, { ag_carga: em(0) }]))).toBeNull()
  })
  it('já carregado: mostra a data mais antiga, que a próxima ação não diz', () => {
    expect(carregamentoNoCard(imp([{ ag_carga: em(-1), ag_carga_check: 'true' }, { ag_carga: em(-2), ag_carga_check: 'true' }]))).toBe(em(-2))
  })
  it('um contêiner carregado e outro sem data: a próxima ação é agendar, então a data fica', () => {
    expect(carregamentoNoCard(imp([{ ag_carga: em(-1), ag_carga_check: 'true' }, {}]))).toBe(em(-1))
  })
  it('exportação e importação sem data: nada', () => {
    expect(carregamentoNoCard(exp([{ agVazio: em(1) }]))).toBeNull()
    expect(carregamentoNoCard(imp([{}]))).toBeNull()
  })
})
