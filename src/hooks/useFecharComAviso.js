import { useDialog } from '../contexts/DialogContext'

// Fechar uma janela de preenchimento: se há algo digitado, pergunta antes de
// descartar (Esc e clique fora também passam por aqui). Devolve false quando a
// pessoa prefere continuar, para a folha do celular voltar a subir.
export function useFecharComAviso(mudou, fechar) {
  const { confirm } = useDialog()
  return async () => {
    if (mudou) {
      const ok = await confirm({
        title: 'Descartar o que foi digitado?',
        message: 'O que você preencheu ainda não foi salvo e será perdido.',
        confirmLabel: 'Descartar',
        cancelLabel: 'Continuar',
        danger: true,
      })
      if (!ok) return false
    }
    fechar()
    return true
  }
}
