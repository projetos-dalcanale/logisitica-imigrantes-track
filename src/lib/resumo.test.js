import { describe, expect, it } from 'vitest'
import { resumoDaAba } from './resumo'
import { chaveEtapa, novoChecklistImport, stepsChecklistImport } from './processos'

const AGORA = new Date('2026-10-02T12:00:00').getTime()
const dataLocal = (ms) => {
  const d = new Date(ms)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const HORA = 3600000
const imp = (id, checklist = {}) => ({ id, type: 'import', status: 'active', containers: [{ id: 'c', checklist: { ...novoChecklistImport(), ...checklist } }] })
const exp = (id, deadlineDraft) => ({ id, type: 'export', status: 'active', containers: [{ id: 'c', deadlineDraft, checklist: {} }] })
const pronto = (id) => {
  const checklist = Object.fromEntries(stepsChecklistImport({}).map((s) => [chaveEtapa(s), 'true']))
  return imp(id, checklist)
}

const numeros = (itens) => itens.map((i) => [i.label, i.ids.size])
const idsDe = (itens, id) => [...itens.find((i) => i.id === id).ids].sort()

describe('resumoDaAba', () => {
  it('importação: em andamento e os que carregam nas próximas 24 h', () => {
    const lista = [
      imp('amanha', { ag_carga: dataLocal(AGORA + 20 * HORA) }),
      imp('depois', { ag_carga: dataLocal(AGORA + 30 * HORA) }),
      imp('passou', { ag_carga: dataLocal(AGORA - HORA) }),
      imp('carregado', { ag_carga: dataLocal(AGORA + HORA), ag_carga_check: 'true' }),
      { ...imp('arquivado'), status: 'archived' },
      exp('outra-aba'),
    ]
    const r = resumoDaAba(lista, 'import', AGORA)
    expect(numeros(r).slice(0, 2)).toEqual([['Em andamento', 4], ['Carregam em 24 h', 1]])
    expect(idsDe(r, 'em24h')).toEqual(['amanha'])
  })

  it('importação: prontos para arquivar são os de 100%', () => {
    const r = resumoDaAba([pronto('pronto'), imp('novo')], 'import', AGORA)
    expect(idsDe(r, 'prontos')).toEqual(['pronto'])
  })

  it('exportação: separa Draft perto do prazo e Draft atrasado', () => {
    const r = resumoDaAba([exp('perto', dataLocal(AGORA + 30 * HORA)), exp('atrasado', dataLocal(AGORA - 30 * HORA)), exp('sem')], 'export', AGORA)
    expect(numeros(r)).toEqual([['Em andamento', 3], ['Draft em até 3 dias', 1], ['Draft atrasado', 1]])
    expect(idsDe(r, 'draft')).toEqual(['perto'])
    expect(idsDe(r, 'atrasado')).toEqual(['atrasado'])
  })

  it('arquivados: total, importações e exportações', () => {
    const lista = [{ ...imp('i'), status: 'archived' }, { ...exp('e'), status: 'archived' }, imp('ativo')]
    const r = resumoDaAba(lista, 'archive', AGORA)
    expect(numeros(r)).toEqual([['Arquivados', 2], ['Importações', 1], ['Exportações', 1]])
    expect(idsDe(r, 'importacoes')).toEqual(['i'])
  })

  it('o primeiro número de cada aba é a lista toda', () => {
    for (const aba of ['import', 'export', 'archive']) expect(resumoDaAba([], aba, AGORA)[0].id).toBe('todos')
  })
})
