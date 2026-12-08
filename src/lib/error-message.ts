const FALLBACK_MESSAGE = 'Não foi possível concluir. Tente novamente.'

// Converte o campo message do erro da api em uma lista de textos para a tela.
export function errorMessages(body: unknown): string[] {
  if (typeof body !== 'object' || body === null) return [FALLBACK_MESSAGE]
  const message = (body as Record<string, unknown>).message

  if (typeof message === 'string' && message.length > 0) return [message]
  if (Array.isArray(message)) {
    const items = message.filter((item): item is string => typeof item === 'string' && item.length > 0)
    if (items.length > 0) return items
  }
  return [FALLBACK_MESSAGE]
}
