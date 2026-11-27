export type SoundId
  = | 'move'
    | 'turn'
    | 'jump'
    | 'light'
    | 'switch'
    | 'teleport'
    | 'win'
    | 'fail'
    | 'click'

export interface AudioPort {
  play: (sound: SoundId) => void
  setMuted: (muted: boolean) => void
  isMuted: () => boolean
  setVolume: (volume: number) => void
}
