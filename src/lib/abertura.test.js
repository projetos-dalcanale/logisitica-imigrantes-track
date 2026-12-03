import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// A tela de abertura do index.html é uma cópia do Logo (aparece antes do React).
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), 'utf8')

it('a tela de abertura usa o mesmo desenho e as mesmas cores do Logo', () => {
  const html = ler('../../index.html')
  const logo = ler('../components/Logo.jsx')
  const desenhos = [...logo.matchAll(/ d="([^"]+)"/g)].map((m) => m[1])
  expect(desenhos.length).toBeGreaterThan(0)
  for (const d of desenhos) expect(html).toContain(d)
  for (const cor of ['from-blue-500', 'to-blue-300', 'dark:to-blue-800']) expect(html).toContain(cor)
})
