import { describe, expect, it } from 'vitest'
import { EMPRESA } from '../marca'
import { etapasDoContainer, montarHtmlProcesso, nomeDoPdf } from './pdfProcesso'

const linha = (rotulo, valor) => `<div class="pf-linha"><span>${rotulo}</span><b>${valor}</b></div>`
const blocos = (html) => html.split('<div class="pf-ct">').slice(1)

const imp = {
  type: 'import',
  status: 'active',
  importador: 'Agro <Sul>',
  documentoTipo: 'DTA',
  documentoNumero: '26/0012345',
  armador: 'MSC',
  motorista: 'João',
  placas: 'ABC1D23',
  containers: [
    {
      id: 'a',
      numero: 'OOCU 704.568-8',
      checklist: { ag_carga: '2026-10-03T14:00', ag_carga_check: 'true', ag_carga_check_em: '2026-10-03T14:20:00', gerar_cte: '' },
    },
  ],
}

describe('PDF do processo', () => {
  it('etapas da importação com horário de conclusão e agendamento', () => {
    const etapas = etapasDoContainer(imp, imp.containers[0])
    expect(etapas[0]).toMatchObject({ label: 'Carregamento concluído', feito: true, concluidoEm: '03/10/2026 14:20', agendado: '03/10/2026 14:00' })
    expect(etapas[1]).toMatchObject({ label: 'Gerar CTe', feito: false, agendado: '' })
    expect(etapas).toHaveLength(6)
  })

  it('baixa de contêiner troca a devolução do vazio por carga entregue', () => {
    const etapas = etapasDoContainer({ ...imp, finalizacaoVazio: 'baixa' }, imp.containers[0]).map((e) => e.label)
    expect(etapas).toHaveLength(6)
    expect(etapas).not.toContain('Devolução concluída')
    expect(etapas.at(-1)).toBe('Carga entregue')
  })

  it('carga solta: mostra a descrição no lugar do contêiner e segue as etapas da baixa', () => {
    const solta = { ...imp, modalidade: 'solta', carga: '104 caixas', finalizacaoVazio: undefined }
    const html = montarHtmlProcesso(solta)
    expect(html).toContain('Carga solta')
    expect(html).toContain('104 caixas')
    expect(html).not.toContain('Destino do contêiner')
    expect(etapasDoContainer(solta, imp.containers[0]).map((e) => e.label).at(-1)).toBe('Carga entregue')
  })

  it('exportação usa as sete etapas, com terminal no nome', () => {
    const ct = { agVazio: '2026-10-01T09:00', agVazioCheck: 'true', termVazioExp: 'Depot Cubatão', cteCheck: 'true', cteCheckEm: '2026-10-02T08:30:00' }
    const etapas = etapasDoContainer({ type: 'export' }, ct)
    expect(etapas.map((e) => e.feito)).toEqual([true, false, true, false, false, false, false])
    expect(etapas[0].label).toBe('Retirada do vazio · Depot Cubatão')
    expect(etapas[2]).toMatchObject({ label: 'Gerar CTe', concluidoEm: '02/10/2026 08:30', agendado: '' })
  })

  it('exportação de antes dos documentos: com o cheio depositado, saem como feitos', () => {
    const etapas = etapasDoContainer({ type: 'export' }, { agVazioCheck: 'true', estufagemCheck: 'true', agCheioCheck: 'true' })
    expect(etapas.every((e) => e.feito)).toBe(true)
  })

  it('monta a ficha com a marca, os dados e escapa o que foi digitado', () => {
    const html = montarHtmlProcesso(imp, new Date(2026, 9, 5, 9, 30))
    expect(html).toContain(EMPRESA)
    expect(html).toContain('Agro &lt;Sul&gt;')
    expect(html).not.toContain('Agro <Sul>')
    expect(html).toContain('Gerado em 05/10/2026 09:30')
    expect(html).toContain('1 de 6 etapas')
    expect(html).toContain('03/10/2026 14:20')
  })

  it('exportação mostra tara, lacre e deadlines no contêiner', () => {
    const html = montarHtmlProcesso({ type: 'export', exportador: 'Café', booking: 'B1', containers: [{ numero: 'X', tara: '3800', lacre: 'L9', deadlineDraft: '2026-10-01T18:00' }] })
    expect(html).toContain('Booking')
    expect(html).toContain('L9')
    expect(html).toContain(linha('Deadline Draft', '01/10/2026 18:00'))
  })
})

