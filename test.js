// Open test.html in a browser to run these.
function assert(ok, message = "assertion failed") {
  if (!ok) throw new Error(message);
}
assert.strictEqual = (a, b) => assert(a === b, `${a} !== ${b}`);

const all = { types: Object.keys(PCP.TYPES), unknowns: ["S", "K", "rc", "D", "C", "P", "X"] };

function checkStrike(S, K, rc, C, P) {
  assert.strictEqual(C - P, S - K + rc);
  assert(C >= 5 && P >= 5 && C >= S - K && P >= K - S);
  assert(Math.abs(S - K) / S < 0.5);
}

function checkMarket(type, v, negativeRc) {
  if (type === "vertical" || type === "box") {
    checkStrike(v.S, v.K1, v.rc1, v.C1, v.P1);
    checkStrike(v.S, v.K2, v.rc2, v.C2, v.P2);
    assert(v.K1 < v.K2 && v.ri > 0 && v.CS > 0 && v.PS > 0);
    assert.strictEqual(v.X, v.C1 - v.C2 + v.P2 - v.P1);
  } else if (type === "carry") {
    assert.strictEqual(v.rc * 36000, v.K * v.rate * v.days - v.D * 36000);
  } else if (type === "exercise") {
    assert(v.S > v.K && v.P > 0 && v.D > 0 && v.int > 0 && v.D !== v.P + v.int);
  } else {
    checkStrike(v.S, v.K, v.rc, v.C, v.P);
    if (type === "dividend") assert(v.D > 0 && v.int > 0 && v.rc === v.int - v.D);
    else if (!negativeRc) assert(v.rc > 0);
  }
}

const seen = new Set();
for (let i = 0; i < 100000; i++) {
  const q = PCP.generateQuestion({ ...all, negativeRc: i % 2 === 1 });
  assert(Object.values(q.values).every(Number.isInteger));
  checkMarket(q.type, q.values, i % 2 === 1);
  assert.strictEqual(PCP.explain(q).value, q.answer);
  if (q.options) {
    assert(q.answer in q.options);
    seen.add(`${q.type}:${q.answer}`);
    continue;
  }
  assert(PCP.isCorrect(PCP.format(q.answer), q.answer));
  assert(!PCP.isCorrect(PCP.format(q.answer + 1), q.answer));
  seen.add(`${q.type}:${q.unknown}`);
}
const expected = PCP.choices(all).flatMap((c) => {
  const options = PCP.TYPES[c.type].options;
  return (options ? Object.keys(options) : c.unknowns).map((u) => `${c.type}:${u}`);
});
assert.strictEqual([...seen].sort().join(), expected.sort().join());

assert(PCP.isCorrect(".15", 15) && PCP.isCorrect("3.8", 380) && PCP.isCorrect("-2.50", -250));
assert(!PCP.isCorrect("", 0) && !PCP.isCorrect("-", 0) && !PCP.isCorrect("3.851", 385));
document.body.textContent = `All tests passed (${seen.size} question kinds)`;
