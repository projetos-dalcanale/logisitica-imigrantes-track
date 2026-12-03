// NOME NA ABA DO NAVEGADOR: a tela atual (ou o cliente do processo aberto) e o app.
// Sem tela (login), o mesmo título do index.html.
export const tituloDaAba = (tela, cliente) => {
  const nome = cliente || tela
  return nome ? `${nome} · LogiTrack` : 'LogiTrack Pro - Gestão Logística'
}
