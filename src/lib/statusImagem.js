// IMAGEM DE STATUS: cartão nas cores da empresa, desenhado num <canvas>,
// para copiar e colar no e-mail do cliente (ou baixar como PNG).
import { EMPRESA } from '../marca'
import { dadosDoProcesso, rotuloContainer } from './status'
import { ehCargaSolta, formatarDataHoraCurta, identificacaoUnidade } from './processos'

// Etapas da barra de progresso por tipo de processo.
export const etapasDaImagem = (proc) => {
  if (proc.type === 'export') return ['Vazio retirado', 'Estufado', 'Em rota', 'Entregue no terminal']
  const etapas = ['Liberado', 'Em rota', 'Entregue', 'Vazio devolvido']
  return proc.finalizacaoVazio === 'baixa' || ehCargaSolta(proc) ? etapas.slice(0, 3) : etapas
}

// Situações que o responsável escolhe. `etapa` = até onde chegou na barra
// (-1 = nenhuma ainda; null = sem barra).
export const opcoesDeStatus = (proc) => {
  if (proc.type === 'export') {
    return [
      { id: 'vazio', titulo: 'Vazio retirado', etapa: 0 },
      { id: 'estufado', titulo: 'Estufagem concluída', etapa: 1 },
      // Numeração, tara e lacre para o cliente conferir (as fotos vão anexadas
      // no e-mail). Sem barra de progresso: pode ir bem antes do embarque
      // (retirada antecipada para cumprir o Draft).
      { id: 'dados', titulo: 'Dados do contêiner', etapa: null, tabela: true, detalhes: 'Segue abaixo dados do container e fotos em anexo para conferência.' },
      // Vai junto do print do armador: abertura do gate e deadline digitados
      // viram caixas na imagem (`previsoes`). Pode ser mandado mais de uma vez
      // quando as datas mudam, por isso sem barra.
      { id: 'navio', titulo: 'Previsões do navio', etapa: null, previsoes: true, detalhes: 'Conforme print em anexo, seguem abaixo as previsões do navio.' },
      { id: 'rota', titulo: 'Veículo em rota', etapa: 2 },
      { id: 'terminal', titulo: 'Cheio entregue no terminal', etapa: 3 },
      { id: 'agendamentos', titulo: 'Status dos agendamentos', etapa: null, agendamentos: true, detalhes: 'Segue a programação dos agendamentos.' },
      { id: 'outro', titulo: 'Atualização do processo', etapa: null },
    ]
  }
  const opcoes = [
    { id: 'aguardando', titulo: 'Aguardando liberação', etapa: -1 },
    { id: 'liberado', titulo: 'Carregamento liberado', etapa: 0 },
    { id: 'rota', titulo: 'Veículo em rota', etapa: 1 },
    { id: 'entregue', titulo: 'Carga entregue', etapa: 2 },
    { id: 'devolvido', titulo: 'Contêiner devolvido', etapa: 3 },
    { id: 'agendamentos', titulo: 'Status dos agendamentos', etapa: null, agendamentos: true, detalhes: 'Segue a programação dos agendamentos.' },
    { id: 'outro', titulo: 'Atualização do processo', etapa: null },
  ]
  return proc.finalizacaoVazio === 'baixa' || ehCargaSolta(proc) ? opcoes.filter((o) => o.id !== 'devolvido') : opcoes
}

// Rascunho do status ao passar para outro processo: título, detalhes, previsões
// e contêineres eram do anterior (muitas vezes outro cliente) e não podem ir
// junto. Fica só a situação escolhida, com os textos prontos dela.
export const trocarProcesso = (rascunho, id, proc) => {
  if (id === rascunho.procId) return rascunho
  const opcao = proc && opcoesDeStatus(proc).find((o) => o.id === rascunho.statusId)
  return { ...rascunho, procId: id, statusId: opcao?.id || '', titulo: opcao?.titulo || '', detalhes: opcao?.detalhes || '', ctIds: null, gate: '', deadline: '' }
}

// Numeração, tara e lacre de cada contêiner (tara só com números ganha "kg").
export const dadosDosContainers = (proc) =>
  (proc.containers || []).map((ct) => {
    const tara = String(ct.tara || '').trim()
    return {
      numero: rotuloContainer(ct) || '—',
      tara: /^\d+$/.test(tara) ? `${Number(tara).toLocaleString('pt-BR')} kg` : tara || '—',
      lacre: String(ct.lacre || '').trim() || '—',
    }
  })

