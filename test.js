// Open test.html in a browser to run these.
function assert(ok, message = "assertion failed") {
  if (!ok) throw new Error(message);
}
assert.strictEqual = (a, b) => assert(a === b, `${a} !== ${b}`);

const all = { types: Object.keys(PCP.TYPES), unknowns: ["S", "K", "rc", "C", "P", "X"] };
const seen = new Set();
for (let i = 0; i < 100000; i++) {
  const q = PCP.generateQuestion({ ...all, negativeRc: i % 2 === 1 });
  const { S, K, rc, C, P } = q.values;
  assert(Object.values(q.values).every(Number.isInteger));
  assert.strictEqual(C - P, S - K + rc);
  assert(C >= 5 && P >= 5 && C >= S - K && P >= K - S);
  assert(Math.abs(S - K) / S < 0.3);
  if (i % 2 === 0) assert(rc > 0);
  assert.strictEqual(PCP.explain(q).value, q.answer);
  assert(PCP.isCorrect(PCP.format(q.answer), q.answer));
  assert(!PCP.isCorrect(PCP.format(q.answer + 1), q.answer));
  seen.add(`${q.type}:${q.unknown}`);
}
const expected = PCP.choices(all).flatMap((c) => c.unknowns.map((u) => `${c.type}:${u}`));
assert.strictEqual([...seen].sort().join(), expected.sort().join());

assert(PCP.isCorrect(".15", 15) && PCP.isCorrect("3.8", 380) && PCP.isCorrect("-2.50", -250));
assert(!PCP.isCorrect("", 0) && !PCP.isCorrect("-", 0) && !PCP.isCorrect("3.851", 385));
document.body.textContent = `All tests passed (${seen.size} question kinds)`;
