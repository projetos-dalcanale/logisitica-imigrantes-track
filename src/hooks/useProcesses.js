import { useEffect, useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/banco'
import { ouvirLista } from '../lib/ouvirLista'

// Escuta os processos do usuário com um status, em tempo real.
function useStatus(uid, status, ativo, tentativa) {
  const [lista, setLista] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    if (!uid || !ativo) return
    const q = query(collection(db, 'processes'), where('userId', '==', uid), where('status', '==', status))
    return ouvirLista(
      q,
      (processos) => {
        setLista(processos)
        setErro(null)
        setLoading(false)
      },
      (err) => {
        console.error(`Erro ao carregar processos (${status}):`, err)
        setErro(err.code || 'erro')
        setLoading(false)
      }
    )
  }, [uid, status, ativo, tentativa])

  // Com a lista já na tela, uma falha depois não a esconde.
  return { lista, loading, erro: lista.length ? null : erro }
}

// Processos do usuário logado, sincronizados em tempo real com o Firestore.
// (As regras do Firestore só deixam cada um ler os próprios processos.)
// Os ativos carregam na abertura; os arquivados só quando `comArquivo` fica
// true pela primeira vez (aba Arquivados ou busca rápida) e então continuam
// carregados, para a abertura não crescer conforme o arquivo aumenta.
// `tentativa`: muda quando a pessoa pede para tentar carregar de novo.
export function useProcesses(uid, comArquivo = false, tentativa = 0) {
  const [arquivoPedido, setArquivoPedido] = useState(comArquivo)
  if (comArquivo && !arquivoPedido) setArquivoPedido(true)

  const ativos = useStatus(uid, 'active', true, tentativa)
  const arquivados = useStatus(uid, 'archived', arquivoPedido, tentativa)

  return {
    processes: arquivoPedido ? [...ativos.lista, ...arquivados.lista] : ativos.lista,
    loading: ativos.loading,
    loadingArquivo: !arquivoPedido || arquivados.loading,
    erro: ativos.erro,
    erroArquivo: arquivados.erro,
  }
}
