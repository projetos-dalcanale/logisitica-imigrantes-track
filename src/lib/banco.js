import { connectFirestoreEmulator, disableNetwork, enableNetwork, getFirestore } from 'firebase/firestore'
import { app, EMULADOR } from './firebase'

// Banco de dados (Firestore). Importado só pela área logada e pelo registro
// de erros (sob demanda), nunca pela tela de login.
export const db = getFirestore(app)

if (EMULADOR) connectFirestoreEmulator(db, '127.0.0.1', 8080)

// Tenta falar com o servidor agora, sem esperar a próxima tentativa automática
// (que pode demorar até um minuto). Não perde o que ainda está por salvar.
export const reconectar = async () => {
  await disableNetwork(db)
  await enableNetwork(db)
}
