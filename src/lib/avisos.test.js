import { describe, expect, it } from 'vitest'
import { duracaoDoAviso, empilharAviso } from './avisos'

const aviso = (id, message, extra = {}) => ({ id, message, type: 'success', ...extra })

describe('duracaoDoAviso', () => {
  it('erro não some sozinho', () => {
    expect(duracaoDoAviso(aviso(1, 'x', { type: 'error' }))).toBe(null)
  })

  it('com "Desfazer" dá tempo de ler e clicar', () => {
    expect(duracaoDoAviso(aviso(1, 'x', { acao: {} }))).toBeGreaterThanOrEqual(8000)
  })

  it('aviso fica mais que a confirmação simples', () => {
    expect(duracaoDoAviso(aviso(1, 'x', { type: 'aviso' }))).toBeGreaterThan(duracaoDoAviso(aviso(1, 'x')))
  })
})

describe('empilharAviso', () => {
  it('a mesma mensagem toma o lugar da antiga', () => {
    expect(empilharAviso([aviso(1, 'Salvo.')], aviso(2, 'Salvo.')).map((x) => x.id)).toEqual([2])
  })

  it('mesma mensagem de coisas diferentes (chave) fica, para cada uma ter o seu "Desfazer"', () => {
    const lista = empilharAviso([aviso(1, 'Pendência concluída.', { chave: 'a' })], aviso(2, 'Pendência concluída.', { chave: 'b' }))
    expect(lista.map((x) => x.id)).toEqual([1, 2])
  })

  it('mostra no máximo três', () => {
    const lista = [aviso(1, 'a'), aviso(2, 'b'), aviso(3, 'c')]
    expect(empilharAviso(lista, aviso(4, 'd')).map((x) => x.id)).toEqual([2, 3, 4])
  })
})
