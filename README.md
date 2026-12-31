# PCP mac

[Zetamac](https://arithmetic.zetamac.com)-style speed drills for put-call parity! You see every price but one and solve for the missing one.

Core equation:
**C − P = (S − K) + r/c**

## How to Play

The site is hosted on GitHub pages! Simply open the link 'https://rksi-05.github.io/pcp-mac/'.

If you want to run locally, open `index.html` in a browser; there is nothing to install! If you're new, use `instructions.html` for a step-by-step path through the question types.

- Type the answer in dollars. The next question appears as soon as it's right.
- Wrong answers cost nothing but time.
-  **Show answer** pauses the clock and walks through the solution. That question doesn't score.
- Set the duration to **No limit** to practice without a countdown.

## Terms

| Term | Meaning |
|---|---|
| S, K, C, P | Stock, strike, call and put prices |
| r/c | Reversal/conversion: the interest, as a dollar amount |
| Straddle | C + P |
| Buy-write | S − C = K − P − r/c |
| Combo | C − P = (S − K) + r/c |
| Put-and-stock | S + P = K + C − r/c |
| Call spread, put spread | C1 − C2, and P2 − P1, with K1 < K2 |
| r/c diff | The r/c at K2 minus the r/c at K1 |
| Box | Call spread + put spread = (K2 − K1) − r/c diff |
| r/c with a dividend | Interest − dividend, where interest = K × rate × days / 360 |
| Early exercise | Exercise an American call just before the ex-date if dividend > P + interest |

Options are treated as European, because parity is only an exact equation for those (no early exercise!). The early exercise questions are the exception. Prices are in pennies, and calls and puts are never negative.

## To Build Next:

- [ ] Score history, saved in the browser
- [ ] Average time per question type to show weak spots
- [ ] Make a market: quote the put from the stock and call markets
- [ ] Spot the arb: conversion, reversal or no trade, and the edge
- [ ] Stock moved: reprice the call and put from delta
- [ ] Fill in an option chain from a few prices
- [ ] Vol shortcuts: daily moves and at-the-money straddles
- [ ] More structures: risk reversals, strangles, guts, butterflies, jelly rolls

## Development

`pcp.js` generates and solves questions, and `game.js` runs the page. To run the tests, open `test.html`.