// STATUS DOS AGENDAMENTOS: tabela de contêineres e datas. "Cheios" é o
// carregamento (importação) ou o depósito do cheio (exportação); "vazios" é a
// devolução do vazio (importação) ou a retirada do vazio (exportação). Na
// baixa e na carga solta não existe devolução, então só há cheios.
const semVazios = (proc) => proc.type === 'import' && (proc.finalizacaoVazio === 'baixa' || ehCargaSolta(proc))

const COLUNAS_AGENDAMENTO = {
  import: { cheios: { id: 'ag_carga', rotulo: 'Carregamento' }, vazios: { id: 'ag_vazio', rotulo: 'Devolução do vazio' }, ordem: ['cheios', 'vazios'] },
  export: { cheios: { id: 'agCheio', rotulo: 'Depósito do cheio' }, vazios: { id: 'agVazio', rotulo: 'Retirada do vazio' }, ordem: ['vazios', 'cheios'] },
}

// Opções do seletor "Incluir" (cheios, vazios ou os dois) para o processo.
export const filtrosDeAgendamento = (proc) =>
  semVazios(proc)
    ? [{ value: 'cheios', label: 'Cheios' }]
    : [{ value: 'cheios', label: 'Cheios' }, { value: 'vazios', label: 'Vazios' }, { value: 'ambos', label: 'Os dois' }]

// Nome da primeira coluna: na carga solta a linha é a carga ("104 caixas"), não um contêiner.
export const rotuloDaUnidade = (proc) => (ehCargaSolta(proc) ? 'Carga' : 'Contêiner')

// Colunas pedidas e uma linha por contêiner, da menor data (entre as colunas
// exibidas) para a maior; sem data no fim, empate na ordem gravada.
export const agendamentosDosContainers = (proc, filtro) => {
  const cfg = COLUNAS_AGENDAMENTO[proc.type === 'export' ? 'export' : 'import']
  const pedido = semVazios(proc) ? 'cheios' : filtro
  const colunas = cfg.ordem.filter((k) => pedido === 'ambos' || pedido === k).map((k) => ({ id: cfg[k].id, rotulo: cfg[k].rotulo }))
  const dataDe = (ct, id) => (proc.type === 'export' ? ct[id] : ct.checklist?.[id])
  const linhas = (proc.containers || [])
    .map((ct, i) => {
      const tempos = colunas.map((c) => new Date(dataDe(ct, c.id) || '').getTime())
      const validos = tempos.filter((t) => !isNaN(t))
      return {
        i,
        t: validos.length ? Math.min(...validos) : Infinity,
        numero: ehCargaSolta(proc) ? identificacaoUnidade(proc, ct) : rotuloContainer(ct) || '—',
        valores: colunas.map((c) => formatarDataHoraCurta(dataDe(ct, c.id)) || '—'),
      }
    })
    .sort((a, b) => (a.t === b.t ? a.i - b.i : a.t - b.t))
    .map(({ numero, valores }) => ({ numero, valores }))
  return { colunas, linhas }
}

// TABELAS DA IMAGEM: cada coluna ocupa uma fatia da largura (`ini` e `fim`,
// de 0 a 1) e cada linha é a lista de textos na ordem das colunas.
export const gradeDosContainers = (proc) => ({
  colunas: [
    { rotulo: 'Contêiner', ini: 0, fim: 0.45 },
    { rotulo: 'Tara', ini: 0.45, fim: 0.7 },
    { rotulo: 'Lacre', ini: 0.7, fim: 1 },
  ],
  linhas: dadosDosContainers(proc).map((l) => [l.numero, l.tara, l.lacre]),
})

export const gradeDeAgendamentos = (proc, filtro) => {
  const { colunas, linhas } = agendamentosDosContainers(proc, filtro)
  const primeira = 0.34
  const fatia = (1 - primeira) / Math.max(colunas.length, 1)
  return {
    colunas: [
      { rotulo: rotuloDaUnidade(proc), ini: 0, fim: primeira },
      ...colunas.map((c, k) => ({ rotulo: c.rotulo, ini: primeira + k * fatia, fim: k === colunas.length - 1 ? 1 : primeira + (k + 1) * fatia })),
    ],
    linhas: linhas.map((l) => [l.numero, ...l.valores]),
  }
}

