import { describe, expect, it } from 'vitest'
import { combina, filtroDaLista } from './busca'

describe('busca', () => {
  it('acha contêiner, placa e documento com ou sem pontuação', () => {
    const campos = ['DEMU 104.827-2', 'QRS4F56', '26/0041237-5']
    for (const q of ['DEMU 104.827-2', 'DEMU1048272', 'demu 1048272', '1048272', '104827', 'QRS-4F56', 'qrs4f56', '2600412375']) {
      expect(combina(campos, q), q).toBe(true)
    }
  })

  it('ignora acentos dos dois lados', () => {
    expect(combina(['Têxtil Horizonte'], 'textil')).toBe(true)
    expect(combina(['Ceramica Azul'], 'cerâmica')).toBe(true)
  })

  it('acha palavras em qualquer ordem, mas precisa de todas', () => {
    expect(combina(['MSC', 'Agro Vale Verde'], 'agro msc')).toBe(true)
    expect(combina(['MSC', 'Agro Vale Verde'], 'agro maersk')).toBe(false)
  })

  it('não junta o fim de um campo com o começo do outro', () => {
    expect(combina(['Lote 12', '34 caixas'], '1234')).toBe(false)
  })

  it('não traz texto só parecido (letras soltas)', () => {
    expect(combina(['Café Planalto Exportadora', 'MV ATLANTIC STAR', 'Luciano Ferraz'], 'textil')).toBe(false)
  })

  it('busca vazia mostra tudo; campos vazios não atrapalham', () => {
    expect(combina(['MSC'], '  ')).toBe(true)
    expect(combina([null, undefined, '', 'MSC'], 'msc')).toBe(true)
  })

  it('listas de escolha procuram nas palavras-chave, não no id', () => {
    expect(filtroDaLista('id123', 'demu1048272', ['DEMU 104.827-2'])).toBe(1)
    expect(filtroDaLista('id123', 'id123', ['DEMU 104.827-2'])).toBe(0)
    expect(filtroDaLista('ir importações', 'importacoes', [])).toBe(1)
  })
})
