# PCP Mac <3>

[Zetamac](https://arithmetic.zetamac.com)-style speed drills for put-call parity! You see every price but one and solve for the missing one.

Core equation:
**C − P = (S − K) + r/c**

## How to Play

Open `index.html` in a browser. There is nothing to install!

- Type the answer in dollars. The next question appears as soon as it's right.
- Wrong answers cost nothing but time.
-  **Show answer** pauses the clock and walks through the solution. That question doesn't score.

## Terms

| Term | Meaning |
|---|---|
| S, K, C, P | Stock, strike, call and put prices |
| r/c | Reversal/conversion: the interest, as a dollar amount |
| Straddle | C + P |
| Buy-write | S − C = K − P − r/c |
| Combo | C − P = (S − K) + r/c |
| Put-and-stock | S + P = K + C − r/c |

Options are treated as European, because parity is only an exact equation for those (no early exercise!) Prices are in pennies, and calls and puts are never negative.

## To Build Next:

- [ ] Score history, saved in the browser
- [ ] Average time per question type to show weak spots
- [ ] Verticals and boxes (two strikes) as an optional game mode
- [ ] Option to give r and T instead of r/c, so you work out r/c yourself

## Development

`pcp.js` generates and solves questions, and `game.js` runs the page. To run the tests, open `test.html`.
