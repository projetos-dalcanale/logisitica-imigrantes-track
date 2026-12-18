import { describe, expect, it } from 'vitest'
import {
  aplicarEtapa,
  referenciaDoCard,
  filtrarProcessos,
  formatarDataHora,
  formatarDataHoraCurta,
  getDraftDeadlineInfo,
  getProcessProgress,
  mascaraNumeroContainer,
  novoChecklistImport,
  stepsChecklistImport,
  transportePorContainer,
  distintos,
  validarNumeroContainer,
  formatarPlacas,
  vazioDepoisDoDraft,
  etapaFeita,
  ehCargaSolta,
  identificacaoUnidade,
  fixarCargaEntregue,
  importChecklistSteps,
  terminalDevolucao,
  terminaisDeDevolucao,
  limparTerminaisDevolucao,
  atualizacaoDosDetalhes,
  linhasDePlacas,
  temPlacasAntigas,
  sugestaoDePlaca,
  ehTruck,
  exportSteps,
  etapaExportFeita,
  aplicarEtapasExport,
} from './processos'

const DIA = 86400000
const AGORA = new Date('2026-10-02T12:00:00').getTime()
const dataLocal = (ms) => {
  const d = new Date(ms)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

describe('dígito verificador ISO 6346', () => {
  it('aceita um número válido, com ou sem máscara', () => {
    // Exemplo clássico da norma: CSQU 305438-3
    expect(validarNumeroContainer('CSQU3054383')).toBe(true)
    expect(validarNumeroContainer('CSQU 305.438-3')).toBe(true)
    expect(validarNumeroContainer('csqu3054383')).toBe(true)
  })

  it('recusa um dígito verificador errado', () => {
    expect(validarNumeroContainer('CSQU3054384')).toBe(false)
  })

  it('não avalia enquanto o número está incompleto', () => {
    expect(validarNumeroContainer('')).toBeNull()
    expect(validarNumeroContainer('CSQU305')).toBeNull()
    expect(validarNumeroContainer('CSQ 3054383')).toBeNull()
  })

  it('trata resto 10 como dígito 0', () => {
    // Procura um número cujo cálculo dê resto 10 e confere que "0" é aceito.
    let achou = null
    for (let n = 0; n < 2000 && !achou; n++) {
      const base = `ABCU${String(n).padStart(6, '0')}`
      const comZero = validarNumeroContainer(base + '0')
      const algumOutro = [1, 2, 3, 4, 5, 6, 7, 8, 9].some((d) => validarNumeroContainer(base + d))
      if (comZero && !algumOutro) achou = base
    }
    expect(achou).not.toBeNull()
  })
})

describe('máscara do número do contêiner', () => {
  it('formata como ABCD 123.456-7', () => {
    expect(mascaraNumeroContainer('csqu3054383')).toBe('CSQU 305.438-3')
  })
  it('formata parcialmente enquanto digita', () => {
    expect(mascaraNumeroContainer('CSQU')).toBe('CSQU')
    expect(mascaraNumeroContainer('CSQU30')).toBe('CSQU 30')
    expect(mascaraNumeroContainer('CSQU3054')).toBe('CSQU 305.4')
  })
  it('aceita colagem fora de ordem e corta o excesso', () => {
    expect(mascaraNumeroContainer('305 CSQU 438-3 99')).toBe('CSQU 305.438-3')
  })
})

describe('checklist de importação', () => {
  it('cria checklist zerado com os campos de confirmação dos agendamentos', () => {
    const c = novoChecklistImport()
    expect(c).toMatchObject({ ag_carga: '', ag_carga_check: '', gerar_cte: '', ag_vazio: '', ag_vazio_check: '' })
  })
  it('esconde o Agendamento de Vazio quando é baixa de contêiner', () => {
    expect(stepsChecklistImport({ finalizacaoVazio: 'baixa' }).map((s) => s.id)).not.toContain('ag_vazio')
    expect(stepsChecklistImport({}).map((s) => s.id)).toContain('ag_vazio')
  })
  it('na baixa, "Carga entregue" vem depois de Encerrar MDFE; na devolução não aparece', () => {
    const baixa = stepsChecklistImport({ finalizacaoVazio: 'baixa' }).map((s) => s.id)
    expect(baixa.slice(-2)).toEqual(['encerrar_mdfe', 'carga_entregue'])
    expect(stepsChecklistImport({}).map((s) => s.id)).not.toContain('carga_entregue')
  })
})

describe('carga solta', () => {
  const solta = { type: 'import', modalidade: 'solta', carga: ' 104 caixas ', containers: [{ numero: '' }] }

  it('só vale na importação', () => {
    expect(ehCargaSolta(solta)).toBe(true)
    expect(ehCargaSolta({ ...solta, type: 'export' })).toBe(false)
    expect(ehCargaSolta({ type: 'import' })).toBe(false)
  })

  it('segue as etapas da baixa, mesmo sem finalizacaoVazio', () => {
    const ids = stepsChecklistImport(solta).map((s) => s.id)
    expect(ids).toContain('carga_entregue')
    expect(ids).not.toContain('ag_vazio')
  })

  it('aparece pela descrição da carga', () => {
    expect(identificacaoUnidade(solta)).toBe('104 caixas')
    expect(identificacaoUnidade({ ...solta, carga: '' })).toBe('Carga solta')
    expect(identificacaoUnidade({ type: 'import' }, { numero: 'MSCU 123' })).toBe('MSCU 123')
  })

  it('a busca encontra pela descrição', () => {
    expect(filtrarProcessos([{ ...solta, status: 'active', createdAt: '2026-10-01' }], 'import', 'caixas')).toHaveLength(1)
  })
})

describe('carga entregue em contêineres antigos', () => {
  const passo = importChecklistSteps.find((s) => s.id === 'carga_entregue')

  it('sem o campo, MDFE encerrado conta como carga entregue', () => {
    expect(etapaFeita({ checklist: { encerrar_mdfe: 'true' } }, passo)).toBe(true)
    expect(etapaFeita({ checklist: { encerrar_mdfe: '' } }, passo)).toBe(false)
  })

  it('com o campo gravado, vale só o que foi marcado', () => {
    expect(etapaFeita({ checklist: { encerrar_mdfe: 'true', carga_entregue: '' } }, passo)).toBe(false)
    expect(etapaFeita({ checklist: { carga_entregue: 'true' } }, passo)).toBe(true)
    expect(etapaFeita({ checklist: novoChecklistImport() }, passo)).toBe(false)
  })

  it('a primeira gravação fixa o valor que o contêiner já mostrava', () => {
    expect(fixarCargaEntregue({ encerrar_mdfe: 'true' }).carga_entregue).toBe('true')
    expect(fixarCargaEntregue({ encerrar_mdfe: '' }).carga_entregue).toBe('')
    expect(fixarCargaEntregue({ carga_entregue: '' })).toEqual({ carga_entregue: '' })
  })
})

describe('progresso do processo', () => {
  it('é 0 sem contêineres', () => {
    expect(getProcessProgress({ type: 'import', containers: [] })).toBe(0)
  })

  it('importação: conta etapas marcadas e agendamentos confirmados', () => {
    const proc = {
      type: 'import',
      containers: [{ checklist: { ...novoChecklistImport(), gerar_cte: 'true', ag_carga_check: 'true', ag_carga: '2026-10-02T10:00' } }],
    }
    expect(getProcessProgress(proc)).toBe(33) // 2 de 6
  })

  it('importação com baixa: não conta o Agendamento de Vazio', () => {
    const checklist = { ag_carga_check: 'true', gerar_cte: 'true', gerar_ciot: 'true', gerar_mdfe: 'true', encerrar_mdfe: 'true' }
    expect(getProcessProgress({ type: 'import', finalizacaoVazio: 'baixa', containers: [{ checklist }] })).toBe(100)
    expect(getProcessProgress({ type: 'import', containers: [{ checklist }] })).toBe(83)
  })

  it('exportação: conta só as etapas marcadas (prazos são informativos)', () => {
    const ct = { deadlineDraft: 'x', deadlineCarga: 'x', agVazio: 'x', agVazioCheck: 'true', estufagem: 'x', agCheio: 'x' }
    expect(getProcessProgress({ type: 'export', containers: [ct] })).toBe(14) // 1 de 7
    expect(getProcessProgress({ type: 'export', containers: [{ ...ct, estufagemCheck: 'true', cteCheck: 'true' }] })).toBe(43) // 3 de 7
  })

  it('exportação de antes dos documentos: com o cheio depositado continua em 100%', () => {
    const ct = { agVazioCheck: 'true', estufagemCheck: 'true', agCheioCheck: 'true' }
    expect(getProcessProgress({ type: 'export', containers: [ct] })).toBe(100)
  })
})

describe('documentos da exportação', () => {
  const passo = (id) => exportSteps.find((s) => s.id === id)
  const NOVO = { cteCheck: '', ciotCheck: '', mdfeCheck: '', encerrarMdfeCheck: '' }
  const documentos = ['gerar_cte', 'gerar_ciot', 'gerar_mdfe', 'encerrar_mdfe'].map(passo)

  it('ficam entre a estufagem e o depósito; o encerramento vem depois dele', () => {
    expect(exportSteps.map((s) => s.id)).toEqual(['agVazio', 'estufagem', 'gerar_cte', 'gerar_ciot', 'gerar_mdfe', 'agCheio', 'encerrar_mdfe'])
  })

  it('contêiner antigo: sem os campos, conta como feito só com o cheio depositado', () => {
    expect(documentos.every((s) => etapaExportFeita({ agCheioCheck: 'true' }, s))).toBe(true)
    expect(documentos.some((s) => etapaExportFeita({ agCheioCheck: '' }, s))).toBe(false)
  })

  it('a regra de contêiner antigo não vale para as etapas que já existiam', () => {
    expect(etapaExportFeita({ agCheioCheck: 'true' }, passo('estufagem'))).toBe(false)
  })

  it('com o campo gravado, vale só o que foi marcado', () => {
    expect(etapaExportFeita({ ...NOVO, agCheioCheck: 'true' }, passo('gerar_cte'))).toBe(false)
    expect(etapaExportFeita({ ...NOVO, cteCheck: 'true' }, passo('gerar_cte'))).toBe(true)
  })

  const AGORA_ISO = '2026-11-10T12:00:00.000Z'

  it('marca e desmarca guardando quando foi concluído', () => {
    const feito = aplicarEtapasExport({ ...NOVO }, [passo('gerar_cte')], true, AGORA_ISO)
    expect(feito).toMatchObject({ cteCheck: 'true', cteCheckEm: AGORA_ISO })
    expect(aplicarEtapasExport(feito, [passo('gerar_cte')], false, AGORA_ISO)).toMatchObject({ cteCheck: '', cteCheckEm: '' })
  })

  it('marcar vários de uma vez mantém o horário de quem já estava feito', () => {
    const antes = { ...NOVO, cteCheck: 'true', cteCheckEm: 'antes' }
    const depois = aplicarEtapasExport(antes, ['gerar_cte', 'gerar_ciot', 'gerar_mdfe'].map(passo), true, AGORA_ISO)
    expect(depois).toMatchObject({ cteCheck: 'true', cteCheckEm: 'antes', ciotCheck: 'true', ciotCheckEm: AGORA_ISO, mdfeCheck: 'true' })
  })

  it('contêiner antigo em andamento: depositar o cheio não marca os documentos', () => {
    const antigo = { agVazioCheck: 'true', estufagemCheck: 'true', agCheioCheck: '' }
    const depois = aplicarEtapasExport(antigo, [passo('agCheio')], true, AGORA_ISO)
    expect(depois.agCheioCheck).toBe('true')
    expect(documentos.some((s) => etapaExportFeita(depois, s))).toBe(false)
  })

  it('contêiner antigo concluído: desmarcar o depósito mantém os documentos feitos', () => {
    const depois = aplicarEtapasExport({ agCheioCheck: 'true' }, [passo('agCheio')], false, AGORA_ISO)
    expect(depois.agCheioCheck).toBe('')
    expect(documentos.every((s) => etapaExportFeita(depois, s))).toBe(true)
  })
})

describe('aviso de Deadline Draft', () => {
  const exp = (containers, extra = {}) => ({ type: 'export', status: 'active', containers, ...extra })

  it('avisa com 1, 2 e 3 dias de antecedência', () => {
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA + 0.5 * DIA) }]), AGORA)).toEqual({ nivel: 'urgente', texto: 'Draft vence em 1 dia' })
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA + 1.5 * DIA) }]), AGORA).nivel).toBe('atencao')
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA + 2.5 * DIA) }]), AGORA).nivel).toBe('aviso')
  })

  it('não avisa com mais de 3 dias', () => {
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA + 5 * DIA) }]), AGORA)).toBeNull()
  })

  it('marca atrasado e conta os dias', () => {
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA - 2.5 * DIA) }]), AGORA)).toEqual({ nivel: 'atrasado', texto: 'Draft atrasado há 2 dias' })
    expect(getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA - 3600000) }]), AGORA).texto).toBe('Draft venceu hoje')
  })

  it('usa o prazo mais próximo entre os contêineres', () => {
    const info = getDraftDeadlineInfo(exp([{ deadlineDraft: dataLocal(AGORA + 2.5 * DIA) }, { deadlineDraft: dataLocal(AGORA + 0.5 * DIA) }]), AGORA)
    expect(info.nivel).toBe('urgente')
  })

  it('ignora contêiner com Draft cumprido (número, tara e lacre)', () => {
    const cumprido = { deadlineDraft: dataLocal(AGORA - DIA), numero: 'CSQU 305.438-3', tara: '3800', lacre: 'L1' }
    expect(getDraftDeadlineInfo(exp([cumprido]), AGORA)).toBeNull()
  })

  it('não avisa em importação nem em arquivados', () => {
    const c = [{ deadlineDraft: dataLocal(AGORA + 0.5 * DIA) }]
    expect(getDraftDeadlineInfo({ type: 'import', status: 'active', containers: c }, AGORA)).toBeNull()
    expect(getDraftDeadlineInfo(exp(c, { status: 'archived' }), AGORA)).toBeNull()
  })
})

