import { describe, expect, it } from 'vitest'
import { agendaPendencias, blocosPorDia, comRotulosAtuais, destacada, rotulosParaGravar, diaLocal, novaPendencia, opcoesDeProcesso, quandoDia, reordenarDia, rotuloDoVinculo, rotuloProcesso, validarPendencia, vinculoEscolhido } from './pendencias'

// Quinta-feira, 22 out 2026, 10:00 (horário local).
const NOW = new Date(2026, 9, 22, 10, 0).getTime()

// Pendência de teste: `data` no formato AAAA-MM-DD.
const p = (data, extra = {}) => ({ id: `${data}-${Math.random()}`, titulo: 'Encerrar MDFE', data, feito: false, feitoEm: null, createdAt: '2026-10-20T08:00:00.000Z', ...extra })
const ids = (lista) => lista.map((x) => x.id)

describe('dia local', () => {
  it('usa o dia do fuso local, não o de UTC', () => {
    // 23:30 em São Paulo já é o dia seguinte em UTC: a pendência tem que cair no dia local.
    const tarde = new Date(2026, 9, 22, 23, 30).getTime()
    // Pré-condição: os testes rodam no fuso de São Paulo (vite.config.js, test.env.TZ). Em UTC este
    // horário ainda seria dia 22 e o teste não distinguiria "dia local" de "dia em UTC".
    expect(new Date(tarde).toISOString().slice(0, 10)).toBe('2026-10-23')
    expect(diaLocal(tarde)).toBe('2026-10-22')
    expect(diaLocal(new Date(2026, 0, 5, 0, 5).getTime())).toBe('2026-01-05')
  })

  it('nova pendência começa vazia, para hoje e sem vínculo', () => {
    expect(novaPendencia(NOW)).toEqual({
      titulo: '', data: '2026-10-22', feito: false, feitoEm: null, feitoPor: null, processoId: null, processoRotulo: null,
    })
  })
})

describe('validação', () => {
  it('título vazio, só com espaços ou com mais de 200 caracteres não vale', () => {
    expect(validarPendencia({ titulo: '', data: '2026-10-22' })).toEqual(expect.any(String))
    expect(validarPendencia({ titulo: '   ', data: '2026-10-22' })).toEqual(expect.any(String))
    const longo = validarPendencia({ titulo: 'x'.repeat(201), data: '2026-10-22' })
    expect(longo).toEqual(expect.any(String))
    expect(longo).not.toBe(validarPendencia({ titulo: '', data: '2026-10-22' }))
  })

  it('título de 200 caracteres e dia certo valem; título com espaços nas pontas é contado sem eles', () => {
    expect(validarPendencia({ titulo: 'x'.repeat(200), data: '2026-10-22' })).toBeNull()
    expect(validarPendencia({ titulo: ` ${'x'.repeat(200)} `, data: '2026-10-22' })).toBeNull()
  })

  it('dia vazio, em outro formato ou que não existe não vale', () => {
    for (const data of ['', '22/10/2026', '2026-13-40', '2026-02-30', undefined]) {
      expect(validarPendencia({ titulo: 'Ligar para o terminal', data })).toEqual(expect.any(String))
    }
  })
})

describe('destaque', () => {
  it('vale só enquanto a pendência está aberta; as antigas, sem o campo, não têm', () => {
    expect(destacada(p('2026-10-22', { destaque: true }))).toBe(true)
    expect(destacada(p('2026-10-22', { destaque: true, feito: true }))).toBe(false)
    expect(destacada(p('2026-10-22', { destaque: false }))).toBe(false)
    expect(destacada(p('2026-10-22'))).toBe(false)
  })
})

