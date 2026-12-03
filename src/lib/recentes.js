// Processos ativos criados por último (o mais novo primeiro); sem data, no fim.
const criadoEm = (p) => new Date(p.createdAt).getTime() || 0

export const processosRecentes = (processes, n) =>
  processes
    .filter((p) => p.status === 'active')
    .sort((a, b) => criadoEm(b) - criadoEm(a))
    .slice(0, n)
