import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { duracaoDoAviso, empilharAviso } from '../lib/avisos'

const ToastContext = createContext(null)

const TOAST_STYLES = {
  success: { icon: CircleCheck, color: 'text-emerald-500' },
  error: { icon: CircleAlert, color: 'text-red-400' },
  aviso: { icon: TriangleAlert, color: 'text-yellow-500' },
  info: { icon: Info, color: 'text-slate-400' },
}

let nextId = 0

// Um aviso na tela. O tempo para de contar com o mouse em cima ou o foco nele,
// para o "Desfazer" não sumir na hora do clique.
function Aviso({ aviso, onFechar }) {
  const { id, message, detalhe, type, acao } = aviso
  const cfg = TOAST_STYLES[type] || TOAST_STYLES.success
  const Icon = cfg.icon
  const [parado, setParado] = useState(false)
  const duracao = duracaoDoAviso(aviso)

  useEffect(() => {
    if (parado || duracao === null) return
    const t = setTimeout(() => onFechar(id), duracao)
    return () => clearTimeout(t)
  }, [parado, duracao, id, onFechar])

  return (
    <motion.div
      layout
      data-aviso
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 34 }}
      onMouseEnter={() => setParado(true)}
      onMouseLeave={() => setParado(false)}
      onFocus={() => setParado(true)}
      onBlur={() => setParado(false)}
      className="pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-card bg-navy-800/90 py-2.5 pl-3.5 pr-4 text-[14px] font-medium text-ink shadow-lift ring-[0.5px] ring-black/10 backdrop-blur-xl dark:ring-white/10"
    >
      <Icon className={`size-[18px] shrink-0 ${cfg.color}`} strokeWidth={2.25} />
      <span className="min-w-0">
        <span className="block">{message}</span>
        {detalhe && <span className="block truncate text-[13px] font-normal text-slate-400">{detalhe}</span>}
      </span>
      {acao && (
        <button
          type="button"
          onClick={() => {
            onFechar(id)
            acao.onClick()
          }}
          className="-mr-2 ml-2 h-8 shrink-0 rounded-full bg-slate-500/15 px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-slate-500/25"
        >
          {acao.rotulo}
        </button>
      )}
      {type === 'error' && (
        <button type="button" aria-label="Fechar aviso" onClick={() => onFechar(id)} className="-mr-2 flex size-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-500/15 hover:text-ink">
          <X className="size-4" strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </motion.div>
  )
}

// NOTIFICAÇÕES RÁPIDAS (TOAST): feedback curto depois de uma ação, sem
// interromper o uso. Some sozinho, menos o de erro, que fica até a pessoa fechar.
// Embaixo no centro (celular) ou à esquerda, ao lado do menu (à direita cobriria
// os botões do painel do processo). Tipos: success, aviso (faltou algo), error, info.
// O terceiro argumento é opcional: { detalhe (segunda linha), acao: { rotulo,
// onClick } (botão, ex.: "Desfazer"), chave (identifica o aviso) }.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const fechar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const showToast = useCallback((message, type = 'success', opcoes = {}) => {
    const aviso = { ...opcoes, id: ++nextId, message, type }
    setToasts((t) => empilharAviso(t, aviso))
  }, [])

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-5 lg:items-start lg:pl-[268px]">
        <AnimatePresence initial={false}>
          {toasts.map((aviso) => (
            <Aviso key={aviso.id} aviso={aviso} onFechar={fechar} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}
