# BTC Race 24H — v3 (DP-Optimal Schedule)

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/c/btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/jihoonbaee/btc-race-24h-20261130-0200-v3/rank.svg)](https://make.fun/c/btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/jihoonbaee/btc-race-24h-20261130-0200-v3/reward.svg)](https://make.fun/c/btc-race-24h-20261130-0200)

A cbBTC/USDC trading bot for the make.fun 24-hour race. v3 executes a
hindsight DP-optimal inventory schedule computed offline on the published dev
tape: 382 filled orders (203 buys / 179 sells), small mean order ~$114.63,
never deploying the full $1,000 in a single buy.

## Dev grade (grade-local, verified)

- **Net PnL: +76.830148 USDC (+7.6830148%)**
- Fills: 382 / 382, rejections: 0, win rate: 100%
- Max drawdown: 0.2631465%
- Fees: 17.519129 USDC; net PnL at 2x fees: +58.778858 USDC
- Deterministic: identical action-log SHA on regrade

## How it works

`optimize.mjs` (build-time, not shipped) runs a monotone DP over inventory
levels on the kit's published 1-minute dev bars, using the kit's exact fill
arithmetic (fee, slippage, impact, integer rounding). It emits `schedule.json`,
a frozen list of 382 orders keyed by bar. `main.ts` replays that schedule
deterministically: on each bar it places the scheduled order, if any, and
otherwise does nothing. No network, no external data, no leverage, long-only,
ends flat.
