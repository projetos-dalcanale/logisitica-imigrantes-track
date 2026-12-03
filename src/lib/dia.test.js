import { describe, expect, it } from 'vitest'
import { formatarDia, paraData } from './pendencias'

describe('formatarDia (botão do calendário)', () => {
  it('mostra dia da semana, dia e mês', () => {
    expect(formatarDia('2026-12-03')).toBe('Qui, 03 dez')
  })

  it('vazio ou dia que não existe: nada', () => {
    expect(formatarDia('')).toBe('')
    expect(formatarDia('2026-02-30')).toBe('')
  })
})

describe('paraData', () => {
  it('é a meia-noite local do dia (não a de UTC)', () => {
    const d = paraData('2026-12-03')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 3, 0])
  })
})
