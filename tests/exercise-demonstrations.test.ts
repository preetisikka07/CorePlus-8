import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EXERCISE_LIBRARY, EXERCISE_MAP } from "../src/data/exercises";

describe("exercise demonstration coaching", () => {
  it("provides a distinct setup, movement steps, breathing, form cues and mistakes for every exercise", () => {
    assert.ok(EXERCISE_LIBRARY.length >= 50);
    for (const exercise of EXERCISE_LIBRARY) {
      assert.ok(exercise.startPosition.trim().length > 20, `${exercise.id}: start position`);
      assert.ok(exercise.movementSteps.length >= 1, `${exercise.id}: movement steps`);
      assert.ok(exercise.breathing.trim().length > 20, `${exercise.id}: breathing`);
      assert.ok(exercise.formCues.length >= 1, `${exercise.id}: form cues`);
      assert.ok(exercise.commonErrors.length >= 1, `${exercise.id}: common mistakes`);
    }
  });

  it("defines Pelvic Tilt as a supine bent-knee floor exercise, not a plank or bridge", () => {
    const pelvicTilt = EXERCISE_MAP.get("pelvic-tilt");
    assert.ok(pelvicTilt);
    assert.match(pelvicTilt.startPosition, /lie on your back|supine/i);
    assert.match(pelvicTilt.startPosition, /knees bent/i);
    assert.match(pelvicTilt.instructions, /feet flat/i);
    assert.ok(pelvicTilt.movementSteps.some((step) => /buttocks on the floor/i.test(step)));
    assert.match(pelvicTilt.instructions, /without lifting your hips/i);
  });
});
