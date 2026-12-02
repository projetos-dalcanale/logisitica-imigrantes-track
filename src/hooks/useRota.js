import { useEffect, useLayoutEffect, useRef } from 'react'
import { comoNavegar, lerRota, montarRota } from '../lib/rotas'

const rotaAtual = () => lerRota(window.location.pathname, window.location.search)

// Mantém o endereço do navegador igual à tela (aba + processo aberto) e avisa
// quando a pessoa usa Voltar/Avançar. `pausado`: ainda conferindo o processo
// que veio no endereço. `travado`: há um formulário aberto, então Voltar não
// muda a tela por baixo dele.
export function useRota({ aba, processo, pausado, travado, onIr }) {
  const atual = useRef({ aba, processo, travado, onIr })
  useLayoutEffect(() => {
    atual.current = { aba, processo, travado, onIr }
  })

  useEffect(() => {
    if (pausado) return
    const de = rotaAtual()
    const para = { aba, processo }
    const passo = comoNavegar(de, para, window.history.state?.abertoAqui === true)
    if (passo === 'voltar') window.history.back()
    else if (passo === 'avancar') {
      // Só conta como "aberto aqui" quando o passo anterior é esta mesma aba.
      window.history.pushState({ abertoAqui: !!processo && de.aba === aba }, '', montarRota(para))
    } else if (window.location.pathname + window.location.search !== montarRota(para)) {
      // Outro processo no painel, ou endereço desconhecido: arruma sem criar passo.
      window.history.replaceState(window.history.state, '', montarRota(para))
    }
  }, [aba, processo, pausado])

  useEffect(() => {
    const aoVoltar = () => {
      const { aba: a, processo: p, travado: preso, onIr: ir } = atual.current
      if (preso) window.history.pushState({ abertoAqui: !!p && rotaAtual().aba === a }, '', montarRota({ aba: a, processo: p }))
      else ir(rotaAtual())
    }
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [])
}