describe('filtro e busca de processos', () => {
  const lista = [
    { id: 'a', type: 'import', status: 'active', createdAt: '2026-09-01', importador: 'PRIME MED', armador: 'CMA CGM', containers: [{ numero: 'CMAU 713.196-4' }] },
    { id: 'b', type: 'import', status: 'active', createdAt: '2026-09-20', importador: 'NOVA QUÍMICA', armador: 'MSC', containers: [] },
    { id: 'c', type: 'export', status: 'active', createdAt: '2026-09-10', exportador: 'BR BEAUTY', booking: '13565591', containers: [] },
    { id: 'd', type: 'import', status: 'archived', createdAt: '2026-08-01', importador: 'ANTIGO', containers: [] },
  ]

  it('separa por aba e ordena do mais novo para o mais antigo', () => {
    expect(filtrarProcessos(lista, 'import', '').map((p) => p.id)).toEqual(['b', 'a'])
    expect(filtrarProcessos(lista, 'export', '').map((p) => p.id)).toEqual(['c'])
    expect(filtrarProcessos(lista, 'archive', '').map((p) => p.id)).toEqual(['d'])
  })

  it('busca por armador, contêiner e booking, sem diferenciar maiúsculas', () => {
    expect(filtrarProcessos(lista, 'import', 'msc').map((p) => p.id)).toEqual(['b'])
    expect(filtrarProcessos(lista, 'import', 'cmau 713').map((p) => p.id)).toEqual(['a'])
    expect(filtrarProcessos(lista, 'export', '13565').map((p) => p.id)).toEqual(['c'])
  })

  it('acha sem pontuação, sem acento e copiando o documento do cartão', () => {
    expect(filtrarProcessos(lista, 'import', 'CMAU7131964').map((p) => p.id)).toEqual(['a'])
    expect(filtrarProcessos(lista, 'import', 'quimica').map((p) => p.id)).toEqual(['b'])
    expect(filtrarProcessos(lista, 'export', 'Booking 13565591').map((p) => p.id)).toEqual(['c'])
    const di = { id: 'e', type: 'import', status: 'active', createdAt: '2026-09-01', documentoTipo: 'DI', documentoNumero: '26/0041237-5' }
    expect(filtrarProcessos([di], 'import', 'DI 26/0041237-5').map((p) => p.id)).toEqual(['e'])
  })
})

