import { describe, expect, it } from 'vitest'
import { mensagemDeErro } from './mensagens'

describe('mensagemDeErro: diz o que houve e o que fazer', () => {
  it('sem permissão', () => {
    expect(mensagemDeErro('excluir o processo', { code: 'permission-denied' })).toBe('Sua conta não tem permissão para excluir o processo. Fale com o administrador do LogiTrack.')
  })
  it('sem internet', () => {
    expect(mensagemDeErro('salvar o frete', { code: 'unavailable' })).toBe('Sem conexão: não foi possível salvar o frete. Confira a internet e tente de novo.')
  })
  it('qualquer outro erro (ou nenhum detalhe)', () => {
    expect(mensagemDeErro('salvar o frete', new Error('x'))).toBe('Não foi possível salvar o frete. Tente de novo.')
    expect(mensagemDeErro('salvar o frete')).toBe('Não foi possível salvar o frete. Tente de novo.')
  })
})
