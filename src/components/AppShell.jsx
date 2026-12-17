import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Archive, ClipboardList, House, Mail, Plus, ReceiptText, Search } from 'lucide-react'
import { ExportIcon, ImportIcon } from './ui/icons'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/banco'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useTheme } from '../hooks/useTheme'
import { useMediaQuery, usePainelLateral } from '../hooks/useMediaQuery'
import { usePreferencia } from '../hooks/usePreferencia'
import { useProcesses } from '../hooks/useProcesses'
import { useFretes } from '../hooks/useFretes'
import { usePendencias } from '../hooks/usePendencias'
import { comRotulosAtuais, rotulosParaGravar } from '../lib/pendencias'
import { salvarRotulos } from '../lib/pendenciasDb'
import { useRota } from '../hooks/useRota'
import ProcessList from './ProcessList'
import FreteList from './FreteList'
import PendenciaList from './PendenciaList'
import Inicio from './Inicio'
import { lerRota } from '../lib/rotas'
import { dadosDoProcesso, saudacao } from '../lib/status'
import { tituloDaAba } from '../lib/titulo'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
import FaixaAvisos from './FaixaAvisos'
import NaoCarregou from './NaoCarregou'
import AccountMenu, { Avatar } from './AccountMenu'
import Button from './ui/Button'
import { IconButton } from './ui/Tooltip'

// Janelas carregadas só quando abertas (deixa a abertura do app mais rápida).
const ProcessModal = lazy(() => import('./ProcessModal'))
const ProcessPanel = lazy(() => import('./ProcessPanel'))
const FreteModal = lazy(() => import('./FreteModal'))
const PendenciaModal = lazy(() => import('./PendenciaModal'))
const NewProcessSheet = lazy(() => import('./NewProcessSheet'))
const RegistriesModal = lazy(() => import('./RegistriesModal'))
const CommandPalette = lazy(() => import('./CommandPalette'))
const StatusClientes = lazy(() => import('./StatusClientes'))

export const TABS = [
  { value: 'pendencias', label: 'Pendências', short: 'Pendências', icon: ClipboardList },
  { value: 'import', label: 'Importações', short: 'Importação', icon: ImportIcon },
  { value: 'export', label: 'Exportações', short: 'Exportação', icon: ExportIcon },
  { value: 'archive', label: 'Arquivados', short: 'Arquivados', icon: Archive },
  { value: 'status', label: 'Status para clientes', short: 'Status', icon: Mail },
  { value: 'fretes', label: 'Fretes para CTE', short: 'Fretes CTE', icon: ReceiptText },
  // Página inicial: primeiro item da barra lateral (atalho H).
  { value: 'inicio', label: 'Início', short: 'Início', icon: House },
]
// A ordem de TABS (menos o Início) é a da barra lateral: os números dos atalhos (1 a 6) seguem essa ordem.
const ATALHOS = Object.fromEntries(TABS.map((t, i) => [t.value, t.value === 'inicio' ? 'H' : i + 1]))
const SECTIONS = [
  { title: '', tabs: [TABS[6], TABS[0]] }, // Início e Pendências
  { title: 'Processos', tabs: TABS.slice(1, 4) },
  { title: 'Clientes', tabs: TABS.slice(4, 6) },
]
// No celular a barra inferior não comporta todas: "Status" abre pela ficha
// do processo (botão Status) ou pela busca, e as pendências ficam para o PC.
const TABS_CELULAR = TABS.filter((t) => !['status', 'pendencias', 'inicio'].includes(t.value))
const SUBTITULOS = {
  import: 'Processos de importação em andamento',
  export: 'Processos de exportação em andamento',
  archive: 'Processos concluídos e arquivados',
  pendencias: 'Tarefas do dia a dia da equipe',
  status: 'Atualização de um processo por e-mail, pronta para colar',
  fretes: 'Valores e peculiaridades de cada cliente',
}

// Abas de lista: nelas, em tela larga, o detalhe do processo abre num painel.
const ABAS_DE_LISTA = ['import', 'export', 'archive']
// Abas sem botão no topo: em Pendências o "Adicionar" já está na tela, e Status e Arquivados não criam nada.
const ABAS_SEM_BOTAO = ['pendencias', 'status', 'archive']

const isTyping = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

