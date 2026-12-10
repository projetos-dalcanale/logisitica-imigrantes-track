import { useState } from 'react'
import { useToast } from '../contexts/ToastContext'
import { atualizarProcesso } from '../lib/processActions'
import { mensagemDeErro } from '../lib/mensagens'
import { LIMITE_NOTA, acompanharNota, contadorDaNota, deveSalvarNota } from '../lib/nota'
import Modal, { SheetHeader } from './ui/Modal'
import Button from './ui/Button'

// Observações do processo numa janela grande, para ler e editar com folga.
// Salva ao sair do campo e ao fechar (Esc, clique fora, OK, arrastar no
// celular) sem esperar a resposta do servidor: sem internet, o Firebase guarda
// a mudança no aparelho e envia quando a conexão voltar.
// Quem usa renderiza dentro de <AnimatePresence> e remove ao fechar.
export default function NotaModal({ proc, onClose }) {
  const showToast = useToast()
  const atual = proc.observacoes || ''
  const [nota, setNota] = useState({ texto: atual, base: atual })
  // Sem edição local, acompanha o que chega do servidor (outra pessoa, a ficha).
  const acompanhada = acompanharNota(nota, atual)
  if (acompanhada !== nota) setNota(acompanhada)
  const { texto } = acompanhada
  const isImport = proc.type === 'import'
  const titulo = isImport ? proc.importador || 'Processo de importação' : proc.exportador || 'Processo de exportação'
  const arquivado = proc.status === 'archived'
  const contador = contadorDaNota(texto)

  const salvar = () => {
    if (!deveSalvarNota(nota, arquivado)) return
    setNota({ texto, base: texto })
    atualizarProcesso(proc.id, { observacoes: texto }).catch((error) => {
      console.error('Erro ao salvar a nota:', error)
      showToast(mensagemDeErro('salvar a nota', error), 'error')
    })
  }

  const fechar = () => {
    salvar()
    onClose()
  }

  return (
    <Modal onClose={fechar} title={`Observações de ${titulo}`} size="xl" sheet grouped>
      <SheetHeader
        title={titulo}
        subtitle={arquivado ? 'Observações · arquivado, só leitura' : 'Observações'}
        right={<Button variant="plain" className="px-1 font-semibold" onClick={fechar}>OK</Button>}
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-1 sm:px-6 sm:pb-6">
        <textarea
          data-autofocus
          aria-label="Observações"
          value={texto}
          onChange={(e) => setNota((n) => ({ ...n, texto: e.target.value }))}
          onBlur={salvar}
          readOnly={arquivado}
          maxLength={LIMITE_NOTA}
          spellCheck
          autoComplete="off"
          placeholder="Recados rápidos para a equipe (ex: aguardando liberação da Receita)…"
          className="custom-scrollbar min-h-0 w-full flex-1 resize-none rounded-card bg-navy-800 px-4 py-3 text-[15px] leading-relaxed text-ink outline-none placeholder:text-slate-500 sm:h-[60vh] sm:flex-none"
        />
        {contador && <p className="mt-1.5 text-right text-xs tabular-nums text-slate-500" aria-live="polite">{contador}</p>}
      </div>
    </Modal>
  )
}
