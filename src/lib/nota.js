// Observações do processo: um texto só, que abre grande (NotaModal).
export const LIMITE_NOTA = 5000

const formatar = (n) => n.toLocaleString('pt-BR')

// Contador que só aparece perto do limite (a partir de 90%), ex: "4.500 de 5.000".
export function contadorDaNota(texto) {
  const tamanho = (texto || '').length
  if (tamanho < LIMITE_NOTA * 0.9) return ''
  return `${formatar(tamanho)} de ${formatar(LIMITE_NOTA)}`
}
