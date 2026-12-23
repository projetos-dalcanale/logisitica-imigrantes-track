import { describe, expect, it } from 'vitest'
import { faltaSolicitarMaersk, solicitacaoMaerskFeita } from './maersk'
import { contagemEtapas } from './etapas'

const exp = (extra = {}) => ({ id: 'e', type: 'export', status: 'active', armador: 'Maersk', containers: [{ id: 'c1' }], ...extra })

describe('lembrete da Maersk', () => {
  it('aparece na exportação ativa da Maersk, como quer que o armador esteja escrito', () => {
    for (const armador of ['Maersk', 'MAERSK', ' maersk line ']) expect(faltaSolicitarMaersk(exp({ armador }))).toBe(true)
    expect(faltaSolicitarMaersk(exp({ containers: [] }))).toBe(true)
    expect(faltaSolicitarMaersk(exp({ containers: undefined }))).toBe(true)
  })

  it('não aparece em importação, outro armador, sem armador ou arquivado', () => {
    for (const extra of [{ type: 'import' }, { armador: 'MSC' }, { armador: '' }, { armador: undefined }, { status: 'archived' }]) {
      expect(faltaSolicitarMaersk(exp(extra))).toBe(false)
    }
  })

  it('some quando é marcado e volta quando desmarca', () => {
    expect(faltaSolicitarMaersk(exp({ solicitacaoMaerskEm: '2026-12-23T17:30:00.000Z' }))).toBe(false)
    expect(faltaSolicitarMaersk(exp({ solicitacaoMaerskEm: '' }))).toBe(true)
  })

  it('só some pela retirada quando o vazio saiu em todos os contêineres', () => {
    const saiu = { id: 'a', agVazioCheck: 'true' }
    expect(faltaSolicitarMaersk(exp({ containers: [saiu, { id: 'b' }] }))).toBe(true)
    expect(faltaSolicitarMaersk(exp({ containers: [saiu] }))).toBe(false)
  })

  it('a data da solicitação só vale enquanto o processo é da Maersk', () => {
    const feita = { solicitacaoMaerskEm: '2026-12-23T17:30:00.000Z' }
    expect(solicitacaoMaerskFeita(exp(feita))).toBe(true)
    expect(solicitacaoMaerskFeita(exp({ ...feita, status: 'archived' }))).toBe(true)
    expect(solicitacaoMaerskFeita(exp({ ...feita, armador: 'MSC' }))).toBe(false)
    expect(solicitacaoMaerskFeita(exp())).toBe(false)
  })

  it('não muda a contagem de etapas', () => {
    expect(contagemEtapas(exp({ solicitacaoMaerskEm: '2026-12-23T17:30:00.000Z' }))).toEqual(contagemEtapas(exp()))
  })
})
