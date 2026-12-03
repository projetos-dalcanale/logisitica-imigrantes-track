import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

// PADRÃO VISUAL: poucos tamanhos de letra e de canto, iguais em todas as telas.
const src = dirname(fileURLToPath(import.meta.url))
const telas = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.jsx'))
const usos = (arquivos, regra) => arquivos.flatMap((f) => [...readFileSync(join(src, f), 'utf8').matchAll(regra)].map((m) => `${f}: ${m[0]}`))

// Em px. text-xs (12), text-sm (14) e text-xl (20) são os mesmos tamanhos.
const LETRAS = ['12', '13', '14', '15', '17', '20', '28']

it('letras: só os tamanhos do padrão', () => {
  const fora = [
    ...usos(telas, /text-\[([0-9.]+)px\]/g).filter((u) => !LETRAS.some((n) => u.endsWith(`[${n}px]`))),
    ...usos(telas, /\btext-(base|lg|[2-9]xl)\b/g),
  ]
  expect(fora).toEqual([])
})

// 8 (rounded-lg), 10, 12 (rounded-xl), 18 (rounded-card) e redondo (rounded-full).
// O logo, a animação dele e as barras do gráfico têm desenho próprio.
it('cantos: só as medidas do padrão', () => {
  const fora = usos(telas.filter((f) => !/Logo|Splash|SemanaChart/.test(f)), /\brounded(-[a-z]{1,2})?-(\[[^\]]+\]|xs|sm|md|2xl|3xl)(?![\w-])/g).filter((u) => !/\[10px\]$/.test(u))
  expect(fora).toEqual([])
})
