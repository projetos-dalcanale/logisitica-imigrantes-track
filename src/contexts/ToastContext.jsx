import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'

const ToastContext = createContext(null)

const TOAST_STYLES = {
  success: { icon: CircleCheck, color: 'text-emerald-500' },
  error: { icon: CircleAlert, color: 'text-red-400' },
  aviso: { icon: TriangleAlert, color: 'text-yellow-500' },
  info: { icon: Info, color: 'text-slate-400' },
}

let nextId = 0

// NOTIFICAÇÕES RÁPIDAS (TOAST): feedback curto depois de uma ação, sem
// interromper o uso. Some sozinho, menos o de erro, que fica até a pessoa fechar.
// Embaixo no centro (celular) ou à esquerda, ao lado do menu (à direita cobriria
// os botões do painel do processo). Tipos: success, aviso (faltou algo), error, info.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const fechar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const showToast = useCallback((message, type = 'success') => {
    const id = ++nextId
    // O mesmo aviso repetido não empilha: o novo toma o lugar do antigo.
    setToasts((t) => [...t.filter((x) => x.message !== message).slice(-2), { id, message, type }])
    if (type !== 'error') setTimeout(() => fechar(id), type === 'aviso' ? 5000 : 3200)
  }, [fechar])

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-5 lg:items-start lg:pl-[268px]">
        <AnimatePresence initial={false}>
          {toasts.map(({ id, message, type }) => {
            const cfg = TOAST_STYLES[type] || TOAST_STYLES.success
            const Icon = cfg.icon
            return (
              <motion.div
                key={id}
                layout
                data-aviso
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                className="pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-[20px] bg-navy-800/90 py-2.5 pl-3.5 pr-4 text-[14px] font-medium text-ink shadow-lift ring-[0.5px] ring-black/10 backdrop-blur-xl dark:ring-white/10"
              >
                <Icon className={`size-[18px] shrink-0 ${cfg.color}`} strokeWidth={2.25} />
                <span>{message}</span>
                {type === 'error' && (
                  <button type="button" aria-label="Fechar aviso" onClick={() => fechar(id)} className="-mr-2 flex size-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-500/15 hover:text-ink">
                    <X className="size-4" strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            )
          })}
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