describe('retirada do vazio x Deadline Draft', () => {
  it('avisa quando o vazio fica depois (ou na mesma hora) do Draft', () => {
    expect(vazioDepoisDoDraft('2026-10-06T10:00', '2026-10-05T08:00')).toBe(true)
    expect(vazioDepoisDoDraft('2026-10-05T08:00', '2026-10-05T08:00')).toBe(true)
    expect(vazioDepoisDoDraft('2026-10-04T10:00', '2026-10-05T08:00')).toBe(false)
  })

  it('não avisa sem uma das datas', () => {
    expect(vazioDepoisDoDraft('2026-10-06T10:00', '')).toBe(false)
    expect(vazioDepoisDoDraft('', '2026-10-05T08:00')).toBe(false)
  })
})

describe('placas', () => {
  it('formata Mercosul e antiga com hífen, em maiúsculas', () => {
    expect(formatarPlacas('abc1d23')).toBe('ABC-1D23')
    expect(formatarPlacas('ABC 1234')).toBe('ABC-1234')
    expect(formatarPlacas('ABC-1D23')).toBe('ABC-1D23')
  })

  it('formata várias placas e não mexe no resto', () => {
    expect(formatarPlacas('ABC1D23 / XYZ9A87 (carreta)')).toBe('ABC-1D23 / XYZ-9A87 (carreta)')
    expect(formatarPlacas('a definir')).toBe('a definir')
    expect(formatarPlacas('')).toBe('')
  })
})

