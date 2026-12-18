import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleMinus, CirclePlus, Truck, User } from 'lucide-react'
import { ExportIcon, ImportIcon } from './ui/icons'
import { useToast } from '../contexts/ToastContext'
import { useDialog } from '../contexts/DialogContext'
import { criarProcesso, novoContainer, numeroContainerDuplicado } from '../lib/processActions'
import { DESTINOS, DOC_TIPOS, MODALIDADES, VEICULOS, mascaraNumeroContainer, validarNumeroContainer } from '../lib/processos'
import RegistrySelect from './RegistrySelect'
import Modal, { SheetHeader } from './ui/Modal'
import Button from './ui/Button'
import Segmented from './ui/Segmented'
import { Group, Row } from './ui/List'
import { LIMITE_NOTA } from '../lib/nota'
import { novoProcessoMudou } from '../lib/rascunho'
import { useFecharComAviso } from '../hooks/useFecharComAviso'

const EMPTY = {
  armador: '', motorista: '', veiculo: '', placaCavalo: '', placaCarreta: '', observacoes: '',
  importador: '', documentoTipo: '', documentoNumero: '', termCarga: '', termVazio: '', finalizacaoVazio: 'devolucao',
  modalidade: 'conteiner', carga: '',
  exportador: '', referencia: '', booking: '', navio: '',
}

let unidadeSeq = 0
const novaUnidade = () => ({ key: ++unidadeSeq, numero: '', tipo: '', motorista: '', veiculo: '', placaCavalo: '', placaCarreta: '' })

