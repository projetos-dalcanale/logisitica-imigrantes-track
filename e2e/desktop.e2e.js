// Roteiros do uso no PC (tela larga): painel lateral, tabela
// e exportação. Compartilham o banco do emulador com app.e2e.js, que
// roda antes (ordem alfabética): aqui cada teste cria os próprios dados ou
// tolera o que já existe.
import { expect, test } from '@playwright/test'
import { USUARIO } from './dados.mjs'

const entrar = async (page) => {
  await page.goto('/')
  await page.locator('#auth-email').fill(USUARIO.email)
  await page.locator('#auth-password').fill(USUARIO.senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()
}

const irPara = (page, aba) => page.locator('aside').getByRole('button', { name: new RegExp(aba) }).click()

// Cria uma importação com o nome dado (um contêiner, armador MSC).
const criarImportacao = async (page, nome) => {
  await page.getByRole('button', { name: 'Novo processo', exact: true }).click()
  await page.locator('#np-importador').fill(nome)
  await page.getByRole('button', { name: 'Obrigatório' }).click()
  await page.getByRole('option', { name: 'MSC', exact: true }).click()
  await page.getByRole('button', { name: 'Criar' }).click()
  // na tela larga a ficha do processo novo já abre ao lado: o nome aparece duas vezes
  await expect(page.getByText(nome).first()).toBeVisible()
}

test.describe('painel lateral (tela larga)', () => {
  test.use({ viewport: { width: 1600, height: 900 } })

  test('abre o processo num painel ao lado da lista e troca de processo sem fechar', async ({ page }) => {
    const a = `Painel A ${Date.now()}`
    const b = `Painel B ${Date.now()}`
    await entrar(page)
    await criarImportacao(page, a)
    await criarImportacao(page, b)

    await page.getByText(a).click()
    const painel = page.getByRole('complementary', { name: 'Detalhes do processo' })
    await expect(painel.getByRole('heading', { name: a })).toBeVisible()
    // A lista continua visível e clicável; nada de janela por cima.
    await expect(page.getByText(b)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByText(b).click()
    await expect(painel.getByRole('heading', { name: b })).toBeVisible()
    await expect(painel.getByRole('heading', { name: a })).toHaveCount(0)
  })
})

test.describe('lista em tabela', () => {
  test.use({ viewport: { width: 1600, height: 900 } })

  test('tabela: alterna o modo, ordena por cliente, abre com Enter e lembra a escolha', async ({ page }) => {
    const alfa = `Alfa Tabela ${Date.now()}`
    const zeta = `Zeta Tabela ${Date.now()}`
    await entrar(page)
    await criarImportacao(page, zeta)
    await criarImportacao(page, alfa)

    await page.getByRole('radio', { name: 'Tabela' }).click()
    const linhas = page.locator('tr[data-linha]')
    await expect(linhas.filter({ hasText: alfa })).toBeVisible()
    const posicao = async (nome) => (await linhas.allInnerTexts()).findIndex((t) => t.includes(nome))

    // Um clique no título ordena de A a Z; outro, de Z a A.
    const cabecalho = page.getByRole('columnheader', { name: 'Cliente' })
    await cabecalho.getByRole('button').click()
    await expect(cabecalho).toHaveAttribute('aria-sort', 'ascending')
    expect(await posicao(alfa)).toBeLessThan(await posicao(zeta))
    await cabecalho.getByRole('button').click()
    await expect(cabecalho).toHaveAttribute('aria-sort', 'descending')
    expect(await posicao(zeta)).toBeLessThan(await posicao(alfa))

    // Teclado: foca a linha e abre com Enter (painel lateral nesta largura).
    await linhas.filter({ hasText: alfa }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('complementary', { name: 'Detalhes do processo' }).getByRole('heading', { name: alfa })).toBeVisible()

    // Recarregar volta para a mesma aba, com o mesmo processo aberto e o modo guardado.
    await page.reload()
    const painel = page.getByRole('complementary', { name: 'Detalhes do processo' })
    await expect(painel.getByRole('heading', { name: alfa })).toBeVisible()

    // Voltar fecha o processo e depois volta de aba, sem sair do app.
    await page.goBack()
    await expect(painel).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Importações' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole('heading', { level: 1, name: 'Importações' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Tabela' })).toHaveAttribute('aria-checked', 'true')

    // Exportação mostra a referência junto do cliente.
    await irPara(page, 'Exportações')
    await expect(linhas.filter({ hasText: 'Exportadora Teste' })).toContainText('FAT 26151')
  })
})

test.describe('exportar a lista', () => {
  test('CSV: continua baixando, agora com a próxima ação e o prazo no fim', async ({ page }) => {
    await entrar(page)
    await irPara(page, 'Importações')
    await page.getByRole('button', { name: 'Exportar' }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^CSV/ }).click()])
    expect(download.suggestedFilename()).toMatch(/\.csv$/)
    const texto = (await (await import('node:fs/promises')).readFile(await download.path(), 'utf8')).replace(/^﻿/, '')
    expect(texto.split('\r\n')[0]).toBe('Tipo;Status;Armador;Motorista;Placas;Importador/Exportador;Documento/Booking;Referência;Navio;Terminal de Carregamento;Terminal de Vazio;Destino do Contêiner;Contêineres;Qtd. Contêineres;Observações;Criado em;Próxima ação;Prazo')
  })

  test('copiar para e-mail: põe a tabela na área de transferência', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await entrar(page)
    await irPara(page, 'Importações')
    await page.getByRole('button', { name: 'Exportar' }).click()
    await page.getByRole('button', { name: /Copiar para e-mail/ }).click()
    await expect(page.getByText(/copiado\(s\): é só colar no e-mail/)).toBeVisible()
    const texto = await page.evaluate(() => navigator.clipboard.readText())
    expect(texto.split('\n')[0]).toMatch(/^Tipo\tStatus\tArmador/)
  })
})
