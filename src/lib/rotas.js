// ENDEREÇO DE CADA TELA: a aba vira o caminho (/importacoes) e o processo
// aberto vai em ?processo=ID. Assim o F5 e o botão Voltar funcionam.
// Caminho novo aqui já vale na Vercel (rewrite no vercel.json).
const CAMINHOS = {
  inicio: '',
  pendencias: 'pendencias',
  import: 'importacoes',
  export: 'exportacoes',
  archive: 'arquivados',
  status: 'status',
  fretes: 'fretes',
}

export const montarRota = ({ aba, processo }) => `/${CAMINHOS[aba] ?? ''}${processo ? `?processo=${encodeURIComponent(processo)}` : ''}`

export const lerRota = (pathname, search) => {
  const caminho = pathname.replace(/^\/+|\/+$/g, '')
  const aba = Object.keys(CAMINHOS).find((a) => CAMINHOS[a] === caminho) ?? 'inicio'
  return { aba, processo: new URLSearchParams(search).get('processo') || null }
}

// Como ir de uma tela à outra no histórico do navegador:
// avancar = novo passo, trocar = fica no mesmo passo, voltar = desfaz o passo.
// `abertoAqui`: o processo foi aberto a partir desta mesma aba, então o passo
// anterior do histórico é a própria lista.
export const comoNavegar = (de, para, abertoAqui = false) => {
  if (de.aba === para.aba && de.processo === para.processo) return 'nada'
  if (de.aba !== para.aba || !de.processo) return 'avancar'
  if (para.processo) return 'trocar'
  return abertoAqui ? 'voltar' : 'trocar'
}