// Quebra um texto em linhas que caibam na largura (medida injetável para teste).
export const quebrarLinhas = (texto, largura, medir) => {
  const linhas = []
  for (const paragrafo of String(texto || '').split('\n')) {
    let atual = ''
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra
      if (atual && medir(tentativa) > largura) {
        linhas.push(atual)
        atual = palavra
      } else {
        atual = tentativa
      }
    }
    linhas.push(atual)
  }
  while (linhas.length && !linhas[linhas.length - 1]) linhas.pop()
  return linhas
}

// CAIXAS DE DADOS: cada fileira diz onde fica cada caixa (`x`, `largura`) e
// cada texto dentro dela (`dx`, `dy`, a partir do primeiro). `medir` dá a
// largura do texto na fonte dos valores.
const VAO = 12 // entre caixas
const RECUO = 14 // da borda da caixa até o texto
const alturaDaCaixa = (ultimoDy) => 22 + 20 + ultimoDy + 21 + 16

// Caixas [rótulo, valor] lado a lado, com a mesma largura. Com
// `ajustarUltima`, a última cresce (até 40%) para o valor caber numa linha só.
export const fileiraDeCaixas = (caixas, total, medir, ajustarUltima = false) => {
  const util = total - (caixas.length - 1) * VAO
  const igual = util / caixas.length
  const ultima = ajustarUltima ? Math.max(igual, Math.min(Math.ceil(medir(caixas.at(-1)[1])) + 2 * RECUO, util * 0.4)) : igual
  const demais = caixas.length > 1 ? (util - ultima) / (caixas.length - 1) : 0
  const prontas = caixas.map(([rotulo, valor], i) => {
    const largura = i === caixas.length - 1 ? ultima : demais
    const textos = quebrarLinhas(valor, largura - 2 * RECUO, medir).map((texto, j) => ({ texto, dx: 0, dy: j * 21 }))
    return { rotulo, x: i * (demais + VAO), largura, textos }
  })
  return { caixas: prontas, altura: alturaDaCaixa(Math.max(...prontas.map((c) => (c.textos.length - 1) * 21))) }
}

// Vários contêineres: uma caixa da largura toda, em duas colunas alinhadas com
// as duas caixas de cima (cliente e documento). Se algum não couber em meia
// largura, um por linha.
export const fileiraDeUnidades = (rotulo, unidades, total, medir) => {
  const passo = (total + VAO) / 2
  const colunas = Math.max(...unidades.map(medir)) <= passo - VAO - RECUO ? 2 : 1
  const textos = unidades.map((texto, i) => ({ texto, dx: (i % colunas) * passo, dy: Math.floor(i / colunas) * 26 }))
  return { caixas: [{ rotulo, x: 0, largura: total, textos }], altura: alturaDaCaixa(textos.at(-1).dy) }
}

