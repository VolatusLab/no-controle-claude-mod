// Contrato do estado do mod: o que a faixa desenha e o total de saída da sessão.

export type Tone = 'info' | 'limit5' | 'limit7' | 'hot' | 'cold' | 'sep'

export type Seg = { t: string; tone: Tone }

declare module 'claude-code' {
  interface PluginState {
    'no-controle': { view: Seg[]; out: number }
  }
}