describe('datas', () => {
  it('formata data e hora no padrão brasileiro', () => {
    expect(formatarDataHora('2026-09-20T14:30')).toBe('20/09/2026 14:30')
    expect(formatarDataHoraCurta('2026-09-20T14:30')).toBe('20/09 14:30')
  })
  it('lida com valores vazios ou inválidos', () => {
    expect(formatarDataHora('')).toBe('—')
    expect(formatarDataHora('abc')).toBe('—')
    expect(formatarDataHoraCurta('')).toBeNull()
  })
})

describe('motorista e placas por contêiner', () => {
  it('com um contêiner, usa o motorista do processo', () => {
    const proc = { motorista: 'João', placas: 'ABC1D23', containers: [{ id: 'c1', numero: 'CSQU 305.438-3' }] }
    expect(transportePorContainer(proc)).toEqual([
      { ctId: 'c1', numero: 'CSQU 305.438-3', motorista: 'João', placas: 'ABC1D23', placaCavalo: '', placaCarreta: '', placasAntigas: 'ABC1D23', truck: false },
    ])
  })

  it('com vários contêineres, cada um tem o seu e os vazios herdam o do processo', () => {
    const proc = {
      motorista: 'João',
      placas: 'ABC1D23',
      containers: [
        { id: 'c1', numero: 'A', motorista: 'Carlos', placas: 'QWE4R56' },
        { id: 'c2', numero: 'B', motorista: '', placas: '' },
      ],
    }
    expect(transportePorContainer(proc).map((t) => [t.motorista, t.placas])).toEqual([
      ['Carlos', 'QWE4R56'],
      ['João', 'ABC1D23'],
    ])
  })

  it('processo sem contêiner ainda mostra o motorista do processo', () => {
    expect(transportePorContainer({ motorista: 'João', containers: [] })[0].motorista).toBe('João')
  })

  it('lista valores distintos, sem vazios', () => {
    expect(distintos(['João', ' João ', '', null, 'Carlos'])).toEqual(['João', 'Carlos'])
  })

  it('a busca encontra o motorista de um contêiner', () => {
    const lista = [{ id: 'x', type: 'import', status: 'active', createdAt: '2026-10-01', containers: [{ numero: 'A', motorista: 'Carlos Lima', placas: 'QWE4R56' }] }]
    expect(filtrarProcessos(lista, 'import', 'carlos').map((p) => p.id)).toEqual(['x'])
    expect(filtrarProcessos(lista, 'import', 'qwe4').map((p) => p.id)).toEqual(['x'])
  })
})

