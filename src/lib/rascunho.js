// Há algo digitado no formulário de novo processo? (para perguntar antes de
// fechar). Espaços e a chave interna dos contêineres não contam.
export const novoProcessoMudou = (inicial, form, unidades) =>
  Object.keys(form).some((k) => String(form[k] ?? '').trim() !== String(inicial[k] ?? '')) ||
  unidades.length > 1 ||
  unidades.some(({ key: _key, ...campos }) => Object.values(campos).some((v) => String(v ?? '').trim()))
