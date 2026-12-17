// BUSCA: a mesma regra em todas as telas. Não diferencia maiúsculas, acentos
// nem pontuação ("DEMU1048272" acha "DEMU 104.827-2", "textil" acha "Têxtil").
const simplificar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

// Cada palavra digitada precisa aparecer em algum dos campos, em qualquer ordem.
// Os campos são vistos um a um: o fim de um não emenda no começo do outro.
export const combina = (campos, digitado) => {
  const palavras = String(digitado ?? '').split(/\s+/).map(simplificar).filter(Boolean)
  if (!palavras.length) return true
  const textos = campos.map(simplificar).filter(Boolean)
  return palavras.every((p) => textos.some((t) => t.includes(p)))
}

// `filter` das listas de escolha (cmdk): procura nas palavras-chave do item
// ou, sem elas, no próprio valor.
export const filtroDaLista = (valor, digitado, palavrasChave) =>
  combina(palavrasChave?.length ? palavrasChave : [valor], digitado) ? 1 : 0
