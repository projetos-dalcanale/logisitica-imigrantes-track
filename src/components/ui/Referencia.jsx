import { referenciaDoCard } from '../../lib/processos'

// Etiqueta cinza com a referência da exportação (ex.: "FAT 26151"), igual em
// todo lugar onde um processo aparece ao lado do nome do cliente. Nada quando
// não há referência.
export default function Referencia({ proc, className = 'max-w-[45%]' }) {
  const referencia = referenciaDoCard(proc)
  if (!referencia) return null
  return (
    <span title={referencia} className={`shrink-0 truncate rounded-full bg-slate-500/15 px-2 py-px text-[12px] font-medium text-slate-400 ${className}`}>
      {referencia}
    </span>
  )
}