describe('terminal de devolução por contêiner', () => {
  const imp = (containers, extra = {}) => ({
    type: 'import', finalizacaoVazio: 'devolucao', termVazio: 'Depot Sul', containers, ...extra,
  })

  it('com 2 contêineres, cada um usa o seu terminal e quem não tem usa o do processo', () => {
    const p = imp([{ id: 'a', termVazio: 'Depot Norte' }, { id: 'b' }])
    expect(terminalDevolucao(p, p.containers[0])).toBe('Depot Norte')
    expect(terminalDevolucao(p, p.containers[1])).toBe('Depot Sul')
  })

  it('com 1 contêiner vale o do processo; o do contêiner esquecido só entra se o processo não tiver', () => {
    const esquecido = imp([{ id: 'a', termVazio: 'Depot Norte' }])
    expect(terminalDevolucao(esquecido, esquecido.containers[0])).toBe('Depot Sul')
    const semProcesso = imp([{ id: 'a', termVazio: 'Depot Norte' }], { termVazio: '' })
    expect(terminalDevolucao(semProcesso, semProcesso.containers[0])).toBe('Depot Norte')
  })

  it('baixa, carga solta e exportação não têm terminal de devolução', () => {
    const ct = { id: 'a', termVazio: 'Depot Norte' }
    expect(terminalDevolucao(imp([ct], { finalizacaoVazio: 'baixa' }), ct)).toBe('')
    expect(terminalDevolucao(imp([ct], { modalidade: 'solta' }), ct)).toBe('')
    expect(terminalDevolucao(imp([ct], { type: 'export' }), ct)).toBe('')
  })

  it('sem terminal em lugar nenhum devolve texto vazio, e tira os espaços das pontas', () => {
    const vazio = imp([{ id: 'a' }, { id: 'b' }], { termVazio: undefined })
    expect(terminalDevolucao(vazio, vazio.containers[0])).toBe('')
    expect(typeof terminalDevolucao(vazio, vazio.containers[1])).toBe('string')
    const espacos = imp([{ id: 'a', termVazio: '  Depot Norte ' }, { id: 'b' }])
    expect(terminalDevolucao(espacos, espacos.containers[0])).toBe('Depot Norte')
  })

  it('lista os terminais distintos e preenchidos do processo', () => {
    const dif = imp([{ id: 'a' }, { id: 'b', termVazio: 'Depot Norte' }])
    expect(terminaisDeDevolucao(dif)).toEqual(['Depot Sul', 'Depot Norte'])
    const iguais = imp([{ id: 'a', termVazio: 'Depot Sul' }, { id: 'b' }])
    expect(terminaisDeDevolucao(iguais)).toEqual(['Depot Sul'])
    expect(terminaisDeDevolucao(imp([]))).toEqual(['Depot Sul'])
    expect(terminaisDeDevolucao(imp([], { termVazio: '' }))).toEqual([])
    expect(terminaisDeDevolucao(imp([{ id: 'a' }], { finalizacaoVazio: 'baixa' }))).toEqual([])
  })

  it('limpa o terminal dos contêineres sem alterar a lista original nem os outros campos', () => {
    const lista = [{ id: 'a', numero: 'X1', termVazio: 'Depot Norte' }, { id: 'b', numero: 'X2' }]
    const limpa = limparTerminaisDevolucao(lista)
    expect(limpa).toEqual([{ id: 'a', numero: 'X1', termVazio: '' }, { id: 'b', numero: 'X2' }])
    expect(lista[0].termVazio).toBe('Depot Norte')
  })

  describe('gravação dos Detalhes', () => {
    const dados = { importador: 'Agro', armador: 'MSC', termVazio: 'Depot Sul', finalizacaoVazio: 'devolucao' }

    it('ao passar para Baixa apaga o terminal do processo e o de cada contêiner', () => {
      const proc = { containers: [{ id: 'a', termVazio: 'Depot Norte' }, { id: 'b' }] }
      expect(atualizacaoDosDetalhes(proc, { ...dados, finalizacaoVazio: 'baixa' })).toEqual({
        ...dados,
        finalizacaoVazio: 'baixa',
        termVazio: '',
        containers: [{ id: 'a', termVazio: '' }, { id: 'b' }],
      })
    })

    it('em Baixa sem terminal nos contêineres não regrava os contêineres (evita sobrescrever edições de outra pessoa)', () => {
      const proc = { containers: [{ id: 'a' }, { id: 'b', termVazio: '' }] }
      const patch = atualizacaoDosDetalhes(proc, { ...dados, finalizacaoVazio: 'baixa' })
      expect(patch).toEqual({ ...dados, finalizacaoVazio: 'baixa', termVazio: '' })
      expect('containers' in patch).toBe(false)
    })

    it('em Devolução grava os dados como vieram, sem mexer nos contêineres', () => {
      const proc = { containers: [{ id: 'a', termVazio: 'Depot Norte' }] }
      const patch = atualizacaoDosDetalhes(proc, dados)
      expect(patch).toEqual(dados)
      expect('containers' in patch).toBe(false)
    })

    it('processo sem contêineres em Baixa só apaga o terminal do processo', () => {
      expect(atualizacaoDosDetalhes({}, { ...dados, finalizacaoVazio: 'baixa' })).toEqual({ ...dados, finalizacaoVazio: 'baixa', termVazio: '' })
    })
  })
})

