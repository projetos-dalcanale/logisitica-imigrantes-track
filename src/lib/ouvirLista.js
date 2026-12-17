import { onSnapshot } from 'firebase/firestore'

// Escuta uma lista do Firestore separando "está vazia" de "não carregou". Sem
// resposta do servidor, o Firestore entrega uma lista vazia como se fosse a
// verdadeira; aqui isso vira falha, e a lista entra sozinha quando ele responder.
export const ouvirLista = (consulta, aoReceber, aoFalhar) => {
  let carregou = false
  let falhou = false
  return onSnapshot(
    consulta,
    { includeMetadataChanges: true }, // avisa também quando o servidor confirma o vazio
    (snap) => {
      if (!carregou && snap.metadata.fromCache && (snap.empty || falhou)) {
        if (!falhou) aoFalhar({ code: 'unavailable' })
        falhou = true
        return
      }
      if (carregou && !snap.docChanges().length) return
      carregou = true
      aoReceber(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    aoFalhar
  )
}
