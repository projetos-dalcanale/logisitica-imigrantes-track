import { useEffect, useState } from 'react'

const CONFERIR_A_CADA = 30 * 60_000

// Saiu uma versão nova do app com esta aba aberta? O service worker baixa e
// assume sozinho (autoUpdate), mas a tela só muda ao recarregar. Como o app fica
// aberto o dia todo, também pergunta de tempos em tempos se há versão nova.
export function useVersaoNova() {
  const [nova, setNova] = useState(false)

  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    // Primeira visita: o service worker também "assume", mas não é versão nova.
    let tinhaVersao = !!sw.controller
    const aoTrocar = () => {
      if (tinhaVersao) setNova(true)
      tinhaVersao = true
    }
    const conferir = () => {
      if (navigator.onLine) sw.getRegistration().then((r) => r?.update()).catch(() => {})
    }
    sw.addEventListener('controllerchange', aoTrocar)
    const timer = setInterval(conferir, CONFERIR_A_CADA)
    return () => {
      sw.removeEventListener('controllerchange', aoTrocar)
      clearInterval(timer)
    }
  }, [])

  return nova
}