describe('placa cavalo e placa carreta', () => {
  const proc = (containers, extra = {}) => ({ type: 'import', containers, ...extra })
  const dos = (p, i = 0) => transportePorContainer(p)[i]

  it('com um contêiner valem as placas do processo, e as do contêiner só se o processo não tiver', () => {
    const p = proc([{ id: 'a', placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' }], { placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' })
    expect(dos(p)).toMatchObject({ placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' })
    const semProcesso = proc([{ id: 'a', placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' }])
    expect(dos(semProcesso)).toMatchObject({ placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' })
  })

  it('com vários contêineres cada um usa as suas e quem não tem usa as do processo', () => {
    const p = proc([{ id: 'a', placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' }, { id: 'b' }], { placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' })
    expect(dos(p, 0)).toMatchObject({ placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' })
    expect(dos(p, 1)).toMatchObject({ placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' })
  })

  it('o texto combinado separa cavalo e carreta, e funciona com só uma das duas', () => {
    expect(dos(proc([{ id: 'a' }], { placaCavalo: 'ABC1D23', placaCarreta: 'XYZ9K88' })).placas).toBe('ABC1D23 / XYZ9K88')
    const soCarreta = dos(proc([{ id: 'a' }], { placaCarreta: 'XYZ9K88' }))
    expect([soCarreta.placas, soCarreta.placaCavalo, soCarreta.placaCarreta]).toEqual(['XYZ9K88', '', 'XYZ9K88'])
    expect(dos(proc([{ id: 'a' }], { placaCavalo: ' ABC1D23 ' })).placas).toBe('ABC1D23')
  })

  it('processo só com o texto antigo continua mostrando esse texto', () => {
    const p = proc([{ id: 'a' }], { placas: 'ABC1D23 / XYZ9K88' })
    expect(dos(p)).toMatchObject({ placas: 'ABC1D23 / XYZ9K88', placasAntigas: 'ABC1D23 / XYZ9K88', placaCavalo: '', placaCarreta: '' })
    expect(temPlacasAntigas(p)).toBe(true)
  })

  it('preenchendo só o cavalo (ou só a carreta) o texto antigo deixa de valer, mas não é apagado', () => {
    const p = proc([{ id: 'a' }], { placas: 'ABC1D23 / XYZ9K88', placaCavalo: 'AAA1A11' })
    expect(temPlacasAntigas(p)).toBe(false)
    expect(dos(p).placas).toBe('AAA1A11')
    expect(p.placas).toBe('ABC1D23 / XYZ9K88')
    expect(temPlacasAntigas({ placas: 'x', placaCarreta: 'BBB2B22' })).toBe(false)
  })

  it('contêiner só com o texto antigo, no processo com vários, usa o dele', () => {
    const p = proc([{ id: 'a', placas: 'QWE4R56' }, { id: 'b' }], { placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' })
    expect(dos(p, 0).placas).toBe('QWE4R56')
    expect(dos(p, 1).placas).toBe('AAA1A11 / BBB2B22')
  })

  it('sem placa em lugar nenhum devolve texto vazio', () => {
    const t = dos(proc([{ id: 'a' }, { id: 'b' }]))
    expect([t.placas, t.placaCavalo, t.placaCarreta, t.placasAntigas]).toEqual(['', '', '', ''])
    expect(temPlacasAntigas({})).toBe(false)
    expect(temPlacasAntigas(undefined)).toBe(false)
  })

  it('linhas para tela e PDF: cavalo e carreta, ou "Placas" quando só há o texto antigo', () => {
    expect(linhasDePlacas({ placaCavalo: 'ABC1D23', placaCarreta: '', placasAntigas: '' })).toEqual([['Placa cavalo', 'ABC1D23'], ['Placa carreta', '']])
    expect(linhasDePlacas({ placaCavalo: '', placaCarreta: '', placasAntigas: 'ABC1D23' })).toEqual([['Placas', 'ABC1D23']])
    expect(linhasDePlacas({ placaCavalo: '', placaCarreta: '', placasAntigas: '' })).toEqual([['Placa cavalo', ''], ['Placa carreta', '']])
  })

  it('truck: uma placa só; carga solta é sempre truck', () => {
    const solta = { type: 'import', modalidade: 'solta', placaCavalo: 'ABC1D23', placaCarreta: 'XYZ9K88', containers: [{ id: 'c1' }] }
    expect(ehTruck(solta, solta.containers[0])).toBe(true)
    const t = transportePorContainer(solta)[0]
    expect([t.truck, t.placas, t.placaCarreta]).toEqual([true, 'ABC1D23', ''])
    expect(linhasDePlacas(t)).toEqual([['Placa truck', 'ABC1D23']])

    const vinte = { type: 'import', veiculo: 'truck', placaCavalo: 'ABC1D23', placaCarreta: 'XYZ9K88', containers: [{ id: 'c1' }] }
    expect(transportePorContainer(vinte)[0].placas).toBe('ABC1D23')
    // Voltando para carreta, a placa da carreta guardada aparece de novo.
    expect(transportePorContainer({ ...vinte, veiculo: '' })[0].placas).toBe('ABC1D23 / XYZ9K88')
  })

  it('truck com vários contêineres: cada um marca o seu, quem não marcou usa o do processo', () => {
    const p = {
      type: 'export',
      veiculo: 'truck',
      containers: [
        { id: 'a', placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' },
        { id: 'b', veiculo: '', placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44' },
      ],
    }
    expect(transportePorContainer(p).map((t) => [t.truck, t.placas])).toEqual([
      [true, 'AAA1A11'],
      [false, 'CCC3C33 / DDD4D44'],
    ])
  })

  it('a busca encontra a placa nova do processo e a do contêiner', () => {
    const lista = [
      { id: 'p', type: 'import', status: 'active', createdAt: '2026-10-01', placaCavalo: 'AAA1A11', containers: [] },
      { id: 'c', type: 'import', status: 'active', createdAt: '2026-10-02', containers: [{ numero: 'A', placaCarreta: 'ZZZ9Z99' }] },
    ]
    expect(filtrarProcessos(lista, 'import', 'aaa1a11').map((x) => x.id)).toEqual(['p'])
    expect(filtrarProcessos(lista, 'import', 'zzz9z99').map((x) => x.id)).toEqual(['c'])
  })
})

describe('sugestão de placa no contêiner (placeholder da ficha)', () => {
  const ct = (extra = {}) => ({ id: 'a', ...extra })

  it('processo antigo com vários contêineres: o texto antigo do processo aparece como sugestão no cavalo', () => {
    const proc = { placas: 'ABC1D23 / XYZ9K88' }
    expect(sugestaoDePlaca(proc, ct(), 'cavalo')).toBe('ABC1D23 / XYZ9K88')
    expect(sugestaoDePlaca(proc, ct(), 'carreta')).toBe('')
  })

  it('processo com cavalo e carreta: cada campo sugere o do processo', () => {
    const proc = { placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22', placas: 'texto antigo' }
    expect(sugestaoDePlaca(proc, ct(), 'cavalo')).toBe('AAA1A11')
    expect(sugestaoDePlaca(proc, ct(), 'carreta')).toBe('BBB2B22')
  })

  it('contêiner que já tem alguma placa (nova ou antiga) não mostra sugestão: não herda campo a campo', () => {
    const proc = { placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22' }
    expect(sugestaoDePlaca(proc, ct({ placaCarreta: 'CCC3C33' }), 'cavalo')).toBe('')
    expect(sugestaoDePlaca(proc, ct({ placaCavalo: 'CCC3C33' }), 'carreta')).toBe('')
    expect(sugestaoDePlaca(proc, ct({ placas: 'QWE4R56' }), 'cavalo')).toBe('')
  })

  it('sem placa em lugar nenhum não sugere nada', () => {
    expect(sugestaoDePlaca({}, ct(), 'cavalo')).toBe('')
    expect(sugestaoDePlaca({}, ct(), 'carreta')).toBe('')
  })
})

describe('referenciaDoCard', () => {
  it('exportação mostra a referência sem espaços nas pontas', () => {
    expect(referenciaDoCard({ type: 'export', referencia: ' FAT 26151 ' })).toBe('FAT 26151')
  })

  it('exportação sem referência (ou só espaços) não mostra nada', () => {
    expect(referenciaDoCard({ type: 'export', referencia: '   ' })).toBe('')
    expect(referenciaDoCard({ type: 'export' })).toBe('')
  })

  it('importação não mostra referência', () => {
    expect(referenciaDoCard({ type: 'import', referencia: 'X' })).toBe('')
  })
})

describe('marcar uma etapa em vários contêineres', () => {
  const AGORA = '2026-12-17T15:00:00.000Z'

  it('importação: marca só os escolhidos e guarda quando foi', () => {
    const proc = { type: 'import', containers: ['a', 'b', 'c'].map((id) => ({ id, checklist: novoChecklistImport() })) }
    const cts = aplicarEtapa(proc, 'ag_carga', ['a', 'c'], true, AGORA)
    expect(cts.map((c) => c.checklist.ag_carga_check)).toEqual(['true', '', 'true'])
    expect(cts[0].checklist.ag_carga_check_em).toBe(AGORA)
    expect(cts[1]).toBe(proc.containers[1])
    expect(proc.containers[0].checklist.ag_carga_check).toBe('')
  })

  it('exportação: marca e desfaz', () => {
    const proc = { type: 'export', containers: [{ id: 'a', agVazioCheck: '' }] }
    const marcados = aplicarEtapa(proc, 'agVazio', ['a'], true, AGORA)
    expect(marcados[0]).toMatchObject({ agVazioCheck: 'true', agVazioCheckEm: AGORA })
    expect(aplicarEtapa({ ...proc, containers: marcados }, 'agVazio', ['a'], false, AGORA)[0]).toMatchObject({ agVazioCheck: '', agVazioCheckEm: '' })
  })
})
