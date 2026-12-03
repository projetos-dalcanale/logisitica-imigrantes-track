import { DayPicker } from 'react-day-picker'
import { ptBR } from 'react-day-picker/locale'

// Calendário do app (um dia só), em português e nas cores do index.css.
export default function Calendario({ dia, onEscolher, ...props }) {
  return <DayPicker mode="single" locale={ptBR} selected={dia || undefined} defaultMonth={dia || undefined} onSelect={(d) => d && onEscolher(d)} {...props} />
}
