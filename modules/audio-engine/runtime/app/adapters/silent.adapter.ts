import type { AudioPort, SoundId } from "#shared/ports/audio.port";

export class SilentAudioAdapter implements AudioPort {
  private muted = false;

  play(_sound: SoundId): void {
    // No-op in silent / SSR / headless environments
  }

  setVolume(_volume: number): void {
    // No-op
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }
}
