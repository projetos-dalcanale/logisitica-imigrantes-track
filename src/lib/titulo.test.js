import { describe, expect, it } from 'vitest'
import { tituloDaAba } from './titulo'

describe('tituloDaAba (nome na aba do navegador)', () => {
  it('mostra a tela e o nome do app', () => {
    expect(tituloDaAba('Importações')).toBe('Importações · LogiTrack')
  })

  it('com um processo aberto, o cliente vem primeiro', () => {
    expect(tituloDaAba('Importações', 'Cliente A')).toBe('Cliente A · LogiTrack')
  })

  it('sem tela (login), volta ao nome completo', () => {
    expect(tituloDaAba()).toBe('LogiTrack Pro - Gestão Logística')
  })
})