describe('agenda das pendências', () => {
  it('ontem é atrasada, hoje NÃO é atrasada, amanhã e depois de amanhã ficam em seus grupos', () => {
    const ontem = p('2026-10-21')
    const hoje = p('2026-10-22')
    const amanha = p('2026-10-23')
    const depois = p('2026-10-24')
    const a = agendaPendencias([depois, amanha, hoje, ontem], NOW)
    expect(ids(a.atrasadas)).toEqual([ontem.id])
    expect(ids(a.hoje)).toEqual([hoje.id])
    expect(ids(a.amanha)).toEqual([amanha.id])
    expect(ids(a.proximas)).toEqual([depois.id])
    expect(a.feitas).toEqual([])
  })

  it('pendência não feita de 40 dias atrás continua em Atrasadas', () => {
    const velha = p('2026-09-12')
    expect(ids(agendaPendencias([velha], NOW).atrasadas)).toEqual([velha.id])
  })

  it('feita recentemente vai só para "feitas", mesmo com data futura; feita há mais de 7 dias some', () => {
    const recente = p('2026-10-21', { feito: true, feitoEm: new Date(2026, 9, 20, 9, 0).toISOString() })
    const futuraFeita = p('2026-10-30', { feito: true, feitoEm: new Date(2026, 9, 22, 8, 0).toISOString() })
    const antiga = p('2026-10-01', { feito: true, feitoEm: new Date(2026, 9, 14, 9, 0).toISOString() })
    const a = agendaPendencias([recente, futuraFeita, antiga], NOW)
    expect(ids(a.feitas)).toEqual([futuraFeita.id, recente.id]) // da mais recente para a mais antiga
    expect([a.atrasadas, a.hoje, a.amanha, a.proximas].every((g) => g.length === 0)).toBe(true)
  })

  it('ordena por dia e, no empate, por quem foi criada primeiro', () => {
    const b = p('2026-10-25', { createdAt: '2026-10-21T10:00:00.000Z' })
    const a = p('2026-10-25', { createdAt: '2026-10-20T10:00:00.000Z' })
    const c = p('2026-10-24')
    expect(ids(agendaPendencias([b, a, c], NOW).proximas)).toEqual([c.id, a.id, b.id])
  })

  it('no mesmo dia, a ordem arrastada vem antes; quem não tem posição fica no fim, por criação', () => {
    const semOrdemVelha = p('2026-10-22', { createdAt: '2026-10-20T10:00:00.000Z' })
    const semOrdemNova = p('2026-10-22', { createdAt: '2026-10-21T10:00:00.000Z', ordem: null })
    const segunda = p('2026-10-22', { createdAt: '2026-10-19T10:00:00.000Z', ordem: 1 })
    const primeira = p('2026-10-22', { createdAt: '2026-10-21T12:00:00.000Z', ordem: 0 })
    const ontem = p('2026-10-21', { ordem: 5 })
    const a = agendaPendencias([semOrdemNova, segunda, semOrdemVelha, primeira, ontem], NOW)
    expect(ids(a.hoje)).toEqual([primeira.id, segunda.id, semOrdemVelha.id, semOrdemNova.id])
    expect(ids(a.atrasadas)).toEqual([ontem.id]) // a posição não mistura dias
  })

  it('lista vazia devolve os cinco grupos vazios', () => {
    expect(agendaPendencias([], NOW)).toEqual({ atrasadas: [], hoje: [], amanha: [], proximas: [], feitas: [] })
  })

  it('na virada do dia a de hoje passa a atrasada', () => {
    const hoje = p('2026-10-22')
    const amanhaCedo = new Date(2026, 9, 23, 0, 5).getTime()
    expect(ids(agendaPendencias([hoje], amanhaCedo).atrasadas)).toEqual([hoje.id])
  })
})

describe('texto do dia', () => {
  it('fala hoje, amanhã, ontem, quantos dias atrás, o dia da semana e a data', () => {
    expect(quandoDia('2026-10-22', NOW)).toBe('hoje')
    expect(quandoDia('2026-10-23', NOW)).toBe('amanhã')
    expect(quandoDia('2026-10-21', NOW)).toBe('ontem')
    expect(quandoDia('2026-10-19', NOW)).toBe('há 3 dias')
    expect(quandoDia('2026-10-26', NOW)).toBe('seg 26/10')
    expect(quandoDia('2026-11-30', NOW)).toBe('30/11')
  })
})