describe('PDF: terminal de devolução', () => {
  const dois = (extra = {}) => ({
    ...imp,
    termVazio: 'Depot Sul',
    containers: [
      { id: 'a', numero: 'OOCU 704.568-8', termVazio: 'Depot Norte', checklist: {} },
      { id: 'b', numero: 'TGHU 765.432-1', checklist: {} },
    ],
    ...extra,
  })

  it('com um contêiner, o terminal vai na linha de destino', () => {
    const html = montarHtmlProcesso({ ...imp, termVazio: 'Depot Sul' })
    expect(html).toContain(linha('Destino do contêiner', 'Devolução · Depot Sul'))
    expect(html).not.toContain('Terminal de devolução')
  })

  it('com 2 contêineres, cada bloco mostra o terminal do contêiner e o destino fica sem terminal', () => {
    const html = montarHtmlProcesso(dois())
    expect(html).toContain(linha('Destino do contêiner', 'Devolução'))
    expect(html).toContain(linha('Terminal de devolução', 'Depot Norte'))
    expect(html).toContain(linha('Terminal de devolução', 'Depot Sul'))
  })

  it('na baixa não aparece terminal nenhum', () => {
    const html = montarHtmlProcesso(dois({ finalizacaoVazio: 'baixa' }))
    expect(html).not.toContain('Terminal de devolução')
    expect(html).not.toContain('Depot')
  })
})

describe('PDF: ordem dos contêineres', () => {
  const ct = (id, numero, motorista, placas, data) => ({ id, numero, motorista, placas, checklist: { ag_carga: data } })
  const proc = {
    ...imp,
    motorista: '',
    placas: '',
    containers: [
      ct('a', 'OOCU 704.568-8', 'Ana', 'AAA1A11', '2026-10-05T10:00'),
      ct('b', 'TGHU 765.432-1', 'Bia', 'BBB2B22', '2026-10-03T10:00'),
    ],
  }

  it('os blocos saem na ordem das datas', () => {
    const [primeiro, segundo] = blocos(montarHtmlProcesso(proc))
    expect(primeiro).toContain('TGHU 765.432-1')
    expect(segundo).toContain('OOCU 704.568-8')
  })

  it('motorista e placas acompanham o contêiner, não a posição', () => {
    const [primeiro, segundo] = blocos(montarHtmlProcesso(proc))
    expect(primeiro).toContain('Bia')
    expect(primeiro).toContain('BBB2B22')
    expect(primeiro).not.toContain('Ana')
    expect(segundo).toContain('Ana')
    expect(segundo).toContain('AAA1A11')
    expect(segundo).not.toContain('Bia')
  })

  it('sem datas mantém a ordem gravada', () => {
    const semDatas = { ...proc, containers: proc.containers.map((c) => ({ ...c, checklist: {} })) }
    const [primeiro] = blocos(montarHtmlProcesso(semDatas))
    expect(primeiro).toContain('OOCU 704.568-8')
  })
})

