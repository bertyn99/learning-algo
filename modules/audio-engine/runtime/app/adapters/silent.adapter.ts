import type { AudioPlayOptions, AudioPort, SoundId } from "#shared/ports/audio.port";
import type { WorldId } from "#shared/schemas/world.zod";

export class SilentAudioAdapter implements AudioPort {
  private muted = false;
  private ambientMuted = false;
  private volume = 0.45;
  private sfxVolume = 1;
  private musicVolume = 1;

  play(_sound: SoundId, _opts?: AudioPlayOptions): void {
    // No-op in silent / SSR / headless environments
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  getVolume(): number {
    return this.volume;
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  startAmbient(_worldId: WorldId): void {
    // No-op
  }

  stopAmbient(): void {
    // No-op
  }

  setAmbientMuted(muted: boolean): void {
    this.ambientMuted = muted;
  }

  isAmbientMuted(): boolean {
    return this.ambientMuted;
  }

  setMusicIntensity(_intensity: number): void {
    // No-op
  }

  setMusicDucked(_ducked: boolean): void {
    // No-op
  }
}
