import { describe, expect, it } from 'vitest'
import { processosRecentes } from './recentes'

const p = (id, createdAt, status = 'active') => ({ id, createdAt, status })

describe('processosRecentes', () => {
  it('os ativos criados por último, do mais novo para o mais antigo', () => {
    const lista = [p('velho', '2026-01-01T10:00:00.000Z'), p('novo', '2026-03-01T10:00:00.000Z'), p('meio', '2026-02-01T10:00:00.000Z')]
    expect(processosRecentes(lista, 2).map((x) => x.id)).toEqual(['novo', 'meio'])
  })

  it('arquivado fica de fora e processo sem data vai para o fim', () => {
    const lista = [p('sem'), p('arq', '2026-05-01T10:00:00.000Z', 'archived'), p('a', '2026-01-01T10:00:00.000Z')]
    expect(processosRecentes(lista, 5).map((x) => x.id)).toEqual(['a', 'sem'])
  })

  it('não muda a lista recebida', () => {
    const lista = [p('a', '2026-01-01T10:00:00.000Z'), p('b', '2026-02-01T10:00:00.000Z')]
    processosRecentes(lista, 2)
    expect(lista.map((x) => x.id)).toEqual(['a', 'b'])
  })
})
