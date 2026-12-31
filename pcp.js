// Question generation and solving. All prices are integer cents, so answers are exact.
(function (root) {
  const LABELS = {
    S: "S", K: "K", K1: "K1", K2: "K2",
    rate: "Rate", days: "Days", int: "Interest", D: "Dividend", rc: "r/c", ri: "r/c diff",
    C: "C", C1: "C1", C2: "C2", P: "P", P1: "P1", P2: "P2",
    CS: "Call spread", PS: "Put spread",
  };
  // Which "Solve for" checkbox covers a variable, when it isn't its own.
  const GROUPS = { K1: "K", K2: "K", int: "rc", ri: "rc", C1: "C", C2: "C", P1: "P", P2: "P", CS: "X", PS: "X" };

  // Each form is a linear equation: the sum of coef * value is 0. X is the structure's price.
  // Any variable in a form can be the unknown, except those listed in givenOnly.
  // Types with options are multiple choice and use decide() instead of forms.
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
    vertical: {
      name: "Verticals",
      generate: generateTwoStrikes,
      forms: [
        {
          coefs: { K1: 1, K2: -1, ri: 1, CS: 1, PS: 1 },
          why: "Call spread + put spread = box = (K2 − K1) − r/c diff",
        },
        {
          coefs: { K1: 1, K2: -1, ri: 1, CS: 1, P1: -1, P2: 1 },
          why: "Call spread = box − put spread = (K2 − K1) − r/c diff − (P2 − P1)",
        },
        {
          coefs: { K1: 1, K2: -1, ri: 1, C1: 1, C2: -1, PS: 1 },
          why: "Put spread = box − call spread = (K2 − K1) − r/c diff − (C1 − C2)",
        },
      ],
    },
    box: {
      name: "Box",
      generate: generateTwoStrikes,
      forms: [
        { coefs: { K1: 1, K2: -1, ri: 1, X: 1 }, why: "Box = (K2 − K1) − r/c diff" },
        {
          coefs: { K1: 1, K2: -1, ri: 1, C1: 1, C2: -1, P1: -1, P2: 1 },
          why: "Box = (C1 − C2) + (P2 − P1) = (K2 − K1) − r/c diff",
        },
      ],
    },
    dividend: {
      name: "Dividends",
      generate: generateDividendMarket,
      forms: [
        {
          coefs: { S: -1, K: 1, int: -1, D: 1, C: 1, P: -1 },
          why: "r/c = interest − dividend, so C − P = (S − K) + interest − dividend",
        },
      ],
    },
    carry: {
      name: "Build the r/c",
      generate: generateCarry,
      forms: [
        {
          coefs: { K: 0, rate: 0, days: 0, D: 1, rc: 1 },
          givenOnly: ["K", "rate", "days"],
          why: "r/c = interest − dividend, and interest = K × rate × days / 360",
        },
      ],
      explain(q) {
        const { K, rate, days, int } = q.values;
        const [name, other] = q.unknown === "rc" ? ["r/c", "D"] : ["Dividend", "rc"];
        const given = q.values[other] < 0 ? `(${format(q.values[other])})` : format(q.values[other]);
        return {
          why: q.form.why,
          symbols: `${name} = K × rate × days / 360 − ${LABELS[other]}`,
          numbers: `${name} = ${format(K)} × ${rate}% × ${days} / 360 − ${given} = ${format(int)} − ${given} = ${format(q.answer)}`,
          value: int - q.values[other],
        };
      },
    },
    exercise: {
      name: "Exercise the call early?",
      generate: generateExercise,
      shown: ["S", "K", "int", "D", "P"],
      options: { exercise: "Exercise", hold: "Hold" },
      decide: (v) => (v.D > v.P + v.int ? "exercise" : "hold"),
      explain(q) {
        const { D, P, int } = q.values;
        const early = D > P + int;
        return {
          why: "Exercising before the ex-date earns the dividend, but gives up the put and the interest on K",
          symbols: "Exercise if dividend > P + interest",
          numbers: `${format(D)} ${early ? ">" : "<"} ${format(P)} + ${format(int)} = ${format(P + int)}, so ${early ? "exercise" : "hold"}`,
          value: early ? "exercise" : "hold",
        };
      },
    },
  };
  const ORDER = [
    "S", "K", "K1", "K2", "rate", "days", "int", "D", "rc", "ri",
    "C", "C1", "C2", "P", "P1", "P2", "CS", "PS", "X",
  ];

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (lo, hi) => lo + Math.random() * (hi - lo);

  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    const tail = (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) * poly;
    return x >= 0 ? 1 - tail : tail;
  }

  // Prices the out-of-the-money option with a model, then gets the other from parity.
  // Returns null unless both are worth a nickel and neither is below intrinsic value (S - K or K - S).
  function priceOptions(S, K, rc, sd) {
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
    return C >= 5 && P >= 5 && C >= S - K && P >= K - S ? { C, P } : null;
  }

  // Calls attempt until it returns something other than null.
  function retry(attempt) {
    for (;;) {
      const result = attempt();
      if (result) return result;
    }
  }

  function randomStock(minDays, maxDays) {
    const S = Math.round(between(2000, 15000));
    const years = between(minDays, maxDays) / 365;
    return {
      S,
      sd: between(0.15, 0.5) * Math.sqrt(years),
      step: S < 5000 ? 100 : pick([100, 250, 500]),
      rateTime: between(0.03, 0.055) * years,
    };
  }

  const nearbyStrike = ({ S, sd, step }) => Math.round((S * (1 + between(-1.2, 1.2) * sd)) / step) * step;

  function generateMarket(allowNegativeRc) {
    return retry(() => {
      const stock = randomStock(7, 60);
      const { S, sd, rateTime } = stock;
      const K = nearbyStrike(stock);
      let rc = Math.max(1, Math.round(K * rateTime));
      if (allowNegativeRc && Math.random() < 0.3) rc = -rc;
      const prices = priceOptions(S, K, rc, sd);
      return prices && { S, K, rc, ...prices };
    });
  }

  function generateTwoStrikes() {
    return retry(() => {
      const stock = randomStock(20, 120);
      const { S, sd, step, rateTime } = stock;
      const K1 = nearbyStrike(stock);
      const K2 = K1 + step * pick([1, 2, 3, 4]);
      const rc1 = Math.round(K1 * rateTime);
      const rc2 = Math.round(K2 * rateTime);
      const low = priceOptions(S, K1, rc1, sd);
      const high = priceOptions(S, K2, rc2, sd);
      if (!low || !high || rc2 <= rc1) return null;
      const CS = low.C - high.C;
      const PS = high.P - low.P;
      if (CS < 5 || PS < 5) return null;
      return { S, K1, K2, rc1, rc2, ri: rc2 - rc1, C1: low.C, C2: high.C, P1: low.P, P2: high.P, CS, PS, X: CS + PS };
    });
  }

  function generateDividendMarket() {
    return retry(() => {
      const stock = randomStock(14, 90);
      const { S, sd, rateTime } = stock;
      const K = nearbyStrike(stock);
      const int = Math.max(1, Math.round(K * rateTime));
      const D = Math.round(S * between(0.002, 0.01));
      const prices = priceOptions(S, K, int - D, sd);
      return prices && { S, K, int, D, rc: int - D, ...prices };
    });
  }

  // Interest on a 360-day year, chosen so it comes out to a whole number of cents.
  function generateCarry() {
    return retry(() => {
      const K = 500 * Math.round(between(4, 30));
      const rate = pick([2, 3, 4, 5, 6, 8]);
      const days = pick([30, 60, 90, 120, 180]);
      const int = (K * rate * days) / 36000;
      const D = Math.round(between(5, 100));
      return Number.isInteger(int) && int !== D ? { K, rate, days, int, D, rc: int - D } : null;
    });
  }

  // An in-the-money American call, just before its last ex-dividend date.
  function generateExercise() {
    return retry(() => {
      const K = 500 * Math.round(between(5, 28));
      const S = Math.round(K * between(1.04, 1.2));
      const int = Math.round(between(3, 50));
      const P = Math.round(between(5, 70));
      const D = P + int + pick([-1, 1]) * Math.round(between(3, 30));
      return D >= 5 ? { S, K, int, D, P } : null;
    });
  }

  // settings: { types: [...], unknowns: [...], negativeRc: bool }
  // The unknowns are checkbox groups, so "K" also covers K1 and K2.
  function choices(settings) {
    return settings.types
      .map((type) => {
        if (TYPES[type].options) return { type, unknowns: ["choice"] };
        const variables = ORDER.filter((v) => TYPES[type].forms.some((f) => v in f.coefs && !f.givenOnly?.includes(v)));
        return { type, unknowns: variables.filter((v) => settings.unknowns.includes(GROUPS[v] || v)) };
      })
      .filter((c) => c.unknowns.length > 0);
  }

  function generateQuestion(settings) {
    const { type, unknowns } = pick(choices(settings));
    const spec = TYPES[type];
    const unknown = pick(unknowns);
    const values = spec.generate ? spec.generate() : generateMarket(settings.negativeRc);
    if (spec.price) values.X = spec.price(values);
    if (spec.options) {
      return { type, unknown, values, shown: spec.shown, options: spec.options, answer: spec.decide(values) };
    }
    const form = pick(spec.forms.filter((f) => unknown in f.coefs));
    return { type, unknown, form, values, shown: ORDER.filter((v) => v in form.coefs), answer: values[unknown] };
  }

  const format = (cents) => (cents < 0 ? "−" : "") + (Math.abs(cents) / 100).toFixed(2);
  function display(q, v) {
    if (v === "rate") return `${q.values.rate}%`;
    if (v === "days") return String(q.values.days);
    return format(q.values[v]);
  }
  const label = (q, v) => (v === "X" ? TYPES[q.type].name : LABELS[v]);

  // Rearranges the equation for the unknown, in symbols and in numbers.
  function explain(q) {
    if (TYPES[q.type].explain) return TYPES[q.type].explain(q);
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

  root.PCP = { TYPES, choices, generateMarket, generateQuestion, explain, isCorrect, format, display, label };
})(this);
