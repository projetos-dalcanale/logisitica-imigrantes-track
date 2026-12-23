import { useToast } from '../contexts/ToastContext'
import { mensagemDeErro } from '../lib/mensagens'
import { atualizarProcesso } from '../lib/processActions'

// Marca ou desmarca "solicitação feita no site da Maersk" (Início e ficha). Ao
// marcar, o aviso traz "Desfazer": o lembrete some e um clique sem querer
// passaria despercebido.
export function useSolicitacaoMaersk() {
  const showToast = useToast()

  const gravar = async (proc, feita) => {
    try {
      await atualizarProcesso(proc.id, { solicitacaoMaerskEm: feita ? new Date().toISOString() : '' })
    } catch (error) {
      console.error('Erro ao marcar a solicitação da Maersk:', error)
      showToast(mensagemDeErro('salvar a solicitação', error), 'error')
    }
  }

  // O aviso não espera a gravação: sem internet ela só termina na reconexão.
  return (proc, feita) => {
    gravar(proc, feita)
    if (!feita) return
    showToast('Solicitação na Maersk marcada como feita.', 'success', {
      chave: `maersk-${proc.id}`,
      detalhe: proc.exportador || undefined,
      acao: { rotulo: 'Desfazer', onClick: () => gravar(proc, false) },
    })
  }
}
