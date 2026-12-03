// Regras dos avisos rápidos (ToastContext): quanto tempo ficam e como se empilham.
const MAXIMO = 3

// Em milissegundos; null = fica até a pessoa fechar (erro).
export const duracaoDoAviso = ({ type, acao }) => {
  if (type === 'error') return null
  if (acao) return 8000 // tempo de ler e clicar em "Desfazer"
  return type === 'aviso' ? 5000 : 3200
}

const chaveDe = (x) => x.chave ?? x.message

// O mesmo aviso repetido não empilha: o novo toma o lugar do antigo. `chave`
// separa avisos de texto igual sobre coisas diferentes.
export const empilharAviso = (lista, novo) => [...lista.filter((x) => chaveDe(x) !== chaveDe(novo)).slice(1 - MAXIMO), novo]
