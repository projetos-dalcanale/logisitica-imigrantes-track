import { describe, expect, it } from 'vitest'
import { novoProcessoMudou } from './rascunho'

const vazio = { importador: '', finalizacaoVazio: 'devolucao' }
const unidade = { key: 1, numero: '', tipo: '' }

describe('há algo digitado no novo processo?', () => {
  it('formulário como abriu não pergunta nada', () => {
    expect(novoProcessoMudou(vazio, { ...vazio }, [unidade])).toBe(false)
    expect(novoProcessoMudou(vazio, { ...vazio, importador: '  ' }, [{ ...unidade, key: 9 }])).toBe(false)
  })
  it('qualquer campo, número de contêiner ou contêiner a mais conta', () => {
    expect(novoProcessoMudou(vazio, { ...vazio, importador: 'Agro' }, [unidade])).toBe(true)
    expect(novoProcessoMudou(vazio, { ...vazio }, [{ ...unidade, numero: 'DEMU' }])).toBe(true)
    expect(novoProcessoMudou(vazio, { ...vazio }, [unidade, { ...unidade, key: 2 }])).toBe(true)
  })
})