describe('PDF: placa cavalo e carreta', () => {

  it('com um contêiner, as duas placas aparecem em linhas separadas', () => {
    const html = montarHtmlProcesso({ ...imp, placas: '', placaCavalo: 'ABC1D23', placaCarreta: 'XYZ9K88' })
    expect(html).toContain(linha('Placa cavalo', 'ABC1D23'))
    expect(html).toContain(linha('Placa carreta', 'XYZ9K88'))
  })

  it('com vários contêineres, cada bloco traz as placas do seu contêiner', () => {
    const proc = {
      ...imp,
      placas: '',
      containers: [
        { id: 'a', numero: 'OOCU 704.568-8', placaCavalo: 'AAA1A11', placaCarreta: 'BBB2B22', checklist: {} },
        { id: 'b', numero: 'TGHU 765.432-1', placaCavalo: 'CCC3C33', placaCarreta: 'DDD4D44', checklist: {} },
      ],
    }
    const [um, dois] = blocos(montarHtmlProcesso(proc))
    expect(um).toContain(linha('Placa cavalo', 'AAA1A11'))
    expect(um).toContain(linha('Placa carreta', 'BBB2B22'))
    expect(dois).toContain(linha('Placa cavalo', 'CCC3C33'))
    expect(dois).toContain(linha('Placa carreta', 'DDD4D44'))
  })

  it('dado antigo (só o texto) continua aparecendo como "Placas"', () => {
    const html = montarHtmlProcesso({ ...imp, placas: 'ABC1D23' })
    expect(html).toContain(linha('Placas', 'ABC1D23'))
    expect(html).not.toContain('Placa cavalo')
  })
})

describe('PDF: layout em duas colunas', () => {
  it('o número do contêiner é o título do bloco; sem número, vale a posição', () => {
    const html = montarHtmlProcesso({ ...imp, containers: [{ id: 'a', numero: 'OOCU 704.568-8', tipo: "40'HC", checklist: {} }, { id: 'b', numero: '', checklist: {} }] })
    const [um, dois] = blocos(html)
    expect(um).toContain('<b>OOCU 704.568-8</b><span>40&#39;HC</span>')
    expect(dois).toContain('<b>Contêiner 2</b><span>Sem número</span>')
  })

  it('campo vazio não aparece; motorista e placa do cavalo ficam "A definir"', () => {
    const novo = { ...imp, motorista: '', placas: '', armador: '', containers: [{ id: 'a', numero: 'OOCU 704.568-8', checklist: {} }] }
    const html = montarHtmlProcesso(novo)
    expect(html).toContain('<div class="pf-linha"><span>Motorista</span><b class="pf-vago">A definir</b></div>')
    expect(html).toContain('<div class="pf-linha"><span>Placa cavalo</span><b class="pf-vago">A definir</b></div>')
    expect(html).not.toContain('Placa carreta')
    expect(html).not.toContain('Armador')
    expect(html).not.toContain('—')
  })

  it('arquivado sem motorista não fica "A definir"', () => {
    expect(montarHtmlProcesso({ ...imp, status: 'archived', motorista: '', placas: '' })).not.toContain('A definir')
  })

  it('a data agendada só aparece enquanto a etapa está pendente', () => {
    const feita = montarHtmlProcesso(imp, new Date(2026, 9, 5, 9, 30))
    expect(feita).not.toContain('03/10/2026 14:00')
    const pendente = montarHtmlProcesso({ ...imp, containers: [{ id: 'a', numero: 'X', checklist: { ag_carga: '2026-10-03T14:00' } }] })
    expect(pendente).toContain('Agendado 03/10/2026 14:00')
  })

  it('processo sem contêiner mostra o transporte junto dos dados', () => {
    const html = montarHtmlProcesso({ ...imp, containers: [] })
    expect(html).toContain(linha('Motorista', 'João'))
    expect(html).toContain('Nenhum contêiner neste processo.')
  })
})

describe('PDF: nome do arquivo', () => {
  it('cliente e documento, sem caracteres que o Windows não aceita', () => {
    expect(nomeDoPdf(imp)).toBe('Agro -Sul- - DTA 26-0012345')
    expect(nomeDoPdf({ type: 'export', exportador: 'Café', booking: 'B1' })).toBe('Café - Booking B1')
    expect(nomeDoPdf({ type: 'import', documento: 'DI 9' })).toBe('Sem nome - DI 9')
    expect(nomeDoPdf({ type: 'export', exportador: 'Café' })).toBe('Café')
  })
})
