import { beforeEach, describe, expect, it, vi } from 'vitest'

let ouvinte
vi.mock('firebase/firestore', () => ({
  onSnapshot: (_consulta, _opcoes, ok, falha) => ((ouvinte = { ok, falha }), () => {}),
}))
const { ouvirLista } = await import('./ouvirLista')

const foto = (ids, { fromCache = false, mudancas = ids.length } = {}) => ({
  docs: ids.map((id) => ({ id, data: () => ({ nome: id }) })),
  empty: ids.length === 0,
  metadata: { fromCache },
  docChanges: () => Array(mudancas).fill({}),
})

describe('ouvirLista: lista vazia não é o mesmo que "não carregou"', () => {
  let lista, falha
  beforeEach(() => {
    lista = vi.fn()
    falha = vi.fn()
    ouvirLista({}, lista, falha)
  })

  it('vazio vindo do servidor é lista vazia de verdade', () => {
    ouvinte.ok(foto([]))
    expect(lista).toHaveBeenCalledWith([])
    expect(falha).not.toHaveBeenCalled()
  })
  it('vazio sem resposta do servidor é falha, e a lista entra quando ele responde', () => {
    ouvinte.ok(foto([], { fromCache: true }))
    expect(falha).toHaveBeenCalledWith({ code: 'unavailable' })
    expect(lista).not.toHaveBeenCalled()
    ouvinte.ok(foto(['a']))
    expect(lista).toHaveBeenCalledWith([{ id: 'a', nome: 'a' }])
  })
  it('depois de falhar, não mostra lista pela metade: espera o servidor', () => {
    ouvinte.ok(foto([], { fromCache: true }))
    ouvinte.ok(foto(['novo'], { fromCache: true }))
    expect(lista).not.toHaveBeenCalled()
  })
  it('já carregada: cair a internet não apaga a lista nem avisa falha', () => {
    ouvinte.ok(foto(['a']))
    ouvinte.ok(foto(['a'], { fromCache: true, mudancas: 0 }))
    expect(lista).toHaveBeenCalledTimes(1)
    expect(falha).not.toHaveBeenCalled()
    ouvinte.ok(foto([], { fromCache: true, mudancas: 1 }))
    expect(lista).toHaveBeenLastCalledWith([])
  })
  it('erro do banco (ex.: sem permissão) é repassado', () => {
    ouvinte.falha({ code: 'permission-denied' })
    expect(falha).toHaveBeenCalledWith({ code: 'permission-denied' })
  })
})