describe('processo vinculado', () => {
  const imp = (extra = {}) => ({
    id: 'i1', type: 'import', status: 'active', importador: 'Agro Vale', documentoTipo: 'DTA', documentoNumero: '26/0001',
    containers: [{ id: 'c1', numero: 'MSCU 123.456-6' }], ...extra,
  })

  it('rótulo: cliente e documento; exportação usa o booking', () => {
    expect(rotuloProcesso(imp())).toBe('Agro Vale · DTA 26/0001')
    expect(rotuloProcesso({ id: 'e1', type: 'export', exportador: 'Café Sul', booking: 'B1', containers: [] })).toBe('Café Sul · Booking B1')
  })

  it('rótulo: exportação com referência mostra a referência logo depois do cliente', () => {
    expect(rotuloProcesso({ id: 'e1', type: 'export', exportador: 'BR BEAUTY', booking: '95362204', referencia: ' FAT 26151 ', containers: [] })).toBe('BR BEAUTY · FAT 26151 · Booking 95362204')
    expect(rotuloProcesso(imp({ referencia: 'X' }))).toBe('Agro Vale · DTA 26/0001')
  })

  it('etiquetas atuais: pendência ligada a processo carregado usa o rótulo de agora', () => {
    const proc = { id: 'e1', type: 'export', status: 'active', exportador: 'BR BEAUTY', booking: '95362204', referencia: 'FAT 26151', containers: [] }
    const ligada = p('2026-10-22', { processoId: 'e1', processoRotulo: 'BR BEAUTY · Booking 95362204' })
    const [atual] = comRotulosAtuais([ligada], [proc])
    expect(atual.processoRotulo).toBe('BR BEAUTY · FAT 26151 · Booking 95362204')
    expect(atual.titulo).toBe(ligada.titulo)
  })

  it('etiquetas atuais: igual à lista de escolha, com (2) para processos de mesmo rótulo', () => {
    const lista = [imp({ id: 'a' }), imp({ id: 'b' })]
    const [pa, pb] = comRotulosAtuais([p('2026-10-22', { processoId: 'a', processoRotulo: 'x' }), p('2026-10-22', { processoId: 'b', processoRotulo: 'x' })], lista)
    expect([pa.processoRotulo, pb.processoRotulo]).toEqual(['Agro Vale · DTA 26/0001', 'Agro Vale · DTA 26/0001 (2)'])
  })

  it('etiquetas atuais: processo arquivado carregado mantém o texto gravado (como na edição)', () => {
    const gravada = p('2026-10-22', { processoId: 'i1', processoRotulo: 'Agro Vale · DTA antiga' })
    expect(comRotulosAtuais([gravada], [imp({ status: 'archived' })])[0]).toBe(gravada)
  })

  it('rótulos para gravar: só as pendências cuja etiqueta gravada ficou desatualizada', () => {
    const proc = { id: 'e1', type: 'export', status: 'active', exportador: 'BR BEAUTY', booking: '95362204', referencia: 'FAT 26151', containers: [] }
    const velha = p('2026-10-22', { id: 'v', processoId: 'e1', processoRotulo: 'BR BEAUTY · Booking 95362204' })
    const certa = p('2026-10-22', { id: 'c', processoId: 'e1', processoRotulo: 'BR BEAUTY · FAT 26151 · Booking 95362204' })
    const alheia = p('2026-10-22', { id: 'a', processoId: 'de-outra-pessoa', processoRotulo: 'Outro · Booking 1' })
    const solta = p('2026-10-22', { id: 's' })
    expect(rotulosParaGravar([velha, certa, alheia, solta], [proc])).toEqual([{ id: 'v', processoRotulo: 'BR BEAUTY · FAT 26151 · Booking 95362204' }])
  })

  it('etiquetas atuais: processo fora da lista (arquivado, excluído) ou sem vínculo mantém o texto gravado', () => {
    const fora = p('2026-10-22', { processoId: 'sumiu', processoRotulo: 'Antigo · Booking 1' })
    const solta = p('2026-10-22', { processoId: null, processoRotulo: 'Texto antigo' })
    const sem = p('2026-10-22')
    const lista = comRotulosAtuais([fora, solta, sem], [imp()])
    expect(lista[0]).toBe(fora)
    expect(lista[1]).toBe(solta)
    expect(lista[2]).toBe(sem)
  })

  it('sem documento usa os contêineres; sem cliente começa com "Sem nome"', () => {
    expect(rotuloProcesso(imp({ documentoNumero: '', documentoTipo: '' }))).toBe('Agro Vale · MSCU 123.456-6')
    expect(rotuloProcesso(imp({ importador: '' }))).toBe('Sem nome · DTA 26/0001')
  })

  it('opções: só processos ativos, em ordem alfabética, e rótulo repetido ganha (2), (3) mantendo os ids', () => {
    const lista = [imp({ id: 'e' }), imp({ id: 'b' }), imp({ id: 'c', status: 'archived' }), imp({ id: 'd', documentoNumero: '26/0002' }), imp({ id: 'a' })]
    expect(opcoesDeProcesso(lista)).toEqual([
      { id: 'a', rotulo: 'Agro Vale · DTA 26/0001' },
      { id: 'b', rotulo: 'Agro Vale · DTA 26/0001 (2)' },
      { id: 'e', rotulo: 'Agro Vale · DTA 26/0001 (3)' },
      { id: 'd', rotulo: 'Agro Vale · DTA 26/0002' },
    ])
  })

  it('ordem alfabética ignora maiúsculas e acentos como no português', () => {
    const lista = [imp({ id: '1', importador: 'Zeta' }), imp({ id: '2', importador: 'ágil' }), imp({ id: '3', importador: 'Beta' })]
    expect(opcoesDeProcesso(lista).map((o) => o.id)).toEqual(['2', '3', '1'])
  })

  describe('vínculo da edição pelo id', () => {
    const opcoes = [{ id: 'a', rotulo: 'Agro Vale · DTA 26/0001' }, { id: 'b', rotulo: 'Agro Vale · DTA 26/0001 (2)' }, { id: 'n', rotulo: 'Novo Cliente · DTA 9' }]

    it('mostra o rótulo atual do processo, mesmo que o gravado esteja desatualizado', () => {
      expect(rotuloDoVinculo({ processoId: 'b', processoRotulo: 'Agro Vale · DTA 26/0001' }, opcoes)).toBe('Agro Vale · DTA 26/0001 (2)')
      expect(rotuloDoVinculo({ processoId: 'n', processoRotulo: 'Cliente Antigo · DTA 9' }, opcoes)).toBe('Novo Cliente · DTA 9')
    })

    it('processo fora da lista mostra o texto gravado; sem vínculo, vazio', () => {
      expect(rotuloDoVinculo({ processoId: 'x', processoRotulo: 'Arquivado · DTA 1' }, opcoes)).toBe('Arquivado · DTA 1')
      expect(rotuloDoVinculo({ processoId: null, processoRotulo: null }, opcoes)).toBe('')
    })

    it('salvar sem mexer no vínculo mantém o mesmo processo, ainda que o texto gravado seja de outro', () => {
      // O texto gravado "Agro Vale · DTA 26/0001" hoje é o rótulo do processo "a"; o vínculo é com o "b".
      const pend = { processoId: 'b', processoRotulo: 'Agro Vale · DTA 26/0001' }
      expect(vinculoEscolhido(pend, opcoes, null)).toEqual({ processoId: 'b', processoRotulo: 'Agro Vale · DTA 26/0001 (2)' })
    })

    it('salvar sem mexer: processo fora da lista mantém id e texto; sem vínculo continua sem', () => {
      const pend = { processoId: 'x', processoRotulo: 'Arquivado · DTA 1' }
      expect(vinculoEscolhido(pend, opcoes, null)).toEqual({ processoId: 'x', processoRotulo: 'Arquivado · DTA 1' })
      expect(vinculoEscolhido(pend, opcoes, 'Arquivado · DTA 1')).toEqual({ processoId: 'x', processoRotulo: 'Arquivado · DTA 1' })
      expect(vinculoEscolhido({ processoId: null, processoRotulo: null }, opcoes, null)).toEqual({ processoId: null, processoRotulo: null })
    })

    it('escolher outro processo troca o vínculo; limpar remove', () => {
      const pend = { processoId: 'b', processoRotulo: 'Agro Vale · DTA 26/0001 (2)' }
      expect(vinculoEscolhido(pend, opcoes, 'Novo Cliente · DTA 9')).toEqual({ processoId: 'n', processoRotulo: 'Novo Cliente · DTA 9' })
      expect(vinculoEscolhido(pend, opcoes, '')).toEqual({ processoId: null, processoRotulo: null })
      expect(vinculoEscolhido({ processoId: null, processoRotulo: null }, opcoes, 'Agro Vale · DTA 26/0001')).toEqual({ processoId: 'a', processoRotulo: 'Agro Vale · DTA 26/0001' })
    })
  })
})

