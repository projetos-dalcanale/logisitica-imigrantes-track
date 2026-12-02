import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { comoNavegar, lerRota, montarRota } from './rotas'

describe('endereço de cada tela', () => {
  it('cada aba tem um endereço, e ele volta para a mesma aba', () => {
    expect(montarRota({ aba: 'inicio' })).toBe('/')
    expect(montarRota({ aba: 'import' })).toBe('/importacoes')
    for (const aba of ['inicio', 'pendencias', 'import', 'export', 'archive', 'status', 'fretes']) {
      const url = new URL(montarRota({ aba }), 'https://x.test')
      expect(lerRota(url.pathname, url.search)).toEqual({ aba, processo: null })
    }
  })

  it('o processo aberto vai junto no endereço', () => {
    expect(montarRota({ aba: 'export', processo: 'a/b 1' })).toBe('/exportacoes?processo=a%2Fb%201')
    expect(lerRota('/exportacoes', '?processo=a%2Fb%201')).toEqual({ aba: 'export', processo: 'a/b 1' })
  })

  it('barra no fim não muda a aba, e endereço desconhecido cai no Início', () => {
    expect(lerRota('/fretes/', '').aba).toBe('fretes')
    expect(lerRota('/nao-existe', '').aba).toBe('inicio')
    expect(lerRota('/constructor', '').aba).toBe('inicio')
  })
})

describe('botão Voltar', () => {
  const lista = { aba: 'import', processo: null }
  const fichaA = { aba: 'import', processo: 'a' }
  it('trocar de aba e abrir um processo criam um passo para voltar', () => {
    expect(comoNavegar(lista, { aba: 'fretes', processo: null })).toBe('avancar')
    expect(comoNavegar(lista, fichaA)).toBe('avancar')
    expect(comoNavegar(fichaA, { aba: 'status', processo: null })).toBe('avancar')
  })
  it('trocar de processo no painel não empilha passos', () => {
    expect(comoNavegar(fichaA, { aba: 'import', processo: 'b' })).toBe('trocar')
  })
  it('fechar o processo desfaz o passo de abrir, quando ele foi aberto aqui dentro', () => {
    expect(comoNavegar(fichaA, lista, true)).toBe('voltar')
    expect(comoNavegar(fichaA, lista, false)).toBe('trocar')
  })
  it('mesma tela não faz nada', () => {
    expect(comoNavegar(fichaA, { ...fichaA })).toBe('nada')
  })
})

describe('publicação (vercel.json)', () => {
  const { rewrites = [] } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))
  const vaiParaOApp = (caminho) => rewrites.some((r) => r.destination === '/index.html' && new RegExp(`^${r.source}$`).test(caminho))
  it('recarregar (F5) em qualquer tela abre o app', () => {
    for (const c of ['/importacoes', '/exportacoes', '/arquivados', '/pendencias', '/status', '/fretes']) expect(vaiParaOApp(c), c).toBe(true)
  })
  it('arquivo que não existe mais continua dando erro (a recarga automática depende disso)', () => {
    for (const c of ['/assets/AreaLogada-antigo.js', '/sw.js', '/icons/nao-tem.png']) expect(vaiParaOApp(c), c).toBe(false)
  })
})
