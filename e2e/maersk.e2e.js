// Lembrete de solicitar a retirada no site da Maersk: aparece sozinho na
// exportação nova, em todas as telas, e só some quando alguém marca.
import { expect, test } from '@playwright/test'
import { USUARIO } from './dados.mjs'

test.use({ viewport: { width: 1600, height: 900 } })

test('exportação da Maersk: o lembrete aparece, marca, desfaz e fica registrado', async ({ page }) => {
  const nome = `Café Maersk ${Date.now()}`
  const LEMBRETE = 'Solicitar retirada no site da Maersk'
  await page.goto('/')
  await page.locator('#auth-email').fill(USUARIO.email)
  await page.locator('#auth-password').fill(USUARIO.senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()

  await page.locator('aside').getByRole('button', { name: /Exportações/ }).click()
  await page.getByRole('button', { name: 'Novo processo', exact: true }).click()
  await page.locator('#np-exportador').fill(nome)
  await page.getByRole('button', { name: 'Obrigatório' }).click()
  await page.getByRole('option', { name: 'Maersk', exact: true }).click()
  await page.getByRole('button', { name: 'Criar' }).click()

  const ficha = page.getByRole('complementary', { name: 'Detalhes do processo' })
  const faixa = ficha.getByRole('region', { name: LEMBRETE })
  const cartao = page.getByRole('button').filter({ has: page.getByRole('heading', { level: 3, name: nome }) })
  await expect(faixa).toBeVisible()
  await expect(cartao).toContainText(LEMBRETE)

  // Marcar tira o lembrete; "Desfazer" traz de volta.
  await faixa.getByRole('button', { name: 'Já solicitei' }).click()
  await expect(faixa).toHaveCount(0)
  await expect(cartao).not.toContainText(LEMBRETE)
  await expect(ficha.getByText(/Feita em/)).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(faixa).toBeVisible()

  // Tabela: a etiqueta acompanha a linha.
  await page.getByRole('radio', { name: 'Tabela' }).click()
  await expect(page.locator('tr[data-linha]').filter({ hasText: nome })).toContainText('Solicitar na Maersk')
  await page.getByRole('radio', { name: 'Tabela' }).press('ArrowLeft')

  // Início: marca pelo quadro, e continua marcado depois de recarregar.
  await page.locator('aside').getByRole('button', { name: /Início/ }).click()
  const botao = page.getByRole('button', { name: `Já solicitei: ${nome}` })
  await expect(botao).toBeVisible()
  await botao.click()
  await expect(botao).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()
  await expect(page.getByText('Exportações em andamento')).toBeVisible()
  await expect(botao).toHaveCount(0)
})
