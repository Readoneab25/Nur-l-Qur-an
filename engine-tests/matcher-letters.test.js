"use strict";
const test = require("node:test");
const assert = require("node:assert");
const M = require("../hifz-teacher/matcher.js");

const states = (heard, word) => { const r = M.liveLetters(heard, word); return r.states.join(","); };

test("letters turn ok as they are said, rest stays pending", () => {
  assert.strictEqual(states("عبو", "عَبُوسًا"), "ok,ok,ok,pend,pend");
  assert.strictEqual(states("عبوسا", "عَبُوسًا"), "ok,ok,ok,ok,ok");
});
test("a wrong letter is marked bad immediately", () => {
  assert.match(states("غبوسا", "عَبُوسًا"), /^bad,ok,ok,ok,ok$/);
  assert.match(states("القتب", "ٱلْكِتَـٰبُ"), /bad/);
});
test("a skipped letter is marked bad", () => {
  assert.match(states("عبس", "عَبُوسًا"), /^ok,ok,bad/);
});
test("nothing heard yet means all pending", () => {
  assert.ok(states("", "ٱلْكِتَـٰبُ").split(",").every(s => s === "pend"));
});

test("stop in the middle, repeat the last two words, continue (Al-Insan 76:10-11)", () => {
  const words = "إِنَّا نَخَافُ مِن رَّبِّنَا يَوْمًا عَبُوسًا قَمْطَرِيرًا فَوَقَىٰهُمُ ٱللَّهُ شَرَّ ذَٰلِكَ ٱلْيَوْمِ وَلَقَّىٰهُمْ نَضْرَةً وَسُرُورًا"
    .split(" ").map(t => M.prepWord(t));
  const strip = t => t.normalize("NFKD").replace(/ٱ/g, "ا").replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
  const h = words.map(w => strip(w.text)); const mid = 6;
  for (const mode of ["balanced", "strict"]) {
    const oneUtterance = M.align(M.tokenize([...h.slice(0, mid), ...h.slice(mid - 2, mid), ...h.slice(mid)].join(" ")), words, 0, mode);
    assert.strictEqual(oneUtterance.end, words.length, mode + ": reaches the end");
    assert.strictEqual(oneUtterance.missing.length, 0, mode + ": no word flagged");
    let cursor = 0;
    for (const seg of [h.slice(0, mid), h.slice(mid - 2, mid), h.slice(mid)]) {
      const m = M.align(M.tokenize(seg.join(" ")), words, cursor, mode);
      assert.strictEqual(m.missing.length, 0); cursor = Math.max(cursor, m.end);
    }
    assert.strictEqual(cursor, words.length, mode + ": three segments reach the end");
  }
});
