import { describe, expect, it } from 'vitest'
import { LIMITE_NOTA, contadorDaNota } from './nota.js'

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