describe('ordem dentro do dia', () => {
  const item = (id, data, ordem) => ({ id, data, ordem })

  it('separa a lista em blocos de um dia só, na ordem recebida', () => {
    const lista = [item('a', '2026-10-20'), item('b', '2026-10-20'), item('c', '2026-10-21')]
    expect(blocosPorDia(lista).map((b) => [b.dia, ids(b.itens)])).toEqual([
      ['2026-10-20', ['a', 'b']],
      ['2026-10-21', ['c']],
    ])
    expect(blocosPorDia([])).toEqual([])
  })

  it('arrastar numera o dia de 0 em diante e devolve só quem mudou de posição', () => {
    const dia = [item('a', '2026-10-22', 0), item('b', '2026-10-22', 1), item('c', '2026-10-22', 2), item('d', '2026-10-22', 3)]
    // c sobe para o lugar de a: c, a, b, d (d continua em 3)
    expect(reordenarDia(dia, 'c', 'a')).toEqual([
      { id: 'c', ordem: 0 },
      { id: 'a', ordem: 1 },
      { id: 'b', ordem: 2 },
    ])
    // a desce para o lugar de b: b, a, c, d
    expect(reordenarDia(dia, 'a', 'b')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
    ])
  })

  it('a primeira vez (sem posições gravadas) grava a posição de todas', () => {
    const dia = [item('a', '2026-10-22'), item('b', '2026-10-22', null)]
    expect(reordenarDia(dia, 'b', 'a')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
    ])
  })

  it('soltar no mesmo lugar ou fora do dia não muda nada', () => {
    const dia = [item('a', '2026-10-22', 0), item('b', '2026-10-22', 1)]
    expect(reordenarDia(dia, 'a', 'a')).toEqual([])
    expect(reordenarDia(dia, 'a', 'outro-dia')).toEqual([])
  })
})
