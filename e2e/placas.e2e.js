// Placa cavalo e placa carreta: criar um processo com placas separadas em cada
// contêiner. Compartilha o banco do emulador com os outros arquivos (ordem
// alfabética): o teste cria os próprios dados.
import { expect, test } from '@playwright/test'
import { USUARIO } from './dados.mjs'

const entrar = async (page) => {
  await page.goto('/')
  await page.locator('#auth-email').fill(USUARIO.email)
  await page.locator('#auth-password').fill(USUARIO.senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()
}

const novoProcesso = async (page, nome) => {
  await page.getByRole('button', { name: 'Novo processo', exact: true }).click()
  await page.locator('#np-importador').fill(nome)
  await page.getByRole('button', { name: 'Obrigatório' }).click()
  await page.getByRole('option', { name: 'MSC', exact: true }).click()
}

// Texto de todos os campos de entrada de um trecho da ficha.
const valoresDosCampos = (trecho) => trecho.locator('input').evaluateAll((els) => els.map((e) => e.value))

test('processo com 2 contêineres: cada contêiner guarda as suas placas', async ({ page }) => {
  const nome = `Placas Dois ${Date.now()}`
  await entrar(page)
  await novoProcesso(page, nome)
  await page.getByRole('button', { name: 'Adicionar contêiner' }).click()
  await page.getByLabel('Placa cavalo do contêiner 1').fill('AAA1A11')
  await page.getByLabel('Placa carreta do contêiner 1').fill('BBB2B22')
  await page.getByLabel('Placa cavalo do contêiner 2').fill('CCC3C33')
  await page.getByLabel('Placa carreta do contêiner 2').fill('DDD4D44')
  await page.getByRole('button', { name: 'Criar' }).click()
  await expect(page.getByText(nome)).toBeVisible()

  await page.getByText(nome).click()
  const ficha = page.getByRole('dialog')
  const secoes = ficha.locator('section[data-secao^="conteiner-"]')
  await expect(secoes).toHaveCount(2)
  const primeiro = await valoresDosCampos(secoes.nth(0))
  const segundo = await valoresDosCampos(secoes.nth(1))
  expect(primeiro).toEqual(expect.arrayContaining(['AAA1A11', 'BBB2B22']))
  expect(segundo).toEqual(expect.arrayContaining(['CCC3C33', 'DDD4D44']))
  expect(primeiro).not.toContain('CCC3C33')
})
