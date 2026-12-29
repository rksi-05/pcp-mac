// Question generation and solving. All prices are integer cents, so answers are exact.
(function (root) {
  const LABELS = { S: "S", K: "K", rc: "r/c", C: "C", P: "P" };

  // Each form is a linear equation: the sum of coef * value is 0. X is the structure's price.
  // Every form needs parity to solve, and any one of its variables can be the unknown.
  const TYPES = {
    parity: {
      name: "Parity",
      forms: [{ coefs: { S: -1, K: 1, rc: -1, C: 1, P: -1 }, why: "C − P = (S − K) + r/c" }],
    },
    straddle: {
      name: "Straddle",
      price: (v) => v.C + v.P,
      forms: [
        {
          coefs: { S: -1, K: 1, rc: -1, P: -2, X: 1 },
          why: "Straddle = C + P, and C = P + (S − K) + r/c, so Straddle = 2P + (S − K) + r/c",
        },
        {
          coefs: { S: 1, K: -1, rc: 1, C: -2, X: 1 },
          why: "Straddle = C + P, and P = C − (S − K) − r/c, so Straddle = 2C − (S − K) − r/c",
        },
      ],
    },
    buywrite: {
      name: "Buy-write",
      price: (v) => v.S - v.C,
      forms: [{ coefs: { K: -1, rc: 1, P: 1, X: 1 }, why: "Buy-write = S − C = K − P − r/c" }],
    },
    combo: {
      name: "Combo",
      price: (v) => v.C - v.P,
      forms: [{ coefs: { S: -1, K: 1, rc: -1, X: 1 }, why: "Combo = C − P = (S − K) + r/c" }],
    },
    putstock: {
      name: "Put-and-stock",
      price: (v) => v.S + v.P,
      forms: [{ coefs: { K: -1, rc: 1, C: -1, X: 1 }, why: "Put-and-stock = S + P = K + C − r/c" }],
    },
  };
  const ORDER = ["S", "K", "rc", "C", "P", "X"];

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (lo, hi) => lo + Math.random() * (hi - lo);

  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    const tail = (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) * poly;
    return x >= 0 ? 1 - tail : tail;
  }

  function generateMarket(allowNegativeRc) {
    for (;;) {
      const S = Math.round(between(2000, 15000));
      const years = between(7, 60) / 365;
      const sd = between(0.15, 0.5) * Math.sqrt(years);
      const step = S < 5000 ? 100 : pick([100, 250, 500]);
      const K = Math.round((S * (1 + between(-1.2, 1.2) * sd)) / step) * step;
      let rc = Math.max(1, Math.round(K * between(0.03, 0.055) * years));
      if (allowNegativeRc && Math.random() < 0.3) rc = -rc;

      // Price the out-of-the-money option with a model, then get the other from parity.
      const F = S + rc;
      const d1 = Math.log(F / K) / sd + sd / 2;
      const d2 = d1 - sd;
      let C, P;
      if (F <= K) {
        C = Math.round(F * normCdf(d1) - K * normCdf(d2));
        P = C - (S - K) - rc;
      } else {
        P = Math.round(K * normCdf(-d2) - F * normCdf(-d1));
        C = P + (S - K) + rc;
      }
      // At least a nickel each, and never below intrinsic value (S - K or K - S).
      if (C >= 5 && P >= 5 && C >= S - K && P >= K - S) return { S, K, rc, C, P };
    }
  }

  // settings: { types: [...], unknowns: [...], negativeRc: bool }
  function choices(settings) {
    return settings.types
      .map((type) => ({
        type,
        unknowns: settings.unknowns.filter((u) => TYPES[type].forms.some((f) => u in f.coefs)),
      }))
      .filter((c) => c.unknowns.length > 0);
  }

  function generateQuestion(settings) {
    const { type, unknowns } = pick(choices(settings));
    const unknown = pick(unknowns);
    const form = pick(TYPES[type].forms.filter((f) => unknown in f.coefs));
    const values = generateMarket(settings.negativeRc);
    if (TYPES[type].price) values.X = TYPES[type].price(values);
    return { type, unknown, form, values, shown: ORDER.filter((v) => v in form.coefs), answer: values[unknown] };
  }

  const format = (cents) => (cents < 0 ? "−" : "") + (Math.abs(cents) / 100).toFixed(2);
  const label = (q, v) => (v === "X" ? TYPES[q.type].name : LABELS[v]);

  // Rearranges the equation for the unknown, in symbols and in numbers.
  function explain(q) {
    const { coefs, why } = q.form;
    const divisor = Math.abs(coefs[q.unknown]);
    const terms = q.shown
      .filter((v) => v !== q.unknown)
      .map((v) => ({ v, coef: -coefs[v] * Math.sign(coefs[q.unknown]) }))
      .sort((a, b) => Math.sign(b.coef) - Math.sign(a.coef));
    const render = (show) => {
      const body = terms
        .map(({ v, coef }, i) => {
          const sign = i === 0 ? (coef < 0 ? "−" : "") : coef < 0 ? " − " : " + ";
          return sign + (Math.abs(coef) === 2 ? "2 × " : "") + show(v);
        })
        .join("");
      return divisor === 1 ? body : `(${body}) / ${divisor}`;
    };
    const number = (v) => (q.values[v] < 0 ? `(${format(q.values[v])})` : format(q.values[v]));
    const name = label(q, q.unknown);
    return {
      why,
      symbols: `${name} = ${render((v) => label(q, v))}`,
      numbers: `${name} = ${render(number)} = ${format(q.answer)}`,
      value: terms.reduce((sum, t) => sum + t.coef * q.values[t.v], 0) / divisor,
    };
  }

  function isCorrect(text, answer) {
    const clean = text.trim().replace(/[$,\s]/g, "").replace(/−/g, "-");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(clean)) return false;
    return Math.abs(Number(clean) * 100 - answer) < 1e-6;
  }

  root.PCP = { TYPES, choices, generateMarket, generateQuestion, explain, isCorrect, format, label };
})(this);
