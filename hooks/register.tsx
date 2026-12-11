import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionPromptCache, SessionRateLimit, Timer } from 'claude-code'

import type { Seg, Tone } from '../types'

// Uma faixa sobre o prompt: limites de uso (5h em destaque, 7d), cache de prompt,
// modelo, effort e tokens. Só dados nativos do engine: sem rede, sem token, e o
// relógio é local, então atualizar a linha não gasta tokens da sessão.

const view = atom({ plugin: 'no-controle', key: 'view' } as const, [] as Seg[])
const outTotal = atom({ plugin: 'no-controle', key: 'out' } as const, 0)

const WINDOWS: Record<string, { label: string; tone: Tone }> = {
  five_hour: { label: '5h', tone: 'limit5' },
  seven_day: { label: '7d', tone: 'limit7' },
}

// Cores: azul-claro para modelo/effort/tokens, dourado para limites (5h mais forte),
// verde para o cache quente.
const STYLE: Record<Tone, { color?: string; weight?: 'bold'; dimColor?: boolean }> = {
  info: { color: '#5fd7ff' },
  limit5: { color: '#ffd75f', weight: 'bold' },
  limit7: { color: '#b8a04a' },
  hot: { color: '#5fd787' },
  cold: { dimColor: true },
  sep: { dimColor: true },
}

let limits: readonly SessionRateLimit[] = []
let cache: SessionPromptCache | undefined
let model: string | undefined
let fallbackModel: string | undefined
let effort: string | undefined
let inputTokens = 0
let outputTokens = 0
let lastKey: string | undefined
let tick: Timer | undefined

function prettyModel(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2})(?!\d))?/.exec(id)
  const family = m?.[1]
  const major = m?.[2]
  if (family === undefined || major === undefined) return id
  const minor = m?.[3]
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${major}${minor === undefined ? '' : `.${minor}`}`
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  return String(Math.round(n))
}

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

function limitText(label: string, l: SessionRateLimit, nowMs: number): string {
  const left = Math.max(0, Math.min(100, Math.round(100 - l.percentUsed)))
  const resetMs = l.resetsAt === undefined ? Number.NaN : Date.parse(l.resetsAt)
  const reset = Number.isNaN(resetMs) ? '' : ` (${fmtMinutes(Math.max(0, Math.round((resetMs - nowMs) / 60_000)))})`
  return `${label} ${bar(left)} ${left}%${reset}`
}

function compose(nowMs: number): Seg[] {
  const groups: Seg[][] = []

  for (const l of limits) {
    const w = WINDOWS[l.kind]
    if (w !== undefined) groups.push([{ t: limitText(w.label, l, nowMs), tone: w.tone }])
  }

  if (cache !== undefined) {
    const left = cache.expiresAt === undefined ? 0 : cache.expiresAt - nowMs
    groups.push(
      left > 0
        ? [{ t: `🔥 cache ${fmtCache(left)} (${cache.ttl})`, tone: 'hot' }]
        : [{ t: '❄ cache frio', tone: 'cold' }],
    )
  }

  const info: Seg[] = []
  const shownModel = model ?? fallbackModel
  if (shownModel !== undefined) info.push({ t: shownModel, tone: 'info' })
  if (effort !== undefined) info.push({ t: `effort ${effort}`, tone: 'info' })
  if (inputTokens > 0 || outputTokens > 0) {
    info.push({ t: `↑${compact(inputTokens)} ↓${compact(outputTokens)}`, tone: 'info' })
  }
  if (info.length > 0) groups.push(info)

  const segs: Seg[] = []
  groups.forEach((g, i) => {
    if (i > 0) segs.push({ t: ' │ ', tone: 'sep' })
    g.forEach((s, j) => {
      if (j > 0) segs.push({ t: ' ', tone: 'sep' })
      segs.push(s)
    })
  })
  return segs
}

// Recompõe e só grava no átomo (o que redesenha a faixa) quando o texto muda.
async function refresh($: EngineInterface): Promise<void> {
  // Até a primeira requisição não há `turn.step`: o modelo vem do engine (acompanha /model).
  if (model === undefined) {
    try {
      fallbackModel = prettyModel(await $.session.model())
    } catch {
      fallbackModel = undefined
    }
  }
  const segs = compose(await $.clock.now())
  const key = JSON.stringify(segs)
  if (key === lastKey) return
  lastKey = key
  await update($, view, () => segs)
}

export const register: Register = on => {
  // Modelo e effort da conversa principal, e a soma dos tokens de saída.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)

    model = prettyModel(e.model)
    effort = e.effort === undefined ? undefined : String(e.effort)

    const response = yield* next(e)
    if (response.usage !== null) {
      outputTokens += response.usage.output_tokens
      await update($, outTotal, () => outputTokens)
    }
    return response
  })

  on('session.measure', async ($, e, next) => {
    limits = e.rateLimits
    cache = e.promptCache
    inputTokens = e.context.tokens ?? inputTokens
    await refresh($)
    return next(e)
  })

  on('session.start', async ($, e, next) => {
    // Versões antigas deste mod fixavam o texto em $.ui.status; limpa o que ficou preso.
    $.ui.status(undefined)
    outputTokens = await read($, outTotal)
    const usage = await $.session.usage()
    limits = usage.rateLimits
    cache = usage.promptCache
    inputTokens = usage.context.tokens ?? 0
    await refresh($)

    // Um tick por segundo (local, sem custo de tokens) para as contagens regressivas.
    tick?.cancel()
    tick = $.clock.every(1000, () => {
      void refresh($)
    })
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const segs = await read($, view)
    if (e.props.hasSurvey || segs.length === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box>
        {segs.map((s, i) => (
          <Text key={String(i)} {...STYLE[s.tone]}>
            {s.t}
          </Text>
        ))}
      </Box>
    )
  })
}
