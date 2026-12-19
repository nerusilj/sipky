// Zvuky hry jsou společné pro oba hlasy a řídí je hlavní vypínač zvuku.
export const TURN_SOUNDS = {
  bust: { url: '/sounds/game/bust.wav', label: 'BUST' },
  miss: { url: '/sounds/game/miss.wav', label: 'Mimo' },
  checkout: { url: '/sounds/game/applause.wav', label: 'Fanfára při dohození' },
  shooterHit: { url: '/sounds/game/shooter-hit.wav', label: 'Zásah Shooteru', durationMs: 850 },
  shooterTimeout: { url: '/sounds/game/shooter-timeout.wav', label: 'Čas vypršel', durationMs: 900 },
} as const;
export type TurnSound = keyof typeof TURN_SOUNDS;
