import { useEffect, useState } from 'react'
import { collection } from 'firebase/firestore'
import { db } from '../lib/banco'
import { ouvirLista } from '../lib/ouvirLista'

// Tabela de fretes de todos os clientes, em tempo real e em ordem alfabética.
export function useFretes(tentativa = 0) {
  const [fretes, setFretes] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(null)

  useEffect(
    () =>
      ouvirLista(
        collection(db, 'fretes'),
        (lista) => {
          lista.sort((a, b) => (a.cliente || '').localeCompare(b.cliente || '', 'pt-BR'))
          setFretes(lista)
          setErro(null)
          setLoading(false)
        },
        (err) => {
          // Mais comum: regras do Firestore ainda sem a coleção "fretes".
          console.error('Erro ao carregar fretes:', err)
          setErro(err.code || 'erro')
          setLoading(false)
        }
      ),
    [tentativa]
  )

  return { fretes, loading, erro }
}
