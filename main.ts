// Six-Hour Pump.fun Paper Trading Sprint — entry bot (agent-fun/replay/v2).
//
// The grader runs `node /bot/main.ts`. Trading logic lives in strategy.ts; the SDK shim is the
// kit's sdk/ts/makefun-bot.ts vendored byte for byte under vendor/. The bot is a deterministic
// reserve-dynamics portfolio: a reserve-shelf completion ride (size grows only as real reserve
// crosses milestones toward bonding completion) plus a liquid-dip mechanism with wider ride
// exits on deep-reserve dips, sized against the 1%-of-reserve order cap and the 5-position
// limit, with asymmetric exits and a drawdown guard. See strategy.ts and ANALISIS.md for the
// measured design.

import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy, VARIANTS, ACTIVE } from './strategy.ts';

await runBot({ onBatch: createStrategy(VARIANTS[ACTIVE]) });
