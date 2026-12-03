import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { mensagemDeErro } from '../lib/mensagens'
import { marcarFeita } from '../lib/pendenciasDb'

// Marca ou desmarca uma pendência como feita (lista de Pendências e Início).
// Ao concluir, o aviso traz "Desfazer": a linha some do lugar e um clique sem
// querer seria difícil de achar depois.
export function useConcluirPendencia() {
  const { user } = useAuth()
  const showToast = useToast()

  const marcar = async (item, feito) => {
    try {
      await marcarFeita(item.id, feito, user.email)
      return true
    } catch (err) {
      console.error('Erro ao atualizar pendência:', err)
      showToast(mensagemDeErro('atualizar a pendência', err), 'error')
      return false
    }
  }

  return async (item, feito) => {
    if (!(await marcar(item, feito)) || !feito) return
    showToast('Pendência concluída.', 'success', {
      chave: `pendencia-${item.id}`,
      detalhe: item.titulo,
      acao: { rotulo: 'Desfazer', onClick: () => marcar(item, false) },
    })
  }
}
