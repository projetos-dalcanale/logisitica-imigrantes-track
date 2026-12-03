import FaixaNumeros from './ui/FaixaNumeros'

// Resumo no topo da lista. Clicar num número mostra só aqueles processos;
// clicar de novo (ou no primeiro, que é a lista toda) volta a mostrar todos.
export default function ResumoBar({ itens, filtro, onFiltro }) {
  return (
    <FaixaNumeros
      className="mb-4"
      itens={itens.map(({ id, label, tone, ids }) => {
        const todos = id === 'todos'
        const ativo = !todos && id === filtro
        return {
          id,
          label,
          tone,
          value: ids.size,
          ativo,
          pressed: todos ? !filtro : ativo,
          disabled: !todos && !ativo && ids.size === 0,
          title: todos || ativo ? 'Mostrar todos' : `Mostrar só: ${label}`,
          onClick: () => onFiltro(todos || ativo ? null : id),
        }
      })}
    />
  )
}