// NOVO PROCESSO: folha no estilo iOS (Cancelar · título · Criar) com o
// formulário em listas agrupadas. Contêineres são opcionais.
// `tipoInicial`: aberto a partir de Exportações, já vem em Exportação.
export default function NewProcessSheet({ uid, processes, tipoInicial = 'import', onClose, onCreated }) {
  const showToast = useToast()
  const { confirm } = useDialog()
  const [type, setType] = useState(tipoInicial)
  const [form, setForm] = useState(EMPTY)
  const [unidades, setUnidades] = useState(() => [novaUnidade()])
  const [saving, setSaving] = useState(false)
  const [armadorFaltando, setArmadorFaltando] = useState(false)
  const fechar = useFecharComAviso(!saving && novoProcessoMudou(EMPTY, form, unidades), onClose)
  const isImport = type === 'import'
  // Carga solta só existe na importação: uma carga descrita em texto, sem contêiner.
  const solta = isImport && form.modalidade === 'solta'
  const multi = !solta && unidades.length > 1 // com 2+ contêineres, motorista e placas vão em cada um
  // Truck: uma placa só (em placaCavalo). Carga solta vai sempre de truck.
  const truck = solta || form.veiculo === 'truck'

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))
  const text = (field, placeholder, extra = {}) => (
    <input
      id={`np-${field}`}
      value={form[field]}
      onChange={(e) => set(field)(e.target.value)}
      maxLength={150}
      placeholder={placeholder}
      className="field-plain text-right"
      {...extra}
    />
  )
  const setUnidade = (key, field, value) => setUnidades((us) => us.map((u) => (u.key === key ? { ...u, [field]: value } : u)))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.armador) {
      setArmadorFaltando(true)
      showToast('Selecione o armador.', 'aviso')
      return
    }
    const data = {
      userId: uid,
      type,
      status: 'active',
      createdAt: new Date().toISOString(),
      armador: form.armador,
      motorista: form.motorista,
      ...(!solta && !multi && form.veiculo && { veiculo: form.veiculo }),
      placaCavalo: form.placaCavalo.trim(),
      placaCarreta: truck ? '' : form.placaCarreta.trim(),
      observacoes: form.observacoes,
      ...(isImport
        ? {
            importador: form.importador,
            documentoTipo: form.documentoTipo,
            documentoNumero: form.documentoNumero,
            termCarga: form.termCarga,
            // Carga solta segue a baixa: não há contêiner para devolver.
            termVazio: form.finalizacaoVazio === 'baixa' || solta ? '' : form.termVazio,
            finalizacaoVazio: solta ? 'baixa' : form.finalizacaoVazio || 'devolucao',
            modalidade: solta ? 'solta' : 'conteiner',
            ...(solta && { carga: form.carga.trim() }),
          }
        : { exportador: form.exportador, referencia: form.referencia, booking: form.booking, navio: form.navio }),
      // Salva mesmo vazio: o número/tipo podem ser preenchidos depois no processo.
      // Na carga solta fica uma unidade só, sem número, para guardar as etapas.
      containers: solta
        ? [novoContainer(type, `c_${Date.now()}_0`, '', '')]
        : unidades.map((u, i) => ({
            ...novoContainer(type, `c_${Date.now()}_${i}`, u.numero.trim(), u.tipo.trim()),
            ...(multi && {
              motorista: u.motorista.trim(),
              ...(u.veiculo && { veiculo: u.veiculo }),
              placaCavalo: u.placaCavalo.trim(),
              placaCarreta: u.veiculo === 'truck' ? '' : u.placaCarreta.trim(),
            }),
          })),
    }

    // VERIFICAÇÃO DE DUPLICIDADE: avisa (sem bloquear) quando contêiner,
    // documento ou booking já existem em outro processo ativo.
    const ativos = processes.filter((p) => p.status !== 'archived')
    const motivos = []
    const ctDup = data.containers.map((c) => c.numero).filter(Boolean).find((n) => numeroContainerDuplicado(processes, n))
    if (ctDup) motivos.push(`o contêiner "${ctDup}"`)
    if (isImport && data.documentoNumero && ativos.some((p) => p.type === 'import' && p.documentoNumero === data.documentoNumero)) {
      motivos.push(`o documento "${data.documentoNumero}"`)
    } else if (!isImport && data.booking && ativos.some((p) => p.type === 'export' && p.booking === data.booking)) {
      motivos.push(`o booking "${data.booking}"`)
    }
    if (motivos.length) {
      const ok = await confirm({
        title: 'Possível duplicidade',
        message: `Já existe um processo ativo usando ${motivos.join(' e ')}. Deseja criar mesmo assim?`,
        confirmLabel: 'Criar mesmo assim',
      })
      if (!ok) return
    }

    setSaving(true)
    try {
      const { id } = await criarProcesso(data)
      onCreated(type, id)
    } catch (error) {
      console.error('Erro ao salvar:', error)
      showToast('Não foi possível criar o processo. Verifique a conexão e tente de novo.', 'error')
      setSaving(false)
    }
  }

  return (
    <Modal onClose={fechar} title="Novo processo" size="md" sheet grouped>
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetHeader
          title="Novo processo"
          left={<Button variant="plain" className="px-1" onClick={fechar}>Cancelar</Button>}
          right={<Button type="submit" variant="plain" className="px-1 font-semibold" loading={saving}>Criar</Button>}
        />
        <div className="custom-scrollbar flex-1 space-y-6 overflow-y-auto px-4 pb-10 pt-2 sm:px-5">
          <Segmented
            options={[
              { value: 'import', label: 'Importação', icon: ImportIcon },
              { value: 'export', label: 'Exportação', icon: ExportIcon },
            ]}
            value={type}
            onChange={(t) => (setType(t), setUnidades([novaUnidade()]))}
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={type}
              initial={{ opacity: 0, x: isImport ? -10 : 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isImport ? 10 : -10 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              <Group title="Processo">
                {isImport ? (
                  <>
                    <Row label="Importador" htmlFor="np-importador">{text('importador', 'Nome', { 'data-autofocus': true })}</Row>
                    <Row label="Documento">
                      <Segmented size="sm" className="w-48" options={DOC_TIPOS} value={form.documentoTipo} onChange={set('documentoTipo')} />
                    </Row>
                    <Row label="Número" htmlFor="np-documentoNumero">{text('documentoNumero', form.documentoTipo ? `Nº da ${form.documentoTipo}` : 'Nº do documento')}</Row>
                  </>
                ) : (
                  <>
                    <Row label="Exportador" htmlFor="np-exportador">{text('exportador', 'Nome', { 'data-autofocus': true })}</Row>
                    <Row label="Booking" htmlFor="np-booking">{text('booking', 'Número')}</Row>
                    <Row label="Referência" htmlFor="np-referencia">{text('referencia', 'Opcional')}</Row>
                    <Row label="Navio" htmlFor="np-navio">{text('navio', 'Nome do navio')}</Row>
                  </>
                )}
                <Row label={<span className={armadorFaltando && !form.armador ? 'text-red-500' : ''}>Armador</span>}>
                  <RegistrySelect variant="plain" cat="armador" value={form.armador} onChange={set('armador')} placeholder="Obrigatório" />
                </Row>
              </Group>

              <Group title="Transporte">
                {!multi && (
                  <>
                    <Row label="Motorista" htmlFor="np-motorista">{text('motorista', 'Nome')}</Row>
                    {!solta && (
                      <Row label="Veículo">
                        <Segmented size="sm" className="w-48" options={VEICULOS} value={form.veiculo} onChange={set('veiculo')} />
                      </Row>
                    )}
                    {truck ? (
                      <Row label="Placa truck" htmlFor="np-placaCavalo">{text('placaCavalo', 'ABC1D23', { maxLength: 20 })}</Row>
                    ) : (
                      <>
                        <Row label="Placa cavalo" htmlFor="np-placaCavalo">{text('placaCavalo', 'ABC1D23', { maxLength: 20 })}</Row>
                        <Row label="Placa carreta" htmlFor="np-placaCarreta">{text('placaCarreta', 'XYZ9K88', { maxLength: 20 })}</Row>
                      </>
                    )}
                  </>
                )}
                {isImport && (
                  <>
                    <Row label="Carga">
                      <Segmented size="sm" className="w-56" options={MODALIDADES} value={form.modalidade} onChange={set('modalidade')} />
                    </Row>
                    <Row label="Carregamento"><RegistrySelect variant="plain" cat="cheio" value={form.termCarga} onChange={set('termCarga')} placeholder="Terminal" /></Row>
                    {!solta && (
                      <Row label="Destino">
                        <Segmented size="sm" className="w-56" options={DESTINOS} value={form.finalizacaoVazio} onChange={set('finalizacaoVazio')} />
                      </Row>
                    )}
                    {/* Na baixa (e na carga solta) não há contêiner voltando, então não há terminal de vazio. */}
                    <AnimatePresence initial={false}>
                      {form.finalizacaoVazio !== 'baixa' && !solta && (
                        <motion.div key="vazio" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <Row label="Vazio"><RegistrySelect variant="plain" cat="vazio" value={form.termVazio} onChange={set('termVazio')} placeholder="Terminal" /></Row>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </Group>
            </motion.div>
          </AnimatePresence>

          {solta ? (
            <Group title="Carga solta" footer="O que vai ser transportado. Dá para editar depois, abrindo o processo.">
              <Row label="Descrição" htmlFor="np-carga">{text('carga', 'Ex.: 104 caixas')}</Row>
            </Group>
          ) : (
          <Group title="Contêineres" footer="Opcional. Dá para adicionar ou editar depois, abrindo o processo.">
            <AnimatePresence initial={false}>
              {unidades.map((u, i) => {
                const invalido = validarNumeroContainer(u.numero) === false
                return (
                  <motion.div key={u.key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="flex min-h-11 items-center gap-3 px-4 py-1.5">
                      <button
                        type="button"
                        aria-label={`Remover contêiner ${i + 1}`}
                        onClick={() => setUnidades((us) => us.filter((x) => x.key !== u.key))}
                        className="shrink-0 text-red-500 transition-transform active:scale-90"
                      >
                        <CircleMinus className="size-5 fill-red-500 text-white dark:text-navy-800" strokeWidth={2} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          placeholder="ABCD 123.456-7"
                          maxLength={15}
                          value={u.numero}
                          onChange={(e) => setUnidade(u.key, 'numero', mascaraNumeroContainer(e.target.value))}
                          className="field-plain font-mono text-[14px]"
                        />
                        {invalido && <p className="text-[12px] text-red-500">Dígito verificador não confere</p>}
                      </div>
                      <div className="w-32 shrink-0">
                        <RegistrySelect variant="plain" cat="tipo" value={u.tipo} onChange={(v) => setUnidade(u.key, 'tipo', v)} placeholder="Tipo" />
                      </div>
                    </div>
                    {multi && (
                      // Com mais de um contêiner, cada um tem o seu motorista.
                      <div className="flex items-center gap-3 pb-2.5 pl-12 pr-4 text-[14px]">
                        <User className="size-4 shrink-0 text-slate-500" strokeWidth={2} />
                        <input
                          value={u.motorista}
                          onChange={(e) => setUnidade(u.key, 'motorista', e.target.value)}
                          maxLength={150}
                          placeholder="Motorista"
                          aria-label={`Motorista do contêiner ${i + 1}`}
                          className="field-plain min-w-0 flex-1 text-[14px]"
                        />
                        {/* Truck: uma placa só (ex.: contêiner de 20'). */}
                        <button
                          type="button"
                          aria-pressed={u.veiculo === 'truck'}
                          aria-label={`Contêiner ${i + 1} vai de truck (uma placa só)`}
                          title="Truck: uma placa só"
                          onClick={() => setUnidade(u.key, 'veiculo', u.veiculo === 'truck' ? '' : 'truck')}
                          className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[13px] font-medium transition-colors ${u.veiculo === 'truck' ? 'bg-slate-500/20 text-ink' : 'text-slate-500 hover:bg-slate-500/10 hover:text-ink'}`}
                        >
                          <Truck className="size-4" strokeWidth={2} />
                          Truck
                        </button>
                        <input
                          value={u.placaCavalo}
                          onChange={(e) => setUnidade(u.key, 'placaCavalo', e.target.value)}
                          maxLength={20}
                          placeholder={u.veiculo === 'truck' ? 'Placa' : 'Cavalo'}
                          aria-label={u.veiculo === 'truck' ? `Placa do truck do contêiner ${i + 1}` : `Placa cavalo do contêiner ${i + 1}`}
                          className="field-plain w-24 shrink-0 text-[14px]"
                        />
                        {/* Sem a carreta, um espaço do mesmo tamanho mantém as colunas alinhadas. */}
                        {u.veiculo === 'truck' ? (
                          <span className="w-24 shrink-0" aria-hidden="true" />
                        ) : (
                          <input
                            value={u.placaCarreta}
                            onChange={(e) => setUnidade(u.key, 'placaCarreta', e.target.value)}
                            maxLength={20}
                            placeholder="Carreta"
                            aria-label={`Placa carreta do contêiner ${i + 1}`}
                            className="field-plain w-24 shrink-0 text-[14px]"
                          />
                        )}
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </AnimatePresence>
            <button
              type="button"
              onClick={() => setUnidades((us) => [...us, novaUnidade()])}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-ink transition-colors hover:bg-navy-700/40"
            >
              <CirclePlus className="size-5 fill-emerald-500 text-white dark:text-navy-800" strokeWidth={2} />
              Adicionar contêiner
            </button>
          </Group>
          )}

          <Group title="Observações">
            <div className="px-4 py-3">
              <textarea
                rows={3}
                maxLength={LIMITE_NOTA}
                value={form.observacoes}
                onChange={(e) => set('observacoes')(e.target.value)}
                placeholder="Recados rápidos para a equipe (opcional)"
                className="field-plain resize-none"
              />
            </div>
          </Group>
        </div>
      </form>
    </Modal>
  )
}
