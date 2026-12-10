// Observações do processo: um texto só, que abre grande (NotaModal).
export const LIMITE_NOTA = 5000

const formatar = (n) => n.toLocaleString('pt-BR')

// Contador que só aparece perto do limite (a partir de 90%), ex: "4.500 de 5.000".
export function contadorDaNota(texto) {
  const tamanho = (texto || '').length
  if (tamanho < LIMITE_NOTA * 0.9) return ''
  return `${formatar(tamanho)} de ${formatar(LIMITE_NOTA)}`
}

// Estado da janela da nota: `texto` é o que está na tela; `base` é a última
// versão que a janela viu no servidor (ou salvou). Sem edição local, a janela
// acompanha o servidor: assim, abrir para ler e fechar não regrava um texto
// antigo por cima do que um colega (ou a ficha) acabou de salvar.
export function acompanharNota(estado, atual) {
  if (estado.base === atual || estado.texto !== estado.base) return estado
  return { texto: atual, base: atual }
}

export const deveSalvarNota = (estado, arquivado) => !arquivado && estado.texto !== estado.base
