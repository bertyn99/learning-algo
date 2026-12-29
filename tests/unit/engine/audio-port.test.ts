import { describe, expect, it } from "vitest";
import { MAJOR_PENTATONIC_SEMITONES, pitchStepToSemitones } from "#shared/ports/audio.port";

describe("pitchStepToSemitones", () => {
  it("maps discrete steps across the Major Pentatonic scale", () => {
    for (let step = 0; step < MAJOR_PENTATONIC_SEMITONES.length; step++) {
      expect(pitchStepToSemitones(step)).toBe(MAJOR_PENTATONIC_SEMITONES[step]);
    }
  });

  it("defaults undefined to 0 semitones and rounds fractional steps", () => {
    expect(pitchStepToSemitones(undefined)).toBe(0);
    expect(pitchStepToSemitones(1.4)).toBe(MAJOR_PENTATONIC_SEMITONES[1]);
    expect(pitchStepToSemitones(1.6)).toBe(MAJOR_PENTATONIC_SEMITONES[2]);
  });

  it("clamps out-of-range steps safely to scale bounds", () => {
    expect(pitchStepToSemitones(-5)).toBe(MAJOR_PENTATONIC_SEMITONES[0]);
    expect(pitchStepToSemitones(99)).toBe(
      MAJOR_PENTATONIC_SEMITONES[MAJOR_PENTATONIC_SEMITONES.length - 1],
    );
  });
});
