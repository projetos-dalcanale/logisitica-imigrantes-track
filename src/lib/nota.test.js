import { describe, expect, it } from 'vitest'
import { LIMITE_NOTA, acompanharNota, contadorDaNota, deveSalvarNota } from './nota.js'

describe('nota', () => {
  it('limite de 5.000 caracteres', () => {
    expect(LIMITE_NOTA).toBe(5000)
  })

  it('contador some abaixo de 90% do limite', () => {
    expect(contadorDaNota('')).toBe('')
    expect(contadorDaNota(undefined)).toBe('')
    expect(contadorDaNota('a'.repeat(4499))).toBe('')
  })

  it('contador aparece perto do limite, com milhar brasileiro', () => {
    expect(contadorDaNota('a'.repeat(4500))).toBe('4.500 de 5.000')
    expect(contadorDaNota('a'.repeat(5000))).toBe('5.000 de 5.000')
  })
})

describe('acompanharNota', () => {
  it('sem edição local, segue o texto novo do servidor (sem regravar o antigo)', () => {
    const estado = { texto: 'antigo', base: 'antigo' }
    expect(acompanharNota(estado, 'do colega')).toEqual({ texto: 'do colega', base: 'do colega' })
    expect(deveSalvarNota(acompanharNota(estado, 'do colega'), false)).toBe(false)
  })

  it('com edição local, mantém o que foi digitado', () => {
    const estado = { texto: 'digitado', base: 'antigo' }
    expect(acompanharNota(estado, 'do colega')).toBe(estado)
  })

  it('mesmo valor: devolve o mesmo estado', () => {
    const estado = { texto: 'a', base: 'a' }
    expect(acompanharNota(estado, 'a')).toBe(estado)
  })
})

describe('deveSalvarNota', () => {
  it('só salva quando o texto mudou desde a última versão vista ou salva', () => {
    expect(deveSalvarNota({ texto: 'novo', base: 'antigo' }, false)).toBe(true)
    expect(deveSalvarNota({ texto: 'igual', base: 'igual' }, false)).toBe(false)
  })

  it('processo arquivado nunca salva', () => {
    expect(deveSalvarNota({ texto: 'novo', base: 'antigo' }, true)).toBe(false)
  })
})
