import type { EngineInterface, Register, SessionPromptCache, SessionRateLimit, Timer } from 'claude-code'

// Uma linha sob o prompt: limites de uso (5h / 7d) e tempo restante do cache de prompt.
// Só dados nativos do engine (`session.measure` e `$.session.usage()`): sem rede, sem token.

const SEP = ' │ '
const WINDOWS: Record<string, string> = { five_hour: '5h', seven_day: '7d' }

let limits: readonly SessionRateLimit[] = []
let cache: SessionPromptCache | undefined
let lastText: string | undefined
let tick: Timer | undefined

function bar(remaining: number): string {
  // Da faixa de 10% para cima a barra nunca aparece vazia.
  const filled = remaining >= 10 ? Math.max(1, Math.round(remaining / 20)) : 0
  return '▰'.repeat(filled) + '▱'.repeat(5 - filled)
}

function fmtMinutes(m: number): string {
  if (m >= 1440) {
    const h = Math.floor((m % 1440) / 60)
    return h > 0 ? `${Math.floor(m / 1440)}d${h}h` : `${Math.floor(m / 1440)}d`
  }
  if (m >= 60) {
    const mm = m % 60
    return mm > 0 ? `${Math.floor(m / 60)}h${mm}m` : `${Math.floor(m / 60)}h`
  }
  return `${m}m`
}

function fmtCache(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s}s`
}

function limitPart(label: string, l: SessionRateLimit, nowMs: number): string {
  const left = Math.max(0, Math.min(100, Math.round(100 - l.percentUsed)))
  const resetMs = l.resetsAt === undefined ? Number.NaN : Date.parse(l.resetsAt)
  const reset = Number.isNaN(resetMs) ? '' : ` (${fmtMinutes(Math.max(0, Math.round((resetMs - nowMs) / 60_000)))})`
  return `${label} ${bar(left)} ${left}%${reset}`
}

async function draw($: EngineInterface): Promise<void> {
  const nowMs = await $.clock.now()
  const parts: string[] = []

  for (const l of limits) {
    const label = WINDOWS[l.kind]
    if (label !== undefined) parts.push(limitPart(label, l, nowMs))
  }

  if (cache !== undefined) {
    const left = cache.expiresAt === undefined ? 0 : cache.expiresAt - nowMs
    parts.push(left > 0 ? `🔥 cache ${fmtCache(left)} (${cache.ttl})` : '❄ cache frio')
  }

  const text = parts.length > 0 ? parts.join(SEP) : undefined
  if (text !== lastText) {
    lastText = text
    $.ui.status(text)
  }
}

export const register: Register = on => {
  // Guarda o que o engine mediu; o desenho acontece no tick abaixo.
  on('session.measure', async ($, e, next) => {
    limits = e.rateLimits
    cache = e.promptCache
    await draw($)
    return next(e)
  })

  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    limits = usage.rateLimits
    cache = usage.promptCache
    await draw($)

    // Um tick por segundo para a contagem regressiva; só redesenha se o texto mudar.
    tick?.cancel()
    tick = $.clock.every(1000, () => {
      void draw($)
    })
    return next(e)
  })
}