// PNG com DPI (chunk pHYs): com 2x de resolução, marcar 192 DPI faz o
// Outlook/Word mostrarem a imagem no tamanho certo, sem ficar gigante.
const TABELA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export const crc32 = (bytes) => {
  let c = 0xffffffff
  for (const b of bytes) c = TABELA_CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export const pngComDpi = (png, dpi) => {
  const ppm = Math.round(dpi / 0.0254)
  const dados = new Uint8Array(13)
  const dv = new DataView(dados.buffer)
  dados.set([0x70, 0x48, 0x59, 0x73]) // "pHYs"
  dv.setUint32(4, ppm)
  dv.setUint32(8, ppm)
  dados[12] = 1 // unidade: metro
  const chunk = new Uint8Array(4 + 13 + 4)
  const cv = new DataView(chunk.buffer)
  cv.setUint32(0, 9)
  chunk.set(dados, 4)
  cv.setUint32(17, crc32(dados))
  const fimIHDR = 8 + 4 + 4 + 13 + 4 // assinatura + IHDR completo
  const out = new Uint8Array(png.length + chunk.length)
  out.set(png.subarray(0, fimIHDR), 0)
  out.set(chunk, fimIHDR)
  out.set(png.subarray(fimIHDR), fimIHDR + chunk.length)
  return out
}

// ---- Desenho ----

export const LARGURA = 720
export const ESCALA = 2
const FONTE = '"Inter Variable", "Segoe UI", Arial, sans-serif'
const COR = {
  vermelho: '#ce111e',
  vermelhoClaro: '#e2232b',
  vermelhoEscuro: '#a80008',
  tinta: '#1d1d1f',
  cinza: '#6e6e73',
  cinzaClaro: '#86868b',
  linha: '#e5e5ea',
  fundoInfo: '#f5f5f7',
}
// Caminhos do ícone de caminhão (Lucide), o mesmo do logo do app.
const CAMINHAO = [
  'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2',
  'M15 18H9',
  'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14',
]

const pad = (n) => String(n).padStart(2, '0')
const fonte = (peso, tamanho) => `${peso} ${tamanho}px ${FONTE}`

const retanguloArredondado = (ctx, x, y, w, h, r) => {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

// PREVISÕES DO NAVIO: caixas em destaque, acima de cliente/booking (navio do
// processo, abertura do gate e deadline digitados). Só entram as preenchidas.
export const caixasDePrevisao = (proc, { gate = '', deadline = '' } = {}) =>
  [
    ['Navio', (proc?.navio || '').trim()],
    ['Abertura do gate', gate.trim()],
    ['Deadline', deadline.trim()],
  ].filter(([, v]) => v)

// Calcula a altura e desenha o cartão. `canvas` é redimensionado. `destaque`:
// caixas [rótulo, valor] numa fileira ACIMA de cliente/documento (o assunto
// principal do status, ex.: previsões do navio); com ela, os contêineres
// não aparecem: embaixo ficam só cliente e documento.
export const desenharStatus = (canvas, { proc, titulo, detalhes, etapa, tabela = false, grade = null, destaque = [], data = new Date() }) => {
  const ctx = canvas.getContext('2d')
  const { cliente, documento, unidades, rotuloUnidade } = dadosDoProcesso(proc)
  // Tabela abaixo das caixas de dados: a `grade` pedida ou, com `tabela`, a de numeração/tara/lacre.
  const quadro = grade || (tabela ? gradeDosContainers(proc) : null)
  const M = 36 // margem interna
  const W = LARGURA
  const etapas = etapa === null ? null : etapasDaImagem(proc)

  // Medidas de texto para saber a altura antes de desenhar.
  const medir = (f) => (t) => {
    ctx.font = f
    return ctx.measureText(t).width
  }
  const linhasTitulo = quebrarLinhas(titulo || 'Atualização do processo', W - 2 * M, medir(fonte(700, 28)))
  const linhasDetalhes = quebrarLinhas(detalhes, W - 2 * M, medir(fonte(400, 16)))
  const info = [
    ['Cliente', cliente || '—'],
    [documento?.rotulo || 'Documento', documento?.numero || '—'],
  ]
  // Um contêiner só (ou a carga solta) fica ao lado de cliente e documento;
  // vários ganham a própria caixa embaixo. Com a tabela de dados, os
  // contêineres aparecem nela; com destaque, ficam de fora.
  const mostrarUnidades = !quadro && !destaque.length
  const varias = mostrarUnidades && unidades.length > 1
  const unica = mostrarUnidades && !varias
  if (unica) info.push([rotuloUnidade, unidades[0] || '—'])
  const linhasTabela = quadro ? quadro.linhas : []
  const alturaTabela = quadro ? 38 + Math.max(linhasTabela.length, 1) * 40 + 6 : 0
  const medirValor = medir(fonte(600, 15))
  const fileiras = [
    destaque.length && fileiraDeCaixas(destaque, W - 2 * M, medirValor),
    fileiraDeCaixas(info, W - 2 * M, medirValor, unica && !ehCargaSolta(proc)),
    varias && fileiraDeUnidades(rotuloUnidade, unidades, W - 2 * M, medirValor),
  ].filter(Boolean)
  const alturaInfo = fileiras.reduce((s, f) => s + f.altura, 0) + (fileiras.length - 1) * VAO

  const H_TOPO = 92
  let altura = H_TOPO + 34 + 18 + linhasTitulo.length * 36
  if (etapas) altura += 30 + 62
  if (linhasDetalhes.length) altura += 22 + linhasDetalhes.length * 25
  altura += 28 + alturaInfo + 28 + 1 + 44
  if (quadro) altura += 12 + alturaTabela

  canvas.width = W * ESCALA
  canvas.height = Math.ceil(altura) * ESCALA
  ctx.setTransform(ESCALA, 0, 0, ESCALA, 0, 0)
  ctx.textBaseline = 'alphabetic'

  // Cartão branco com cantos arredondados (fundo transparente em volta).
  ctx.save()
  retanguloArredondado(ctx, 0, 0, W, altura, 20)
  ctx.clip()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, altura)

  // Faixa superior na cor da marca.
  const grad = ctx.createLinearGradient(0, 0, W, H_TOPO)
  grad.addColorStop(0, COR.vermelhoClaro)
  grad.addColorStop(1, COR.vermelhoEscuro)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H_TOPO)

  // Logo: quadrado branco translúcido com o caminhão.
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  retanguloArredondado(ctx, M, 22, 48, 48, 13)
  ctx.fill()
  ctx.save()
  ctx.translate(M + 10, 32)
  ctx.scale(28 / 24, 28 / 24)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.1
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of CAMINHAO) ctx.stroke(new Path2D(d))
  for (const cx of [17, 7]) {
    ctx.beginPath()
    ctx.arc(cx, 18, 2, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()

  ctx.fillStyle = '#ffffff'
  ctx.font = fonte(700, 20)
  ctx.fillText(EMPRESA, M + 64, 44)
  ctx.font = fonte(500, 13)
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.fillText('Atualização de status', M + 64, 64)

  ctx.textAlign = 'right'
  ctx.font = fonte(700, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(`${pad(data.getHours())}:${pad(data.getMinutes())}`, W - M, 44)
  ctx.font = fonte(500, 13)
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.fillText(`${pad(data.getDate())}/${pad(data.getMonth() + 1)}/${data.getFullYear()}`, W - M, 64)
  ctx.textAlign = 'left'

  // Título do status.
  let y = H_TOPO + 34
  ctx.font = fonte(700, 11)
  ctx.fillStyle = COR.vermelho
  ctx.letterSpacing = '1.5px'
  ctx.fillText('STATUS', M, y)
  ctx.letterSpacing = '0px'
  y += 18
  ctx.font = fonte(700, 28)
  ctx.fillStyle = COR.tinta
  for (const linha of linhasTitulo) {
    y += 30
    ctx.fillText(linha, M, y)
    y += 6
  }

  // Barra de progresso.
  if (etapas) {
    y += 30
    const x0 = M + 14
    const x1 = W - M - 14
    const passo = (x1 - x0) / (etapas.length - 1)
    const cy = y + 12
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.strokeStyle = COR.linha
    ctx.beginPath()
    ctx.moveTo(x0, cy)
    ctx.lineTo(x1, cy)
    ctx.stroke()
    if (etapa > 0) {
      ctx.strokeStyle = COR.vermelho
      ctx.beginPath()
      ctx.moveTo(x0, cy)
      ctx.lineTo(x0 + passo * Math.min(etapa, etapas.length - 1), cy)
      ctx.stroke()
    }
    etapas.forEach((nome, i) => {
      const cx = x0 + passo * i
      const feita = i <= etapa
      const proxima = i === etapa + 1
      ctx.beginPath()
      ctx.arc(cx, cy, feita ? 12 : 10, 0, Math.PI * 2)
      ctx.fillStyle = feita ? COR.vermelho : '#ffffff'
      ctx.fill()
      if (!feita) {
        ctx.lineWidth = proxima ? 3 : 2
        ctx.strokeStyle = proxima ? COR.vermelho : '#c7c7cc'
        ctx.stroke()
      }
      if (feita) {
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(cx - 5, cy)
        ctx.lineTo(cx - 1.5, cy + 3.5)
        ctx.lineTo(cx + 5, cy - 3.5)
        ctx.stroke()
      }
      ctx.font = fonte(i === etapa ? 700 : 500, 12.5)
      ctx.fillStyle = feita || proxima ? COR.tinta : COR.cinzaClaro
      ctx.textAlign = i === 0 ? 'left' : i === etapas.length - 1 ? 'right' : 'center'
      const tx = i === 0 ? cx - 12 : i === etapas.length - 1 ? cx + 12 : cx
      ctx.fillText(nome, tx, cy + 36)
      ctx.textAlign = 'left'
    })
    y += 62
  }

  // Detalhes escritos pelo responsável.
  if (linhasDetalhes.length) {
    y += 22
    ctx.font = fonte(400, 16)
    ctx.fillStyle = '#3a3a3c'
    for (const linha of linhasDetalhes) {
      y += 19
      ctx.fillText(linha, M, y)
      y += 6
    }
  }

  // Dados do processo em caixinhas.
  y += 28
  fileiras.forEach(({ caixas, altura: alturaFileira }, f) => {
    if (f > 0) y += VAO
    caixas.forEach(({ rotulo, x: xCaixa, largura, textos }) => {
      const x = M + xCaixa
      ctx.fillStyle = COR.fundoInfo
      retanguloArredondado(ctx, x, y, largura, alturaFileira, 12)
      ctx.fill()
      ctx.font = fonte(600, 11)
      ctx.fillStyle = COR.cinzaClaro
      ctx.letterSpacing = '1px'
      ctx.fillText(rotulo.toUpperCase(), x + RECUO, y + 24)
      ctx.letterSpacing = '0px'
      ctx.font = fonte(600, 15)
      ctx.fillStyle = COR.tinta
      textos.forEach(({ texto, dx, dy }) => ctx.fillText(texto, x + RECUO + dx, y + 46 + dy))
    })
    y += alturaFileira
  })

  // Tabela (numeração, tara e lacre; ou os agendamentos de cada contêiner).
  if (quadro) {
    y += 12
    const largura = W - 2 * M
    const util = largura - 32
    ctx.fillStyle = COR.fundoInfo
    retanguloArredondado(ctx, M, y, largura, alturaTabela, 12)
    ctx.fill()
    const cols = quadro.colunas // { rotulo, ini, fim }: fatia da largura útil, de 0 a 1
    ctx.font = fonte(600, 11)
    ctx.fillStyle = COR.cinzaClaro
    ctx.letterSpacing = '1px'
    cols.forEach((c) => ctx.fillText(c.rotulo.toUpperCase(), M + 16 + c.ini * util, y + 25))
    ctx.letterSpacing = '0px'
    ctx.font = fonte(600, 15)
    linhasTabela.forEach((linha, i) => {
      const ly = y + 38 + i * 40
      ctx.fillStyle = COR.linha
      ctx.fillRect(M + 16, ly, util, 1)
      ctx.fillStyle = COR.tinta
      cols.forEach((c, k) => {
        // Corta com "…" se não couber na coluna.
        const max = (c.fim - c.ini) * util - 12
        let texto = String(linha[k])
        while (texto.length > 1 && ctx.measureText(texto).width > max) texto = `${texto.slice(0, -2)}…`
        ctx.fillText(texto, M + 16 + c.ini * util, ly + 26)
      })
    })
    y += alturaTabela
  }
  y += 28

  // Rodapé.
  ctx.fillStyle = COR.linha
  ctx.fillRect(M, y, W - 2 * M, 1)
  ctx.font = fonte(500, 12)
  ctx.fillStyle = COR.cinzaClaro
  ctx.fillText(EMPRESA, M, y + 28)
  ctx.textAlign = 'right'
  ctx.fillText('Em caso de dúvidas, responda este e-mail.', W - M, y + 28)
  ctx.textAlign = 'left'

  ctx.restore()
  // Borda fina do cartão.
  ctx.strokeStyle = 'rgba(0,0,0,0.08)'
  ctx.lineWidth = 1
  retanguloArredondado(ctx, 0.5, 0.5, W - 1, altura - 1, 20)
  ctx.stroke()
}

// PNG final (com DPI ajustado) como Blob.
export const imagemDoCanvas = (canvas) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error('Falha ao gerar a imagem'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      resolve(new Blob([pngComDpi(bytes, 96 * ESCALA)], { type: 'image/png' }))
    }, 'image/png')
  })

