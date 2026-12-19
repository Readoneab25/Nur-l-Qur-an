"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createTracker } = require("../hifz-teacher/quran-tracker.js");
const words = ["بسم", "الله", "الرحمن", "الرحيم", "الحمد", "لله", "رب", "العالمين"];

test("correct recitation advances and matches words", () => {
  const t = createTracker(words);
  const r = t.push({ now: 1000, committed: ["بسم", "الله", "الرحمن", "الرحيم"].map(w => ({ w, conf: .95 })) });
  assert.equal(r.cursor, 4);
  assert.deepEqual(r.words.slice(0, 4).map(x => x.status), ["matched", "matched", "matched", "matched"]);
  assert.equal(r.words[4].status, "pending");
});
test("skipped words are not missed until the pause threshold", () => {
  const t = createTracker(words);
  t.push({ now: 1000, committed: [{ w: "بسم", conf: .95 }, { w: "الله", conf: .95 }, { w: "الحمد", conf: .95 }] });
  assert.equal(t.tick(3499).words[2].status, "pending");
  assert.equal(t.tick(3500).words[2].status, "missed");
  assert.equal(t.tick(3500).words[3].status, "missed");
});
test("repeated ayah moves cursor back without clearing earlier matches", () => {
  const t = createTracker(words);
  t.push({ now: 1000, committed: ["بسم", "الله", "الرحمن", "الرحيم"].map(w => ({ w, conf: .99 })) });
  const r = t.push({ now: 2000, committed: [{ w: "بسم", conf: .99 }, { w: "الله", conf: .99 }] });
  assert.equal(r.cursor, 2); assert.equal(r.words[0].status, "matched"); assert.equal(r.words[3].status, "matched"); assert.equal(r.lastRestartAt, 2000);
});
test("restart can move back to a nearby expected word", () => {
  const t = createTracker(words);
  t.push({ now: 1000, committed: ["بسم", "الله", "الرحمن", "الرحيم", "الحمد"].map(w => ({ w, conf: .95 })) });
  assert.equal(t.push({ now: 2000, committed: [{ w: "الرحمن", conf: .95 }] }).cursor, 3);
});
test("noise insertions are ignored and low-confidence matches are uncertain", () => {
  const t = createTracker(words);
  const r = t.push({ now: 1000, committed: [{ w: "استعاذة", conf: .9 }, { w: "بسم", conf: .3 }, { w: "الله", conf: .95 }] });
  assert.equal(r.cursor, 2); assert.equal(r.words[0].status, "uncertain"); assert.equal(r.words[1].status, "matched");
});
test("partial hypotheses preview a word but do not commit it", () => {
  const t = createTracker(words);
  const r = t.push({ now: 1000, partial: { w: "الرحمن", conf: .8 } });
  assert.equal(r.partial.word, "الرحمن"); assert.equal(r.words[2].status, "pending"); assert.equal(r.cursor, 0);
});
test("optional words start matched", () => {
  const t = createTracker([{ w: "بسم", optional: true }, "الله"]);
  assert.equal(t.push({ now: 10 }).words[0].status, "matched");
});