// Tela logada. Desktop: barra lateral (navegação) + área principal com
// título grande. Celular: barra superior compacta + barra de abas inferior.
export default function AppShell() {
  const { user, logout, nome, nomeExibido } = useAuth()
  const showToast = useToast()
  // Na saudação, só o primeiro nome, e só se a pessoa escolheu um (não o e-mail).
  const primeiroNome = nome.split(' ')[0]
  const { isDark, toggleTheme, accent, setAccent } = useTheme()
  // A tela inicial vem do endereço: recarregar volta para a mesma aba e o mesmo processo.
  const [rotaInicial] = useState(() => lerRota(window.location.pathname, window.location.search))
  const [activeTab, definirAba] = useState(rotaInicial.aba)
  // Processo que veio no endereço e ainda precisa ser conferido (pode ter sido excluído ou arquivado).
  const [pedido, setPedido] = useState(rotaInicial.processo)
  // Saudação e data do Início (atualizam a cada 5 min com o app aberto).
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 5 * 60_000)
    return () => clearInterval(id)
  }, [])
  const [paletteOpen, setPaletteOpen] = useState(false)
  // Arquivados só carregam quando a aba deles, a busca rápida ou um processo arquivado de uma pendência é aberto.
  const [arquivoDaPendencia, setArquivoDaPendencia] = useState(false)
  const [tentativa, setTentativa] = useState(0) // "Tentar de novo" quando as listas não carregam
  const { processes, loading, loadingArquivo, erro: erroProcessos, erroArquivo } = useProcesses(user.uid, activeTab === 'archive' || paletteOpen || arquivoDaPendencia, tentativa)
  const { fretes, loading: loadingFretes, erro: erroFretes } = useFretes(tentativa)
  const { pendencias, loading: loadingPendencias, erro: erroPendencias } = usePendencias(tentativa)
  // Lista que não carregou: avisa em vez de dizer que está vazia (a falta de
  // acesso a fretes e pendências tem o próprio aviso, dentro da tela).
  const falha = {
    fretes: erroFretes !== 'permission-denied' && !fretes.length && erroFretes && { oQue: 'a tabela de fretes', erro: erroFretes },
    pendencias: erroPendencias !== 'permission-denied' && !pendencias.length && erroPendencias && { oQue: 'as pendências', erro: erroPendencias },
    archive: erroArquivo && { oQue: 'seus processos arquivados', erro: erroArquivo },
  }
  const naoCarregou = activeTab in falha ? falha[activeTab] : erroProcessos && { oQue: 'seus processos', erro: erroProcessos }
  // Etiqueta do processo montada agora (com a referência atual), para a lista e o Início.
  const pendenciasVisiveis = useMemo(() => comRotulosAtuais(pendencias, processes), [pendencias, processes])
  // Quem é dono do processo grava a etiqueta atual nas pendências ligadas a ele,
  // para os colegas (que não carregam esse processo) também verem a referência.
  const rotulosGravados = useRef('')
  useEffect(() => {
    if (loading || loadingPendencias) return
    const mudancas = rotulosParaGravar(pendencias, processes)
    const assinatura = JSON.stringify(mudancas)
    if (!mudancas.length || assinatura === rotulosGravados.current) return
    rotulosGravados.current = assinatura
    salvarRotulos(mudancas).catch((error) => console.error('Erro ao atualizar etiquetas das pendências:', error))
  }, [pendencias, processes, loading, loadingPendencias])
  const [openId, setOpenId] = useState(null)
  // Trocar de aba com o painel aberto fecha o painel; senão o mesmo processo
  // reapareceria em janela na aba nova (Início, por exemplo).
  const painelAbertoRef = useRef(false)
  const setActiveTab = useCallback((aba) => {
    if (painelAbertoRef.current) setOpenId(null)
    setPedido(null)
    definirAba(aba)
  }, [])
  const [statusProc, setStatusProc] = useState(null) // processo vindo do botão "Status" da ficha
  const [statusPedido, setStatusPedido] = useState(0)
  const [freteOpen, setFreteOpen] = useState(null) // null | 'new' | id do frete
  const [pendenciaOpen, setPendenciaOpen] = useState(null) // null | id da pendência
  const [newOpen, setNewOpen] = useState(false)
  const [criados, setCriados] = useState(0) // processo novo: a lista recomeça sem busca nem filtro, para ele aparecer
  const [registriesOpen, setRegistriesOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const searchRef = useRef(null)
  const scrollRef = useRef(null)
  const isFretes = activeTab === 'fretes'
  const isPendencias = activeTab === 'pendencias'
  const tab = TABS.find((t) => t.value === activeTab)

  // Lista em tabela: só no PC (abaixo de lg sempre cartões); a escolha fica guardada.
  const [modoLista, setModoLista] = usePreferencia('logitrack-lista-modo', 'cartoes')
  const telaLarga = useMediaQuery('(min-width: 1024px)')
  const tabela = modoLista === 'tabela' && telaLarga && ABAS_DE_LISTA.includes(activeTab)
  const painelLateral = usePainelLateral()
  const painel = painelLateral && ABAS_DE_LISTA.includes(activeTab)
  // Do botão "Status" da ficha: abre a aba Status já com este processo.
  const enviarStatus = (id) => {
    setStatusProc(id)
    setStatusPedido((n) => n + 1)
    setOpenId(null)
    setActiveTab('status')
  }
  useEffect(() => {
    painelAbertoRef.current = painel && !!openId
  }, [painel, openId])
  const closeProcess = useCallback(() => setOpenId(null), [])
  // Sempre a versão mais recente do Firestore; some sozinho se for excluído.
  const openProc = processes.find((p) => p.id === openId)

  // Nome na aba do navegador: a tela ou o cliente do processo aberto.
  const tituloNavegador = tituloDaAba(tab.label, openProc && dadosDoProcesso(openProc).cliente)
  useEffect(() => {
    document.title = tituloNavegador
  }, [tituloNavegador])
  // Ao sair da conta, a tela de login volta ao nome completo.
  useEffect(() => () => void (document.title = tituloDaAba()), [])

  const activeTabRef = useRef(activeTab)
  const novo = useCallback(() => {
    const aba = activeTabRef.current
    if (aba === 'fretes') setFreteOpen('new')
    else if (aba === 'pendencias') document.getElementById('pend-rapida')?.focus() // a pendência nasce no campo rápido
    else setNewOpen(true)
  }, [])
  // Abre o processo vinculado a uma pendência. Fora da lista e com os arquivados
  // ainda não carregados, confere no banco se ele existe: se sim (arquivado),
  // carrega os arquivados e a ficha abre quando ele chegar. Se não existe (ou é
  // de outro usuário, e a regra recusa a leitura), avisa em vez de não fazer nada.
  const abrirProcesso = useCallback(
    async (id) => {
      if (processes.some((p) => p.id === id)) {
        setOpenId(id)
        return
      }
      if (loadingArquivo) {
        try {
          if ((await getDoc(doc(db, 'processes', id))).exists()) {
            setArquivoDaPendencia(true)
            setOpenId(id)
            return
          }
        } catch (err) {
          if (err.code !== 'permission-denied') console.error('Erro ao buscar o processo da pendência:', err)
        }
      }
      showToast('Este processo não está na sua lista (excluído ou de outro usuário).', 'aviso')
    },
    [processes, loadingArquivo, showToast]
  )
  // Abre o processo do endereço assim que a lista chega (uma vez por pedido,
  // sempre com a versão atual de abrirProcesso).
  const abrirProcessoRef = useRef(abrirProcesso)
  useLayoutEffect(() => {
    abrirProcessoRef.current = abrirProcesso
  })
  useEffect(() => {
    if (!pedido || loading || erroProcessos) return
    let vale = true
    abrirProcessoRef.current(pedido).finally(() => vale && setPedido(null))
    return () => {
      vale = false
    }
  }, [pedido, loading, erroProcessos])
  const irParaRota = useCallback((rota) => {
    definirAba(rota.aba)
    setOpenId(null)
    setPedido(rota.processo)
    setPaletteOpen(false)
  }, [])
  const formularioAberto =
    newOpen || registriesOpen || freteOpen === 'new' || fretes.some((f) => f.id === freteOpen) || pendencias.some((p) => p.id === pendenciaOpen)
  useRota({ aba: activeTab, processo: openId, pausado: !!pedido && !openId, travado: formularioAberto, onIr: irParaRota })

  useEffect(() => {
    activeTabRef.current = activeTab
    scrollRef.current?.scrollTo({ top: 0 })
  }, [activeTab])

  // O que está em aberto mostra contagem; as demais abas são de consulta.
  const counts = {
    pendencias: pendencias.filter((p) => !p.feito).length,
    import: processes.filter((p) => p.status === 'active' && p.type === 'import').length,
    export: processes.filter((p) => p.status === 'active' && p.type === 'export').length,
  }

  // ATALHOS DE TECLADO: Ctrl/⌘+K busca rápida, "/" filtra a lista,
  // N novo processo (ou novo frete / nova pendência, nas abas de Fretes e Pendências), 1 a 6 trocam de aba (na ordem da barra lateral).
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(document.activeElement)) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === 'Escape') {
        // Fecha o painel mesmo com o foco na lista (fora do painel). Esc de um menu
        // ou janela aberta já foi tratado por eles (defaultPrevented / role dialog).
        if (!e.defaultPrevented && painelAbertoRef.current) setOpenId(null)
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key.toLowerCase() === 'h') {
        setActiveTab('inicio')
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        novo()
      } else if (/^[1-6]$/.test(e.key)) {
        setActiveTab(TABS[Number(e.key) - 1].value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [novo, setActiveTab])

  const onScroll = (e) => {
    const s = e.currentTarget.scrollTop > 44
    if (s !== scrolled) setScrolled(s)
  }

  const accountMenu = (
    <AccountMenu
      side="bottom"
      align="end"
      isDark={isDark}
      onToggleTheme={toggleTheme}
      accent={accent}
      onAccentChange={setAccent}
      onOpenRegistries={() => setRegistriesOpen(true)}
      trigger={
        <button type="button" aria-label="Conta" className="rounded-full p-0.5 transition-opacity hover:opacity-80">
          <Avatar nome={nomeExibido} size="sm" />
        </button>
      }
    />
  )

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-navy-900">
      {/* Teclado: o primeiro Tab oferece pular direto para o conteúdo. */}
      <a
        href="#conteudo"
        className="sr-only z-[200] rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <FaixaAvisos />
      <div className="flex min-h-0 flex-1">
      <Sidebar
        sections={SECTIONS}
        atalhos={ATALHOS}
        active={activeTab}
        counts={counts}
        onChange={setActiveTab}
        onSearch={() => setPaletteOpen(true)}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        accent={accent}
        onAccentChange={setAccent}
        onOpenRegistries={() => setRegistriesOpen(true)}
      />

      <div className="flex min-w-0 flex-1">
      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* Barra de ferramentas: ganha material e título compacto ao rolar */}
        <header
          className={`absolute inset-x-0 top-0 z-30 flex h-12 items-center gap-2 px-3 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow] duration-200 sm:px-5 lg:right-2.5 lg:h-[72px] lg:px-[max(2.5rem,calc((100%-1610px)/2+2.5rem))] ${scrolled ? 'material-thin hairline-b' : ''}`}
        >
          <div className="flex flex-1 items-center gap-2">
            <IconButton icon={House} label="Início" shortcut="H" className="lg:hidden" onClick={() => setActiveTab('inicio')} />
          </div>
          <motion.h2
            initial={false}
            animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 6 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[15px] font-semibold text-ink lg:static lg:order-first lg:translate-x-0"
          >
            {tab.label}
          </motion.h2>
          <div className="flex flex-1 items-center justify-end gap-1.5">
            <IconButton icon={Search} label="Buscar" shortcut="Ctrl K" className="lg:hidden" onClick={() => setPaletteOpen(true)} />
            {!ABAS_SEM_BOTAO.includes(activeTab) && (
              <div className="hidden lg:block">
                <Button icon={Plus} onClick={novo}>
                  {isFretes ? 'Novo cliente' : 'Novo processo'}
                </Button>
              </div>
            )}
            <div className="lg:hidden">{accountMenu}</div>
          </div>
        </header>

        <div ref={scrollRef} id="conteudo" tabIndex={-1} onScroll={onScroll} className="custom-scrollbar flex-1 overflow-y-auto outline-none lg:[scrollbar-gutter:stable]">
          <div className="mx-auto w-full max-w-[1600px] px-4 pb-32 pt-[calc(env(safe-area-inset-top)+3.5rem)] sm:px-6 lg:px-10 lg:pb-12 lg:pt-5">
            <div className="mb-5 lg:pr-48">
              <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.025em] text-ink lg:text-[28px]">
                {activeTab === 'inicio' ? (primeiroNome ? `${saudacao(agora)}, ${primeiroNome}` : saudacao(agora)) : tab.label}
              </h1>
              <p className="mt-0.5 text-[15px] text-slate-400 first-letter:uppercase">
                {activeTab === 'inicio' ? new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(agora) : SUBTITULOS[activeTab]}
              </p>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                {naoCarregou ? (
                  <NaoCarregou {...naoCarregou} onTentar={() => setTentativa((n) => n + 1)} />
                ) : activeTab === 'inicio' ? (
                  <Inicio processes={processes} loading={loading} onOpen={setOpenId} onIr={setActiveTab} pendencias={pendenciasVisiveis} onEditarPendencia={setPendenciaOpen} onAbrirProcesso={abrirProcesso} />
                ) : activeTab === 'status' ? (
                  <Suspense fallback={null}>
                    <StatusClientes key={statusPedido} processes={processes} loading={loading} procInicial={statusProc} onTrocarProcesso={() => setStatusProc(null)} />
                  </Suspense>
                ) : isFretes ? (
                  <FreteList fretes={fretes} loading={loadingFretes} erro={erroFretes} onOpen={setFreteOpen} onNew={() => setFreteOpen('new')} searchRef={searchRef} />
                ) : isPendencias ? (
                  <PendenciaList pendencias={pendenciasVisiveis} loading={loadingPendencias} erro={erroPendencias} onEditar={setPendenciaOpen} onAbrirProcesso={abrirProcesso} searchRef={searchRef} />
                ) : (
                  <ProcessList key={criados} processes={processes} loading={activeTab === 'archive' ? loadingArquivo : loading} tab={activeTab} onOpen={setOpenId} searchRef={searchRef} onNew={novo} selecionadoId={painel ? openId : null} tabela={tabela} modo={modoLista} onModo={setModoLista} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Tela larga: o detalhe do processo abre num painel ao lado da lista. */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {painel && openProc && <ProcessPanel key="painel" proc={openProc} processes={processes} onClose={closeProcess} onEnviarStatus={enviarStatus} />}
        </AnimatePresence>
      </Suspense>
      </div>
      </div>

      <BottomNav tabs={TABS_CELULAR} counts={counts} active={activeTab} onChange={setActiveTab} onNew={novo} />

      <Suspense fallback={null}>
        <AnimatePresence>
          {openProc && !painel && (
            <ProcessModal key={openProc.id} proc={openProc} processes={processes} onClose={closeProcess} onEnviarStatus={enviarStatus} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {(freteOpen === 'new' || fretes.some((f) => f.id === freteOpen)) && (
            <FreteModal
              key="frete"
              frete={freteOpen === 'new' ? null : fretes.find((f) => f.id === freteOpen)}
              fretes={fretes}
              onClose={() => setFreteOpen(null)}
              onSaved={setFreteOpen}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {pendencias.some((p) => p.id === pendenciaOpen) && (
            <PendenciaModal key="pendencia" pendencia={pendencias.find((p) => p.id === pendenciaOpen)} processes={processes} onClose={() => setPendenciaOpen(null)} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {newOpen && (
            <NewProcessSheet
              key="new"
              uid={user.uid}
              processes={processes}
              tipoInicial={activeTab === 'export' ? 'export' : 'import'}
              onClose={() => setNewOpen(false)}
              onCreated={(type, id) => {
                setNewOpen(false)
                setCriados((n) => n + 1)
                setActiveTab(type) // mostra a aba onde o processo novo aparece
                // Com a ficha ao lado da lista, ela já abre no processo novo. Em
                // janela (tela menor) taparia a lista: fica o botão no aviso.
                // Abre só depois da troca de aba, para o Voltar do navegador fechar
                // primeiro a ficha e depois voltar de aba.
                if (painelLateral) setTimeout(() => setOpenId(id))
                showToast('Processo criado.', 'success', painelLateral ? {} : { acao: { rotulo: 'Abrir', onClick: () => setOpenId(id) } })
              }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>{registriesOpen && <RegistriesModal key="reg" onClose={() => setRegistriesOpen(false)} />}</AnimatePresence>
        <AnimatePresence>
          {paletteOpen && (
            <CommandPalette
              key="palette"
              processes={processes}
              fretes={fretes}
              onClose={() => setPaletteOpen(false)}
              onOpenProcess={(id) => {
                setPaletteOpen(false)
                setOpenId(id)
              }}
              onOpenFrete={(id) => {
                setPaletteOpen(false)
                setFreteOpen(id)
              }}
              actions={{
                novo: () => {
                  setPaletteOpen(false)
                  setTimeout(novo, 60)
                },
                tema: toggleTheme,
                cadastros: () => {
                  setPaletteOpen(false)
                  setRegistriesOpen(true)
                },
                aba: (t) => {
                  setPaletteOpen(false)
                  setActiveTab(t)
                },
                // Troca para a aba e leva o cursor ao campo rápido (depois da transição de aba).
                novaPendencia: () => {
                  setPaletteOpen(false)
                  setActiveTab('pendencias')
                  setTimeout(() => document.getElementById('pend-rapida')?.focus(), 350)
                },
                sair: logout,
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  )
}