// Largura com que a imagem aparece no e-mail (o corpo de um e-mail comum
// tem uns 600 px). Muitos programas ignoram o DPI do PNG e colam a imagem
// no tamanho real em pixels, então o tamanho vai travado no HTML copiado.
export const LARGURA_EMAIL = 560

// Versão reduzida (pixels reais = largura de exibição), para os programas
// que colam só a imagem.
export const imagemReduzida = (canvas, largura = LARGURA_EMAIL) =>
  new Promise((resolve, reject) => {
    const menor = document.createElement('canvas')
    menor.width = largura
    menor.height = Math.round((canvas.height * largura) / canvas.width)
    const ctx = menor.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, 0, 0, menor.width, menor.height)
    menor.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar a imagem'))), 'image/png')
  })

// HTML com a imagem em alta resolução, mas exibida na largura do e-mail.
export const htmlDaImagem = (canvas, alt, largura = LARGURA_EMAIL) => {
  const altura = Math.round((canvas.height * largura) / canvas.width)
  const texto = String(alt || '').replace(/[<>"&]/g, '')
  return `<img src="${canvas.toDataURL('image/png')}" width="${largura}" height="${altura}" alt="${texto}" style="width:${largura}px;height:${altura}px;max-width:100%;border:0;display:block">`
}
