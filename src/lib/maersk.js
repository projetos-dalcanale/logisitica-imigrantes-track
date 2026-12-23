// LEMBRETE DA MAERSK: nas exportações com a Maersk, a retirada precisa ser
// solicitada no site deles. Uma marcação por processo (booking), guardada em
// `solicitacaoMaerskEm` (data ISO; vazio = ainda não solicitada). Não é uma
// etapa: não entra na contagem nem bloqueia nada.
import { etapaExportFeita, exportSteps } from './processos'

export const TEXTO_MAERSK = 'Solicitar retirada no site da Maersk'

const RETIRADA = exportSteps.find((s) => s.id === 'agVazio')

const exportacaoMaersk = (proc) => proc.type === 'export' && /maersk/i.test(proc.armador || '')

export const solicitacaoMaerskFeita = (proc) => exportacaoMaersk(proc) && !!proc.solicitacaoMaerskEm

// Com o vazio já retirado em todos os contêineres, não há mais o que solicitar.
export const faltaSolicitarMaersk = (proc) => {
  if (!exportacaoMaersk(proc) || proc.status !== 'active' || proc.solicitacaoMaerskEm) return false
  const cts = proc.containers || []
  return !cts.length || cts.some((ct) => !etapaExportFeita(ct, RETIRADA))
}
