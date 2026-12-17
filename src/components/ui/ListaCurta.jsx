import { useState } from 'react'

// Os primeiros itens de uma lista e, se houver mais, um botão que mostra o
// resto ali mesmo. `children`: (item, i) => linha.
export default function ListaCurta({ itens, max, children }) {
  const [aberta, setAberta] = useState(false)
  const restantes = itens.length - max
  return (
    <>
      {(aberta ? itens : itens.slice(0, max)).map(children)}
      {restantes > 0 && (
        <button
          type="button"
          aria-expanded={aberta}
          onClick={() => setAberta((a) => !a)}
          className="w-full px-4 py-2 text-left text-[13px] font-medium text-slate-400 transition-colors hover:bg-navy-700/40 hover:text-ink"
        >
          {aberta ? 'Mostrar menos' : `Mostrar mais ${restantes}`}
        </button>
      )}
    </>
  )
}
