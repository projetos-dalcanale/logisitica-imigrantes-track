// MENSAGENS DE ERRO para quem usa o app: o que não deu certo e o que fazer.
// `acao` completa a frase: "excluir o processo", "salvar o frete".
// O detalhe técnico vai para o console e para o registro de erros.
export const mensagemDeErro = (acao, err) => {
  if (err?.code === 'permission-denied') return `Sua conta não tem permissão para ${acao}. Fale com o administrador do LogiTrack.`
  if (err?.code === 'unavailable') return `Sem conexão: não foi possível ${acao}. Confira a internet e tente de novo.`
  return `Não foi possível ${acao}. Tente de novo.`
}
