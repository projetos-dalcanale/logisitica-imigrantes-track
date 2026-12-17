import { useEffect, useRef, useState } from 'react'
import { RotateCw, WifiOff } from 'lucide-react'
import { reconectar } from '../lib/banco'
import Button from './ui/Button'

// No lugar da lista quando ela não pôde ser carregada: uma lista vazia diria
// que não há nada, o que não é verdade. `oQue`: "seus processos".
export default function NaoCarregou({ oQue, erro, onTentar }) {
  const [tentando, setTentando] = useState(false)
  const espera = useRef(null)
  useEffect(() => () => clearTimeout(espera.current), [])
  const semAcesso = erro === 'permission-denied'
  const tentar = async () => {
    setTentando(true)
    try {
      await reconectar()
    } catch (err) {
      console.error('Erro ao reconectar:', err)
    }
    onTentar()
    // Se carregar, este aviso sai da tela; se não, o botão volta a valer.
    espera.current = setTimeout(() => setTentando(false), 8000)
  }
  return (
    <div role="alert" className="card flex flex-col items-center px-6 py-14 text-center">
      <WifiOff className="size-9 text-yellow-500" strokeWidth={1.8} aria-hidden="true" />
      <h3 className="mt-4 text-[15px] font-semibold text-ink">Não foi possível carregar {oQue}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        {semAcesso
          ? 'Sua conta não tem permissão para ver esta lista. Saia e entre de novo; se continuar, fale com o administrador do LogiTrack.'
          : 'Nada foi apagado. Confira a internet: assim que a conexão voltar, a lista aparece sozinha.'}
      </p>
      <Button className="mt-5" size="sm" variant="secondary" icon={RotateCw} loading={tentando} onClick={tentar}>Tentar de novo</Button>
    </div>
  )
}
