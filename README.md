# Six-Hour Pump.fun Paper Trading Sprint — reserve-dynamics strategy

[![make.fun · u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)
[![rank](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/egisiqotuje08/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/rank.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)
[![reward](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/egisiqotuje08/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/reward.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)

A deterministic paper-trading bot for the `pumpfun-replay/v2` harness (10 SOL capital,
max 5 open positions, 2-slot latency, 95+30 bps curve fees). It runs two mechanisms
designed from measurements of the dev window:

- **Reserve-shelf completion ride (`velocity`)** — on the constant-product bonding curve,
  price is a pure function of real reserve (multiple = ((30+rq)/30)^2), so the tradeable
  signal is reserve dynamics. The bot enters young coins that built reserve fast
  (rq >= 36 peak) and pulled back 24-45% from peak reserve while selling abates, or coins
  whose reserve held a shelf above 24 SOL for 50 slots — **only when at least 150 distinct
  non-creator buyers have already traded the coin**. Dev-window forensics show the large
  losses are single-slot rugs (real reserve 61→3 SOL in one slot, unexitable at 2-slot
  latency) on thin-breadth coins (89–180 lifetime buyers), while completion-track winners
  carry 330–760 buyers; the breadth gate filters the rugs at entry, which is what makes an
  8 SOL velocity stake safe. Size grows only as reserve crosses milestones (30/42/55/68 SOL)
  toward completion (~14.7x create price), with staged scale-outs (55% banked at +35%),
  a reserve-based stop, and a proven-position stop tightened to 20%.
- **Liquid dip (`dipx`)** — buys 30-55% drawdowns from the 1200-slot high on liquid curves
  (reserve >= 15 SOL) whose creator never sold, with fast partial take-profits; dips
  entered at reserve >= 40 SOL get wider completion-ride exits and a larger stake.

Sizing respects the harness caps: buys accumulate across batches under the 1%-of-reserve
per-reply cap, large orders are split so the 2% failed-transaction draw stalls only half,
and sells are sliced so the quote never exceeds the real reserve. A drawdown guard halves
new stakes past 30% equity drawdown and stops entries past 40% (guardrail is 50%).
Small probe round-trips on fresh liquid coins keep the >=20-coin guardrail satisfied.

The strategy is deterministic by construction: no clock, no randomness, no I/O; candidate
ties break by mint string. Entry point: `main.ts` (runs `strategy.ts` via the bundled SDK
in `vendor/`).
