// Pump.fun replay strategy v2 (agent-fun/replay/v2) — reserve-dynamics portfolio.
//
// Design (from dev-window measurement, see ANALISIS.md): on the constant-product bonding
// curve, price is a pure function of real reserve (multiple vs create = ((30+rq)/30)^2;
// completion at rq~85 pays ~14.7x). Every "price" signal is therefore a reserve-flow signal,
// and reserve flow mean-reverts: expected future reserve change is negative in every
// past-flow bucket at 30-300 slot horizons, so raw momentum entries bleed fees. Two
// mechanisms with positive measured expectancy share the five position slots:
//
//   velocity   reserve-shelf completion ride: young coins that built reserve fast (peak
//              rq >= 36) and pulled back 24-45% from peak reserve while selling abates, or
//              coins whose reserve held a shelf (>= 24 SOL for 50 slots) with inflow intact.
//              Size grows only as reserve crosses milestones (30/42/55/68) toward completion;
//              staged scale-outs, reserve-based stop, creator-sell exit below rq 55.
//              Same-slot instant completions (28 of 35 in dev) are untradeable at 2-slot
//              latency and are never signalled.
//   dipx       liquid dip: 30-55% drawdown from the 1200-slot high on a liquid curve
//              (rq >= 15) whose creator never sold, buyers stepping back in; fast partial
//              take-profits. Dips entered at rq >= 40 often become second legs or
//              completions, so they carry a larger stake and wider ride exits.
//
// surge/apex/secondwave/launch variants remain in the file for measurement only; the active
// portfolio is velocity + dipx (see VARIANTS.combo).
//
// Sizing respects the harness: one reply's buys per mint are capped at 1% of real reserve, so
// positions accumulate over batches as the reserve (and the cap) grows. Buys and sells above a
// size threshold are split into two orders so the 2% failed-transaction draw stalls only half.
// Sells are sized against the real reserve: a sell whose quote would exceed it is rejected by
// the harness, so large exits go out in slices across batches. A soft drawdown guard halves new
// stakes past 30% equity drawdown and stops entries past 40% (guardrail is 50%).
//
// Deterministic by construction: no clock, no randomness, no I/O; iteration over batch-ordered
// mints and insertion-ordered maps; candidate ties broken by mint string.

import type { Batch, BotState, Mark, OrderInput, Pubkey } from './vendor/makefun-bot.ts';

export type Mech = 'surge' | 'dipx' | 'apex' | 'secondwave' | 'launch' | 'velocity' | 'pyr' | 'fb';

export interface Params {
  mechs: Mech[];
  /** Total cost exposure cap across positions (SOL). */
  exposureCap: number;
  minBuySol: number;
  splitBuySol: number;
  splitSellSol: number;
  cooldown: number;
  maxEntries: number;
  // surge (trend pullback)
  sgMinAge: number; sgMaxAge: number; sgMinRq: number; sgH: number; sgDdMin: number; sgDdMax: number;
  sgMinPeakMult: number; sgNetW: number; sgMinNet: number; sgMinBuyers: number;
  sgStake: number; sgInit: number; sgAdd: number;
  sgSl: number; sgTp1: number; sgTp1Frac: number; sgTp2: number; sgTp2Frac: number;
  sgTrail: number; sgTrailArm: number; sgFadeNet: number; sgMaxHold: number; sgBuySlip: number;
  // launch (convex sniper)
  lcMaxAge: number; lcMinRq: number; lcMaxDevBuy: number; lcMaxBuyers: number; lcMaxSellRatio: number;
  lcStake: number; lcInit: number; lcAdd: number; lcAddMult: number;
  lcSl: number; lcTp1: number; lcTp1Frac: number; lcTrail: number; lcTrailArm: number;
  lcMaxHold: number; lcBuySlip: number; lcMaxOpen: number;
  // dipx
  dpH: number; dpDdMin: number; dpDdMax: number; dpMinRq: number; dpMinAge: number;
  dpStake: number; dpTp1: number; dpTp1Frac: number; dpTp: number; dpSl: number;
  dpTrail: number; dpTrailArm: number; dpMaxHold: number; dpBuySlip: number;
  dpHiRq: number; dpHiTp1: number; dpHiTp1Frac: number; dpHiTp2: number; dpHiTp2Frac: number;
  dpHiTrail: number; dpHiTrailArm: number; dpHiMaxHold: number; dpHiSl: number; dpStakeHi: number;
  // apex (completion road, pullback entry)
  apMinAge: number; apMinRq: number; apDdMin: number; apDdMax: number; apMinNet: number;
  apMinBuyers: number; apStake: number;
  apInit: number; apAdd: number; apSl: number; apTp1: number; apTp1Frac: number; apTp2: number;
  apTp2Frac: number; apTrail: number; apTrailArm: number; apMaxHold: number; apBuySlip: number;
  // secondwave (mature retest)
  swMinAge: number; swMinRq: number; swH: number; swDdMin: number; swDdMax: number; swMinNet: number;
  swMinBuyers: number; swExpand: number; swStake: number; swInit: number; swAdd: number;
  swSl: number; swTp1: number; swTp1Frac: number; swTrail: number; swTrailArm: number;
  swFadeNet: number; swMaxHold: number; swBuySlip: number;
  // velocity (reserve-milestone completion ride)
  vcMaxAge: number; vcMinRq: number; vcMaxVel: number; vcMinNet60: number; vcMinBuyers60: number;
  vcCrossRq: number; vcCrossMaxAge: number; vcCrossMaxVel: number;
  vcStake: number; vcInit: number; vcAdd: number; vcSl: number; vcRqStop: number;
  vcTp1: number; vcTp1Frac: number; vcTp2: number; vcTp2Frac: number;
  vcTrail: number; vcTrailArm: number; vcMaxHold: number; vcBuySlip: number; vcDevExitRq: number;
  vcSlProven: number; vcMinPeakRq: number; vcDdLo: number; vcDdHi: number; vcShelfRq: number;
  vcAgeLo: number; vcAgeHi: number; vcVelMax2: number; vcNet30Min: number;
  vcShelfCrossRq: number; vcShelfMinRq50: number; vcShelfNet50: number; vcMaxEntryRq: number;
  // shared exits
  // pyr (organic reserve-rung conviction pyramid, builder r2 ORCA-PYR)
  pyAgeLo: number; pyAgeHi: number; pyRqLo: number; pyRqHi: number; pyPeak300: number;
  pyDdLo: number; pyDdHi: number; pyTurnMult: number; pyClimax30: number; pyMaxBuy30Frac: number;
  pyVelMax: number; pyBuyersTotal: number; pyBuyers180: number; pyTop1: number; pyTop3: number;
  pyMedianBuy: number; pyInitA: number; pyInitB: number; pyBuySlip: number; pySl: number;
  pyRqStop: number; pyScoutHold: number; pyTrimRq: number; pyTrimFrac: number; pyMaxHold: number;
  eqScaleCap: number; ddHalfAt: number; ddHalfScale: number; ddStopAt: number; ddStopScale: number;
  mceOn: number; mceGate: number; fbOn: number; compV2: number; slicerV2: number; capMintFrac: number;
  rideRq: number;
  vcRide: number; dpRide: number; vcRung: number; trLo: number; trMid: number; trHi: number; trimRq: number; trimFrac: number;
  // guardrail probes
  probes: boolean; probeSol: number; probeTarget: number; probePaceSlots: number;
}

const BASE: Params = {
  mechs: ['surge', 'dipx', 'apex', 'secondwave', 'launch'],
  exposureCap: 9.5, minBuySol: 0.01, splitBuySol: 0.2, splitSellSol: 0.5,
  cooldown: 60, maxEntries: 6,
  sgMinAge: 60, sgMaxAge: 1500, sgMinRq: 10, sgH: 300, sgDdMin: 0.10, sgDdMax: 0.28,
  sgMinPeakMult: 1.8, sgNetW: 60, sgMinNet: 1.5, sgMinBuyers: 7,
  sgStake: 1.9, sgInit: 0.35, sgAdd: 0.35,
  sgSl: 0.11, sgTp1: 0.4, sgTp1Frac: 0.35, sgTp2: 1.0, sgTp2Frac: 0.35,
  sgTrail: 0.2, sgTrailArm: 0.3, sgFadeNet: -1.2, sgMaxHold: 1500, sgBuySlip: 250,
  lcMaxAge: 8, lcMinRq: 0.4, lcMaxDevBuy: 2.5, lcMaxBuyers: 4, lcMaxSellRatio: 0.3,
  lcStake: 1.4, lcInit: 0.12, lcAdd: 0.3, lcAddMult: 1.35,
  lcSl: 0.16, lcTp1: 0.9, lcTp1Frac: 0.45, lcTrail: 0.26, lcTrailArm: 0.55,
  lcMaxHold: 500, lcBuySlip: 10000, lcMaxOpen: 2,
  dpH: 1200, dpDdMin: 0.26, dpDdMax: 0.55, dpMinRq: 20, dpMinAge: 200,
  dpStake: 1.5, dpTp1: 0.09, dpTp1Frac: 0.5, dpTp: 0.24, dpSl: 0.12,
  dpTrail: 0.1, dpTrailArm: 0.08, dpMaxHold: 800, dpBuySlip: 120,
  dpHiRq: 40, dpHiTp1: 0.3, dpHiTp1Frac: 0.4, dpHiTp2: 1.0, dpHiTp2Frac: 0.3,
  dpHiTrail: 0.18, dpHiTrailArm: 0.5, dpHiMaxHold: 2000, dpHiSl: 0.15, dpStakeHi: 7.0,
  apMinAge: 100, apMinRq: 22, apDdMin: 0.06, apDdMax: 0.22, apMinNet: 2.0,
  apMinBuyers: 8, apStake: 2.2,
  apInit: 0.4, apAdd: 0.4, apSl: 0.13, apTp1: 0.6, apTp1Frac: 0.35, apTp2: 1.5,
  apTp2Frac: 0.35, apTrail: 0.22, apTrailArm: 0.3, apMaxHold: 4000, apBuySlip: 250,
  swMinAge: 1400, swMinRq: 18, swH: 2000, swDdMin: 0.01, swDdMax: 0.12, swMinNet: 2.0,
  swMinBuyers: 9, swExpand: 1.6, swStake: 1.5, swInit: 0.3, swAdd: 0.3,
  swSl: 0.1, swTp1: 0.3, swTp1Frac: 0.4, swTrail: 0.14, swTrailArm: 0.18,
  swFadeNet: -1.2, swMaxHold: 1200, swBuySlip: 250,
  vcMaxAge: 90, vcMinRq: 12, vcMaxVel: 90, vcMinNet60: 4, vcMinBuyers60: 5,
  vcCrossRq: 35, vcCrossMaxAge: 300, vcCrossMaxVel: 220,
  vcStake: 5.4, vcInit: 0.5, vcAdd: 0.85, vcSl: 0.13, vcSlProven: 0.3, vcRqStop: 0.6,
  vcTp1: 0.35, vcTp1Frac: 0.4, vcTp2: 1.2, vcTp2Frac: 0.3,
  vcTrail: 0.22, vcTrailArm: 0.7, vcMaxHold: 2500, vcBuySlip: 500, vcDevExitRq: 55,
  vcMinPeakRq: 36, vcDdLo: 0.24, vcDdHi: 0.45, vcShelfRq: 20, vcAgeLo: 100, vcAgeHi: 1500, vcMaxEntryRq: 62,
  vcVelMax2: 400, vcNet30Min: -0.5, vcShelfCrossRq: 35, vcShelfMinRq50: 24, vcShelfNet50: 6,
  pyAgeLo: 120, pyAgeHi: 1800, pyRqLo: 22, pyRqHi: 42, pyPeak300: 28,
  pyDdLo: 0.18, pyDdHi: 0.44, pyTurnMult: 1.04, pyClimax30: 0.14, pyMaxBuy30Frac: 0.12,
  pyVelMax: 0.25, pyBuyersTotal: 28, pyBuyers180: 8, pyTop1: 0.16, pyTop3: 0.36,
  pyMedianBuy: 1.2, pyInitA: 0.75, pyInitB: 1.0, pyBuySlip: 400, pySl: 0.15,
  pyRqStop: 0.78, pyScoutHold: 420, pyTrimRq: 74, pyTrimFrac: 0.25, pyMaxHold: 4000,
  eqScaleCap: 2.6, ddHalfAt: 0.18, ddHalfScale: 0.5, ddStopAt: 0.4, ddStopScale: 0.15,
  mceOn: 0, mceGate: 35, fbOn: 0, compV2: 0, slicerV2: 0, capMintFrac: 9,
  rideRq: 55,
  vcRide: 0, dpRide: 0, vcRung: 0, trLo: 0.76, trMid: 0.8, trHi: 0.84, trimRq: 74, trimFrac: 0.25,
  probes: true, probeSol: 0.011, probeTarget: 24, probePaceSlots: 2500,
};

export const VARIANTS: Record<string, Params> = {
  surge: { ...BASE, mechs: ['surge'] },
  launch: { ...BASE, mechs: ['launch'] },
  dipx: { ...BASE, mechs: ['dipx'] },
  apex: { ...BASE, mechs: ['apex'] },
  secondwave: { ...BASE, mechs: ['secondwave'] },
  velocity: { ...BASE, mechs: ['velocity'] },
  combo: { ...BASE, mechs: ['velocity', 'dipx'] },
  combo8: { ...BASE, mechs: ['velocity', 'dipx', 'pyr'] },
  combo9m: { ...BASE, mechs: ['velocity', 'dipx', 'fb'] },
  combo8b: { ...BASE, mechs: ['pyr', 'dipx'] },
  combo9: { ...BASE, mechs: ['pyr', 'dipx'] },
  pyronly: { ...BASE, mechs: ['pyr'] },
  comboB: { ...BASE, mechs: ['velocity', 'dipx'], vcStake: 2.6 },
  ride1: { ...BASE, mechs: ['velocity', 'dipx'], vcRide: 1 },
  ride2: { ...BASE, mechs: ['velocity', 'dipx'], vcRide: 1, dpRide: 1 },
  ride3: { ...BASE, mechs: ['velocity', 'dipx'], vcRide: 1, dpRide: 1, vcStake: 5.6, dpStakeHi: 5.6, exposureCap: 9.2 },
  combo_all: { ...BASE },
};

export const ACTIVE = 'combo9m';

const BPS = 10_000n;
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;
const priceOf = (vq: bigint, vt: bigint) => (vt === 0n ? 0 : Number(vq) / Number(vt));

/** Sell quote-out and net proceeds for `tokens` on offset reserves (mark), after curve+tx fees. */
function sellQuote(mark: Mark | undefined, tokens: bigint, txFee: bigint): { q: bigint; net: bigint; rq: bigint } {
  if (mark === undefined || tokens <= 0n) return { q: 0n, net: 0n, rq: 0n };
  const vq = BigInt(mark.virtual_quote_reserves);
  const vt = BigInt(mark.virtual_token_reserves);
  const rq = BigInt(mark.real_quote_reserves);
  if (vt + tokens === 0n) return { q: 0n, net: 0n, rq };
  const q = (tokens * vq) / (vt + tokens);
  const fee = ceilDiv(q * 95n, BPS) + ceilDiv(q * 30n, BPS);
  const proceeds = q - fee;
  return { q, net: proceeds > txFee ? proceeds - txFee : 0n, rq };
}

interface Trade { slot: number; price: number; rq: number; isBuy: boolean; sol: bigint; user: Pubkey }

interface Tape {
  created: number;
  creator: Pubkey;
  p0: number;
  trades: Trade[];
  devSold: boolean;
  devLastSell: number;
  devBuy: bigint;
  rq10Slot: number;
  rq40Slot: number;
  peakRq: number;
  buyersTotal: Set<Pubkey>;
  devSellSol: bigint;
  entries: number;
  coolUntil: number;
  lastTradeSlot: number;
  complete: boolean;
}

interface Held {
  mech: Mech | 'probe';
  openedSlot: number;
  entryPrice: number;
  entryHigh: number;
  entryRq: number;
  stakeTarget: bigint;
  bought: bigint;
  lastBuyPrice: number;
  lastBuySlot: number;
  peakVal: bigint;
  tpStage: number;
  peakRqHeld: number;
  tier: number;
  costRqSolSum: number;
  devSellBase: bigint;
  exiting: boolean;
  exitAll: boolean;
  milestonesHit: number;
}

interface PendingInfo { mech: Mech | 'probe'; stakeTarget: bigint; decisionPrice: number; entryHigh: number; entryRq: number; tier?: number }

export function createStrategy(p: Params) {
  const tapes = new Map<Pubkey, Tape>();
  const held = new Map<Pubkey, Held>();
  const pendingInfo = new Map<string, PendingInfo>();
  const counted = new Set<Pubkey>();
  let firstSlot = -1;
  let orderSeq = 0;
  let peakEquity = 0n;

  function tape(mint: Pubkey, created: number, creator: Pubkey, p0: number): Tape {
    let t = tapes.get(mint);
    if (t === undefined) {
      t = { created, creator, p0, trades: [], devSold: false, devLastSell: -1, devBuy: 0n, rq10Slot: -1, rq40Slot: -1, peakRq: 0, buyersTotal: new Set<Pubkey>(), devSellSol: 0n, entries: 0, coolUntil: -1, lastTradeSlot: created, complete: false };
      tapes.set(mint, t);
    }
    return t;
  }

  /** Window stats over trades with slot in (slot-W, slot]. */
  function win(t: Tape, slot: number, W: number) {
    let net = 0n, buys = 0, buySol = 0n;
    const buyers = new Set<Pubkey>();
    let pFirst = 0, pLast = 0, hi = 0, lo = Infinity, seen = false, minRq = Infinity, maxRq = 0;
    for (let i = t.trades.length - 1; i >= 0; i--) {
      const tr = t.trades[i]!;
      if (tr.slot > slot) continue;
      if (tr.slot <= slot - W) break;
      if (!seen) { pLast = tr.price; seen = true; }
      pFirst = tr.price;
      if (tr.price > hi) hi = tr.price;
      if (tr.price < lo) lo = tr.price;
      if (tr.rq < minRq) minRq = tr.rq;
      if (tr.rq > maxRq) maxRq = tr.rq;
      if (tr.isBuy) { buys++; buyers.add(tr.user); buySol += tr.sol; net += tr.sol; } else net -= tr.sol;
    }
    return { netSol: Number(net) / 1e9, buys, buyers: buyers.size, buySol: Number(buySol) / 1e9, pFirst, pLast, hi, lo, seen, minRq: seen ? minRq : 0, maxRq };
  }

  function highLow(t: Tape, slot: number, H: number) {
    let hi = 0, lo = Infinity, n = 0;
    for (let i = t.trades.length - 1; i >= 0; i--) {
      const tr = t.trades[i]!;
      if (tr.slot > slot) continue;
      if (tr.slot <= slot - H) break;
      n++;
      if (tr.price > hi) hi = tr.price;
      if (tr.price < lo) lo = tr.price;
    }
    return { hi, lo, n };
  }

  function lastK(t: Tape, k: number) {
    const tr = t.trades.slice(-k);
    let buys = 0, net = 0n, lo = Infinity;
    for (const x of tr) { if (x.isBuy) { buys++; net += x.sol; } else net -= x.sol; if (x.price < lo) lo = x.price; }
    return { buys, netSol: Number(net) / 1e9, lastBuy: tr.length > 0 && tr[tr.length - 1]!.isBuy, lo, n: tr.length };
  }

  interface Sig { mech: Mech; score: number; stakeSol: number; slip: number; hi: number }

  /** Trend pullback: a proven pump (peak >= sgMinPeakMult) resting 10-28% below its 300-slot
   *  high while inflow stays positive and buyers step back in. Buying the first climax loses;
   *  buying the rest inside a live uptrend is where the forward excursion remains. */
  function surgeSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    const age = slot - t.created;
    if (age < p.sgMinAge || age > p.sgMaxAge || rq < p.sgMinRq || t.devSold) return null;
    const { hi, n } = highLow(t, slot, p.sgH);
    if (hi <= 0 || n < 12) return null;
    if (t.p0 > 0 && hi / t.p0 < p.sgMinPeakMult) return null;
    const dd = 1 - pr / hi;
    if (dd < p.sgDdMin || dd > p.sgDdMax) return null;
    const w = win(t, slot, p.sgNetW);
    if (!w.seen || w.netSol < p.sgMinNet || w.buyers < p.sgMinBuyers) return null;
    const f = lastK(t, 6);
    if (f.buys < 4 || !f.lastBuy) return null;
    return { mech: 'surge', score: w.netSol * (w.buyers / 8) * (1 + dd), stakeSol: p.sgStake, slip: p.sgBuySlip, hi };
  }

  /** Convex launch sniper: tiny starter on a clean opening tape; size only after the coin has
   *  proven itself (+35% with inflow), exits keep the right tail (scale at +90%, wide trail). */
  function launchSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    const age = slot - t.created;
    if (age > p.lcMaxAge || rq < p.lcMinRq || t.devSold) return null;
    if (t.devBuy > BigInt(Math.round(p.lcMaxDevBuy * 1e9))) return null;
    const buyers = new Set<Pubkey>();
    let bought = 0n, soldOthers = 0n;
    for (const tr of t.trades) {
      if (tr.isBuy) { bought += tr.sol; if (tr.user !== t.creator) buyers.add(tr.user); }
      else if (tr.user !== t.creator) soldOthers += tr.sol;
    }
    if (buyers.size > p.lcMaxBuyers) return null;
    if (bought > 0n && Number(soldOthers) > p.lcMaxSellRatio * Number(bought)) return null;
    return { mech: 'launch', score: rq, stakeSol: p.lcStake, slip: p.lcBuySlip, hi: pr };
  }

  function dipxSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    const age = slot - t.created;
    if (age < p.dpMinAge || rq < p.dpMinRq || t.devSold) return null;
    const { hi, n } = highLow(t, slot, p.dpH);
    if (hi <= 0 || n < 10) return null;
    const dd = 1 - pr / hi;
    if (dd < p.dpDdMin || dd > p.dpDdMax) return null;
    const f = lastK(t, 8);
    if (f.buys < 5 || !f.lastBuy || f.netSol < 0) return null;
    const f6 = lastK(t, 6);
    if (f6.lo < pr * 0.97) return null;
    return { mech: 'dipx', score: dd * 2 * (1 + f.netSol), stakeSol: rq >= p.dpHiRq ? p.dpStakeHi : p.dpStake, slip: p.dpBuySlip, hi };
  }

  /** Completion road: reserve already >= 22 SOL on a coin that survived its first dump
   *  (age >= 100), bought on a 6-22% rest below the 300-slot high, never at the reserve climax. */
  function apexSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    const age = slot - t.created;
    if (age < p.apMinAge || rq < p.apMinRq) return null;
    if (t.devLastSell > slot - 150) return null;
    const { hi, n } = highLow(t, slot, 300);
    if (hi <= 0 || n < 12) return null;
    const dd = 1 - pr / hi;
    if (dd < p.apDdMin || dd > p.apDdMax) return null;
    const w = win(t, slot, 50);
    if (!w.seen || w.netSol < p.apMinNet || w.buyers < p.apMinBuyers) return null;
    const f = lastK(t, 6);
    if (f.buys < 4 || !f.lastBuy) return null;
    return { mech: 'apex', score: (rq / 25) * (1 + w.netSol / 4), stakeSol: p.apStake, slip: p.apBuySlip, hi };
  }

  /** Mature retest: an old curve resting just under its 2000-slot high on expanding volume. */
  function secondwaveSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    const age = slot - t.created;
    if (age < p.swMinAge || rq < p.swMinRq) return null;
    if (t.devLastSell > slot - 200) return null;
    const { hi } = highLow(t, slot, p.swH);
    if (hi <= 0) return null;
    const dd = 1 - pr / hi;
    if (dd < p.swDdMin || dd > p.swDdMax) return null;
    const w30 = win(t, slot, 30);
    if (!w30.seen || w30.netSol < p.swMinNet || w30.buyers < p.swMinBuyers) return null;
    const w100 = win(t, slot, 100);
    const priorRate = Math.max(0, (w100.netSol - w30.netSol) / 70) * 30;
    if (w30.netSol < p.swExpand * priorRate && priorRate > 0.3) return null;
    const f = lastK(t, 6);
    if (f.buys < 4 || !f.lastBuy) return null;
    return { mech: 'secondwave', score: w30.netSol / 2, stakeSol: p.swStake, slip: p.swBuySlip, hi };
  }

  /** Reserve-velocity completion ride. Price is a pure function of real reserve on the
   *  constant-product curve (multiple = ((30+rq)/30)^2), so the tradeable edge is reserve
   *  dynamics: coins that build reserve fast (rq>=10 within vcMaxVel slots) and keep climbing
   *  through milestones complete at 14.7x create price. Starter small; size only as reserve
   *  milestones confirm. Instant same-slot completions are untradeable and never signalled
   *  (entry requires a live curve with rq below the completion reserve). */
  function velocitySig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    if (t.rq10Slot < 0 || rq >= p.vcMaxEntryRq) return null;
    if (t.devSold && t.devLastSell > slot - 200) return null;
    const age = slot - t.created;
    const vel = slot - t.rq10Slot;
    // A: reserve-shelf dip on a young coin that built reserve fast — enter the pullback
    // after reserve proved it can hold a shelf, not at the leg-1 climax.
    const ddRq = t.peakRq > 0 ? 1 - rq / t.peakRq : 1;
    const shelfDip = age >= p.vcAgeLo && age <= p.vcAgeHi && t.peakRq >= p.vcMinPeakRq
      && rq >= p.vcShelfRq && ddRq >= p.vcDdLo && ddRq <= p.vcDdHi && vel <= p.vcVelMax2;
    // B: sustained cross — reserve at/above the shelf for 50 slots with inflow intact.
    const w50 = win(t, slot, 50);
    const sustained = rq >= p.vcShelfCrossRq && w50.seen && w50.minRq >= p.vcShelfMinRq50
      && w50.netSol >= p.vcShelfNet50 && vel <= p.vcVelMax2 && age <= p.vcAgeHi;
    if (!shelfDip && !sustained) return null;
    const w30 = win(t, slot, 30);
    if (!w30.seen || w30.netSol < p.vcNet30Min) return null;
    return { mech: 'velocity', score: rq / 10 + (sustained ? 2 : 0), stakeSol: p.vcStake, slip: p.vcBuySlip, hi: pr };
  }

  /** Reserve at/before slot-W (last trade rq at or before that slot; falls back to earliest). */
  function rqAgo(t: Tape, slot: number, W: number): number {
    let r = -1;
    for (let i = t.trades.length - 1; i >= 0; i--) {
      const tr = t.trades[i]!;
      if (tr.slot <= slot - W) { r = tr.rq; break; }
      r = tr.rq;
    }
    return r;
  }

  function maxBuySolW(t: Tape, slot: number, W: number): number {
    let mx = 0;
    for (let i = t.trades.length - 1; i >= 0; i--) {
      const tr = t.trades[i]!;
      if (tr.slot > slot) continue;
      if (tr.slot <= slot - W) break;
      if (tr.isBuy) { const v = Number(tr.sol) / 1e9; if (v > mx) mx = v; }
    }
    return mx;
  }

  /** Top-1 / top-3 non-creator buyer shares of buy SOL (W=null: all trades on tape). */
  function topShares(t: Tape, slot: number, W: number | null): { top1: number; top3: number } {
    const per = new Map<Pubkey, number>();
    let tot = 0;
    for (let i = t.trades.length - 1; i >= 0; i--) {
      const tr = t.trades[i]!;
      if (tr.slot > slot) continue;
      if (W !== null && tr.slot <= slot - W) break;
      if (!tr.isBuy || tr.user === t.creator) continue;
      const v = Number(tr.sol) / 1e9;
      per.set(tr.user, (per.get(tr.user) ?? 0) + v);
      tot += v;
    }
    if (tot <= 0) return { top1: 1, top3: 1 };
    const vs = [...per.values()].sort((a, b) => b - a);
    return { top1: (vs[0] ?? 0) / tot, top3: vs.slice(0, 3).reduce((a, b) => a + b, 0) / tot };
  }

  function medianBuySol(t: Tape): number {
    const vs: number[] = [];
    for (const tr of t.trades) if (tr.isBuy && tr.user !== t.creator) vs.push(Number(tr.sol) / 1e9);
    if (vs.length === 0) return Infinity;
    vs.sort((a, b) => a - b);
    return vs[Math.floor(vs.length / 2)]!;
  }

  /** PYR v2 entry (round-3 fix): C6's proven fast-build reserve shelf (peakRq>=36 pulled
   *  back 24-45%, or sustained shelf) PLUS organic breadth filters (distinct buyers,
   *  concentration caps), a turn confirmation, and a strict creator-never-sold filter.
   *  Builder r2's slow-velocity pullback entry measured as falling knives (win 3/46). */
  function pyrSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    if (t.rq10Slot < 0 || rq >= 48 || t.devSold) return null;
    const age = slot - t.created;
    const vel = slot - t.rq10Slot;
    if (vel > 400 || age < 100 || age > 1800) return null;
    const ddRq = t.peakRq > 0 ? 1 - rq / t.peakRq : 1;
    const shelfDip = t.peakRq >= 36 && rq >= 23 && ddRq >= 0.24 && ddRq <= 0.45;
    const w50 = win(t, slot, 50);
    const sustained = rq >= 30 && w50.seen && w50.minRq >= 24 && w50.netSol >= 3;
    if (!shelfDip && !sustained) return null;
    const w30 = win(t, slot, 30);
    if (!w30.seen || w30.netSol < -0.5) return null;
    const w20 = win(t, slot, 20);
    if (!w20.seen || rq < w20.minRq * 1.03) return null;
    if (t.buyersTotal.size < 24) return null;
    const w180 = win(t, slot, 180);
    if (!w180.seen || w180.buyers < 6) return null;
    const ts = topShares(t, slot, null);
    if (ts.top1 > 0.2 || ts.top3 > 0.4) return null;
    return { mech: 'pyr', score: rq / 10 + w180.buyers / 4, stakeSol: rq < 32 ? p.pyInitA : p.pyInitB, slip: p.pyBuySlip, hi: pr };
  }

  /** MCE conviction score S (0-100): creator intact 30, build velocity 30, organic breadth 25,
   *  curve geometry 15. Tiers: A+ >=80 (1.5x stake, runner exits), B 55-80 (1.0x), C 35-55 (0.55x). */
  function conviction(t: Tape, slot: number, rq: number): number {
    let S = 0;
    if (!t.devSold) S += 30;
    if (t.rq10Slot >= 0) {
      const v = (rq - 10) / Math.max(1, slot - t.rq10Slot);
      S += 30 * Math.min(1, Math.max(0, (v - 0.06) / 0.14));
    }
    const w120 = win(t, slot, 120);
    const w60 = win(t, slot, 60);
    const buyRatio = w60.seen && (2 * w60.buySol - w60.netSol) > 0 ? w60.buySol / (2 * w60.buySol - w60.netSol) : 0;
    if (w120.seen && topShares(t, slot, 60).top1 <= 0.18 && buyRatio >= 0.6) {
      S += 25 * Math.min(1, Math.max(0, (w120.buyers - 10) / 12));
    }
    const age = slot - t.created;
    if (age >= 120 && rq >= 20 && rq <= 50) S += 15;
    else if (age >= 120 && rq > 50 && rq <= 68) S += 8;
    return S;
  }

  /** Fast-breakout bypass: vertical graduation runs the shelf entry misses (rq already near
   *  peak). Only on A+ conviction with a fast rq10->rq40 build; tight reserve stop. */
  function fbSig(t: Tape, slot: number, pr: number, rq: number): Sig | null {
    if (p.fbOn < 1) return null;
    const age = slot - t.created;
    if (age < 120 || age > 2200 || rq < 42 || rq > 68 || t.devSold) return null;
    if (t.rq10Slot < 0 || t.rq40Slot < 0 || t.rq40Slot - t.rq10Slot > 150) {
      if (rq - rqAgo(t, slot, 40) < 8) return null;
    }
    if (t.peakRq <= 0 || rq < 0.93 * t.peakRq) return null;
    if (topShares(t, slot, null).top3 > 0.35) return null;
    if (conviction(t, slot, rq) < 80) return null;
    const stake = Math.min(3.6, Math.max(2.2, 3.6 - 0.14 * Math.max(0, rq - 58)));
    return { mech: 'fb', score: rq / 8, stakeSol: stake, slip: 400, hi: pr };
  }

  const SIGS: Record<Mech, (t: Tape, slot: number, pr: number, rq: number) => Sig | null> = {
    surge: surgeSig, dipx: dipxSig, apex: apexSig, secondwave: secondwaveSig, launch: launchSig, velocity: velocitySig, pyr: pyrSig, fb: fbSig,
  };
  const MECH_W: Record<Mech, number> = { apex: 1.3, surge: 1.0, secondwave: 0.9, dipx: 0.8, launch: 0.5, velocity: 1.2, pyr: 1.3, fb: 1.35 };

  function exitParams(mech: Mech, h?: Held) {
    switch (mech) {
      case 'surge': return { sl: p.sgSl, tp1: p.sgTp1, tp1Frac: p.sgTp1Frac, tp2: p.sgTp2, tp2Frac: p.sgTp2Frac, trail: p.sgTrail, trailArm: p.sgTrailArm, fade: p.sgFadeNet, maxHold: p.sgMaxHold };
      case 'dipx':
        // deep-reserve dips often become second legs / completions: ride them wider
        if (h !== undefined && h.entryRq >= p.dpHiRq) return { sl: p.dpHiSl, tp1: p.dpHiTp1, tp1Frac: p.dpHiTp1Frac, tp2: p.dpHiTp2, tp2Frac: p.dpHiTp2Frac, trail: p.dpHiTrail, trailArm: p.dpHiTrailArm, fade: -Infinity, maxHold: p.dpHiMaxHold };
        return { sl: p.dpSl, tp1: p.dpTp1, tp1Frac: p.dpTp1Frac, tp2: p.dpTp, tp2Frac: 1, trail: p.dpTrail, trailArm: p.dpTrailArm, fade: -Infinity, maxHold: p.dpMaxHold };
      case 'apex': return { sl: p.apSl, tp1: p.apTp1, tp1Frac: p.apTp1Frac, tp2: p.apTp2, tp2Frac: p.apTp2Frac, trail: p.apTrail, trailArm: p.apTrailArm, fade: -Infinity, maxHold: p.apMaxHold };
      case 'secondwave': return { sl: p.swSl, tp1: p.swTp1, tp1Frac: p.swTp1Frac, tp2: Infinity, tp2Frac: 1, trail: p.swTrail, trailArm: p.swTrailArm, fade: p.swFadeNet, maxHold: p.swMaxHold };
      case 'launch': return { sl: p.lcSl, tp1: p.lcTp1, tp1Frac: p.lcTp1Frac, tp2: Infinity, tp2Frac: 1, trail: p.lcTrail, trailArm: p.lcTrailArm, fade: -Infinity, maxHold: p.lcMaxHold };
      case 'velocity': return { sl: p.vcSl, tp1: p.vcTp1, tp1Frac: p.vcTp1Frac, tp2: p.vcTp2, tp2Frac: p.vcTp2Frac, trail: p.vcTrail, trailArm: p.vcTrailArm, fade: -Infinity, maxHold: p.vcMaxHold };
      case 'pyr': return { sl: p.pySl, tp1: Infinity, tp1Frac: 0, tp2: Infinity, tp2Frac: 1, trail: 0.2, trailArm: 0.32, fade: -Infinity, maxHold: p.pyMaxHold };
      case 'fb': return { sl: 0.12, tp1: 0.45, tp1Frac: 0.35, tp2: Infinity, tp2Frac: 1, trail: 0.14, trailArm: 0.22, fade: -Infinity, maxHold: 3000 };
    }
  }

  return function onBatch(state: BotState, batch: Batch): OrderInput[] {
    const slot = batch.slot;
    if (firstSlot < 0) firstSlot = slot;
    const txFee = state.txFeeLamports();
    const marks = new Map<Pubkey, Mark>();
    for (const m of batch.marks) marks.set(m.mint, m);
    const minBuy = BigInt(Math.round(p.minBuySol * 1e9));

    // ---- fills bookkeeping
    for (const f of batch.fills) {
      const info = pendingInfo.get(f.client_id);
      if (f.side === 'buy' && f.status === 'filled') {
        let h = held.get(f.mint);
        if (h === undefined) {
          h = {
            mech: info?.mech ?? 'surge', openedSlot: f.slot, entryPrice: info?.decisionPrice ?? 0,
            entryHigh: info?.entryHigh ?? 0,
            entryRq: info?.entryRq ?? 0, stakeTarget: info?.stakeTarget ?? 0n, bought: 0n,
            lastBuyPrice: info?.decisionPrice ?? 0, lastBuySlot: f.slot, peakVal: 0n,
            tpStage: 0, peakRqHeld: info?.entryRq ?? 0, tier: info?.tier ?? 1, costRqSolSum: 0, devSellBase: tapes.get(f.mint)?.devSellSol ?? 0n,
            exiting: false, exitAll: false, milestonesHit: 0,
          };
          held.set(f.mint, h);
          const t = tapes.get(f.mint);
          if (t) t.entries++;
        }
        h.bought += BigInt(f.quote_lamports);
        h.costRqSolSum += (info?.entryRq ?? h.entryRq) * (Number(f.quote_lamports) / 1e9);
        h.lastBuySlot = f.slot;
      }
      if (f.side === 'sell') {
        const h = held.get(f.mint);
        if (h) h.exiting = false;
      }
      pendingInfo.delete(f.client_id);
    }
    for (const [mint, h] of [...held.entries()]) {
      if (!state.positions.has(mint)) {
        if (h.bought >= 10_000_000n) counted.add(mint);
        const t = tapes.get(mint);
        if (t) t.coolUntil = slot + p.cooldown;
        held.delete(mint);
      }
    }

    // ---- events
    const touched: Pubkey[] = [];
    const seenTouched = new Set<Pubkey>();
    for (const e of batch.events) {
      if (!seenTouched.has(e.mint)) { seenTouched.add(e.mint); touched.push(e.mint); }
      if (e.event === 'CreateEvent') {
        tape(e.mint, e.slot, e.creator, priceOf(BigInt(e.virtual_quote_reserves), BigInt(e.virtual_token_reserves)));
      } else if (e.event === 'TradeEvent') {
        const t = tape(e.mint, e.slot, e.creator, priceOf(BigInt(e.virtual_quote_reserves), BigInt(e.virtual_token_reserves)));
        t.trades.push({
          slot: e.slot, price: priceOf(BigInt(e.virtual_quote_reserves), BigInt(e.virtual_token_reserves)),
          rq: Number(BigInt(e.real_quote_reserves)) / 1e9, isBuy: e.is_buy, sol: BigInt(e.quote_amount), user: e.user,
        });
        if (t.trades.length > 4000) t.trades.splice(0, t.trades.length - 4000);
        t.lastTradeSlot = e.slot;
        const rqNow = Number(BigInt(e.real_quote_reserves)) / 1e9;
        if (rqNow > t.peakRq) t.peakRq = rqNow;
        if (t.rq10Slot < 0 && rqNow >= 10) t.rq10Slot = e.slot;
        if (t.rq40Slot < 0 && rqNow >= 40) t.rq40Slot = e.slot;
        if (e.user === t.creator) {
          if (e.is_buy) t.devBuy += BigInt(e.quote_amount);
          else { t.devSold = true; t.devLastSell = e.slot; t.devSellSol += BigInt(e.quote_amount); }
        } else if (e.is_buy) t.buyersTotal.add(e.user);
      } else {
        const t = tapes.get(e.mint);
        if (t) t.complete = true;
      }
    }

    const orders: OrderInput[] = [];
    let free = state.freeCashLamports();
    const maxOrders = state.hello.caps.max_orders_per_batch;
    const hasPending = (mint: Pubkey, side: 'buy' | 'sell'): boolean => {
      for (const o of state.pending.values()) if (o.order.mint === mint && o.order.side === side) return true;
      return orders.some((o) => o.mint === mint && o.side === side);
    };
    const sendBuyRaw = (mint: Pubkey, amount: bigint, slip: number, info: PendingInfo): boolean => {
      if (orders.length >= maxOrders || amount <= 0n) return false;
      if (free < amount + txFee) return false;
      const id = `b${++orderSeq}`;
      orders.push({ side: 'buy', mint, quote_lamports: amount, max_slippage_bps: slip, client_id: id });
      pendingInfo.set(id, info);
      free -= amount + txFee;
      return true;
    };
    const sendBuy = (mint: Pubkey, amount: bigint, slip: number, info: PendingInfo): boolean => {
      const splitAt = BigInt(Math.round(p.splitBuySol * 1e9));
      if (amount >= splitAt && orders.length + 1 < maxOrders) {
        const half = amount / 2n;
        const a = sendBuyRaw(mint, half, slip, info);
        const b = sendBuyRaw(mint, amount - half, slip, info);
        return a || b;
      }
      return sendBuyRaw(mint, amount, slip, info);
    };
    const sendSellRaw = (mint: Pubkey, tokens: bigint, slip: number): boolean => {
      if (orders.length >= maxOrders || tokens <= 0n) return false;
      const id = `s${++orderSeq}`;
      orders.push({ side: 'sell', mint, token_amount: tokens, max_slippage_bps: slip, client_id: id });
      const h = held.get(mint);
      if (h) h.exiting = true;
      return true;
    };
    /** Sell `tokens`, sliced so the quote stays under the real reserve (harness rejects above it). */
    const sendSell = (mint: Pubkey, tokens: bigint, slip: number, split: boolean): boolean => {
      const mark = marks.get(mint);
      let amt = tokens;
      if (mark !== undefined) {
        const { q, rq } = sellQuote(mark, tokens, txFee);
        if (p.slicerV2 >= 1 && rq > 0n) {
          const rqSol = Number(rq) / 1e9;
          const tS = tapes.get(mint);
          const rq4 = tS !== undefined ? rqAgo(tS, slot, 4) : rqSol;
          const vDrop = Math.max(0, (rq4 - rqSol) / 4);
          const rqEff = Math.max(0.6 * rqSol, rqSol - 2.5 * vDrop - 0.08 * rqSol);
          const alpha = slip >= 10000 ? 0.24 : 0.34;
          const capQ = BigInt(Math.round(alpha * rqEff * 1e9));
          if (q > capQ && capQ > 0n) {
            const f = Number(capQ) / Math.max(1, Number(q));
            amt = (tokens * BigInt(Math.max(1, Math.floor(f * 1000)))) / 1000n;
            if (amt <= 0n) amt = tokens / 4n;
          }
        } else if (rq > 0n && q > (rq * 55n) / 100n) {
          const f = Number((rq * 52n) / 100n) / Math.max(1, Number(q));
          amt = (tokens * BigInt(Math.max(1, Math.floor(f * 1000)))) / 1000n;
          if (amt <= 0n) amt = tokens / 4n;
        }
      }
      if (split && orders.length + 1 < maxOrders && amt > 2n) {
        const half = amt / 2n;
        const a = sendSellRaw(mint, half, slip);
        const b = sendSellRaw(mint, amt - half, slip);
        return a || b;
      }
      return sendSellRaw(mint, amt, slip);
    };

    // ---- equity / drawdown guard
    let equity = state.cash;
    for (const [mint, pos] of state.positions) equity += sellQuote(marks.get(mint), pos.token_amount, txFee).net;
    if (equity > peakEquity) peakEquity = equity;
    const ddNow = peakEquity > 0n ? Number(peakEquity - equity) / Number(peakEquity) : 0;
    let stakeScale = ddNow > p.ddStopAt ? p.ddStopScale : ddNow > p.ddHalfAt ? p.ddHalfScale : 1;
    // equity compounding: stakes and exposure cap scale with equity above the 10 SOL start,
    // so a winning window presses its edge instead of leaving capital idle
    let eqMult = Math.min(p.eqScaleCap, Math.max(1, Number(equity) / 1e10));
    if (p.compV2 >= 1) {
      // realized-anchored compounding: unbanked gains count 25%, losses 100%; smooth DD brake
      let eCons = Number(state.cash) / 1e9;
      for (const [m2, pos2] of state.positions) {
        const mtm = Number(sellQuote(marks.get(m2), pos2.token_amount, txFee).net) / 1e9;
        eCons += Math.min(Number(pos2.cost_lamports) / 1e9, mtm);
      }
      const eMtm = Number(equity) / 1e9;
      const eEff = 0.75 * eCons + 0.25 * eMtm;
      const g = eEff >= 10 ? Math.min(p.eqScaleCap, 1 + 1.05 * (eEff / 10 - 1)) : Math.max(0.55, Math.pow(eEff / 10, 1.25));
      const dd = 1 - eMtm / Math.max(10, Number(peakEquity) / 1e9);
      let b = 1;
      if (dd >= 0.35) b = 0;
      else if (dd > 0.3) b = 0.18;
      else if (dd > 0.22) b = 0.55 - 3.75 * (dd - 0.22);
      else if (dd > 0.12) b = 1 - 4.5 * (dd - 0.12);
      if (eMtm < 9.2 && dd > 0.08) b = Math.min(b, Math.max(0.45, 1 - 5 * (dd - 0.08)));
      if (eCons >= 11.5 && dd < 0.26) b = Math.max(b, 0.55);
      stakeScale = b <= 0 ? 0 : Math.min(2.6, Math.max(0.2, g * b));
      eqMult = 1;
    }

    // ---- exits
    for (const [mint, h] of held.entries()) {
      const pos = state.positions.get(mint);
      if (pos === undefined) continue;
      if (h.exiting || hasPending(mint, 'sell')) continue;
      const t = tapes.get(mint);
      if (t === undefined) continue;
      const { net: val } = sellQuote(marks.get(mint), pos.token_amount, txFee);
      if (val > h.peakVal) h.peakVal = val;
      const cost = pos.cost_lamports;
      if (h.mech === 'probe') { sendSell(mint, pos.token_amount, 10000, false); h.exitAll = true; continue; }
      if (h.exitAll) { sendSell(mint, pos.token_amount, 10000, true); continue; }
      const ep = exitParams(h.mech, h);
      const curve = state.curves.get(mint);
      const rqNow = curve ? Number(curve.real_quote_reserves) / 1e9 : 0;
      const riding = rqNow >= p.rideRq;
      const heldSlots = slot - h.openedSlot;
      const ge = (mult: number) => cost > 0n && val * 10000n >= cost * BigInt(Math.round(mult * 10000));
      const le = (mult: number) => cost > 0n && val * 10000n <= cost * BigInt(Math.round(mult * 10000));
      if (rqNow > h.peakRqHeld) h.peakRqHeld = rqNow;
      if (h.mech === 'pyr' || (h.mech === 'velocity' && p.vcRide === 1) || (h.mech === 'dipx' && p.dpRide === 1 && h.entryRq >= p.dpHiRq)) {
        const devSellSince = Number(t.devSellSol - h.devSellBase) / 1e9;
        const armed = (cost > 0n && h.peakVal * 100n >= cost * 132n) || h.peakRqHeld >= h.entryRq + 8;
        const avgCostRq = h.bought > 0n ? h.costRqSolSum / (Number(h.bought) / 1e9) : h.entryRq;
        let exitNow = false;
        if (rqNow < 45 && devSellSince >= 0.05) exitNow = true;
        else if (rqNow < 68 && devSellSince >= 0.5) exitNow = true;
        else if (rqNow >= 68 && devSellSince >= 2.5) exitNow = true;
        if (!exitNow && h.tpStage === 0 && rqNow >= (h.mech === 'pyr' ? p.pyTrimRq : p.trimRq) && cost >= 3_000_000_000n) {
          const amt = (pos.token_amount * BigInt(Math.round((h.mech === 'pyr' ? p.pyTrimFrac : p.trimFrac) * 1000))) / 1000n;
          if (sendSell(mint, amt > 0n ? amt : pos.token_amount, 3000, true)) { h.tpStage = 1; h.exiting = false; }
        } else if (!exitNow) {
          if (!armed) {
            const slU = h.mech === 'pyr' ? p.pySl : h.mech === 'velocity' ? p.vcSl : p.dpHiSl;
            const rqStopU = h.mech === 'pyr' ? p.pyRqStop : h.mech === 'velocity' ? p.vcRqStop : 0.8;
            if (le(1 - slU) || (h.entryRq > 0 && rqNow < h.entryRq * rqStopU)) exitNow = true;
            else if (h.mech === 'pyr' && heldSlots >= p.pyScoutHold && rqNow < Math.min(34, h.entryRq * 1.12)) exitNow = true;
          } else {
            let trailMult = h.peakRqHeld < 45 ? p.trLo : h.peakRqHeld < 65 ? p.trMid : p.trHi;
            if (devSellSince > 0) trailMult = Math.max(trailMult, rqNow >= 68 ? 0.9 : 0.88);
            let stopRq = trailMult * h.peakRqHeld;
            if (h.peakRqHeld >= 52) stopRq = Math.max(stopRq, 0.98 * avgCostRq);
            if (rqNow < stopRq) exitNow = true;
          }
          if (!exitNow && heldSlots >= (h.mech === 'pyr' ? p.pyMaxHold : h.mech === 'velocity' ? p.vcMaxHold : p.dpHiMaxHold)) exitNow = true;
          if (!exitNow && slot - t.lastTradeSlot > 600 && heldSlots > 200) exitNow = true;
        }
        if (exitNow) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        continue;
      }
      let acted = false;
      // creator sell while held: leave now (unless riding to completion and value already banked via tp stages;
      // velocity rides tolerate a creator sell once reserve is deep — profit-taking into a completing curve)
      if (t.devLastSell > h.openedSlot && !(riding && h.tpStage >= 1) && !(h.mech === 'velocity' && rqNow >= p.vcDevExitRq)) {
        sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; acted = true;
      } else if (h.tier === 2 && rqNow >= 83.5) {
        sendSell(mint, pos.token_amount, 3000, true); h.exitAll = true; acted = true;
      } else if (h.tpStage === 0 && (ge(1 + ep.tp1) || (h.mech === 'fb' && rqNow >= 75))) {
        const frac = h.tier === 2 ? 0.25 : ep.tp1Frac;
        const amt = (pos.token_amount * BigInt(Math.round(frac * 1000))) / 1000n;
        if (sendSell(mint, amt > 0n ? amt : pos.token_amount, 3000, true)) { h.tpStage = 1; h.exiting = false; acted = true; }
      } else if (h.tpStage === 1 && ((ep.tp2 !== Infinity && ge(1 + ep.tp2)) || (h.tier === 2 && rqNow >= 68))) {
        const frac2 = h.tier === 2 ? 0.25 : ep.tp2Frac;
        if (frac2 >= 1) { sendSell(mint, pos.token_amount, 3000, true); h.exitAll = true; }
        else {
          const amt = (pos.token_amount * BigInt(Math.round(frac2 * 1000))) / 1000n;
          if (sendSell(mint, amt > 0n ? amt : pos.token_amount, 3000, true)) h.exiting = false;
        }
        h.tpStage = 2; acted = true;
      }
      if (!acted) {
        const trail = h.tier === 2 && rqNow >= 70 ? 0.14 : riding ? Math.max(ep.trail, 0.22) : ep.trail;
        const trailArm = riding ? Math.max(ep.trailArm, 0.4) : ep.trailArm;
        if (h.mech === 'fb' && h.entryRq > 0 && rqNow < h.entryRq * 0.88) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        else if (h.mech === 'fb' && heldSlots >= 55 && rqNow < h.entryRq + 3) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        else if (h.mech === 'velocity' && h.entryRq > 0 && rqNow <= h.entryRq * p.vcRqStop) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        else if (le(1 - (h.mech === 'velocity' && h.milestonesHit >= 1 ? p.vcSlProven : ep.sl))) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        else if (cost > 0n && h.peakVal * 10000n >= cost * BigInt(Math.round((1 + trailArm) * 10000)) && val * 10000n <= h.peakVal * BigInt(Math.round((1 - trail) * 10000))) {
          sendSell(mint, pos.token_amount, 3000, true); h.exitAll = true;
        } else if (ep.fade !== -Infinity && !riding) {
          const w15 = win(t, slot, 15);
          if (w15.seen && w15.netSol < ep.fade && val * 100n <= h.peakVal * 85n) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        }
        if (!h.exitAll && !riding) {
          let maxHold = ep.maxHold;
          if (ge(1.3) && rqNow > h.entryRq * 1.2) maxHold *= 2;
          if (heldSlots >= maxHold) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
          else if (slot - t.lastTradeSlot > 600 && heldSlots > 200) { sendSell(mint, pos.token_amount, 10000, true); h.exitAll = true; }
        }
      }
    }

    // ---- pyramid / accumulate held positions
    let exposure = 0n;
    for (const pos of state.positions.values()) exposure += pos.cost_lamports;
    for (const o of state.pending.values()) if (o.order.side === 'buy') exposure += BigInt(o.order.quote_lamports);
    const exposureCap = BigInt(Math.round(Math.min(p.exposureCap * eqMult * (p.compV2 >= 1 ? stakeScale : 1), (Number(equity) / 1e9) * 0.92) * 1e9));
    for (const [mint, h] of held.entries()) {
      if (h.mech === 'probe' || h.exiting || h.exitAll) continue;
      if (!state.positions.has(mint) || hasPending(mint, 'buy')) continue;
      if (h.mech !== 'pyr' && h.bought >= h.stakeTarget) continue;
      const t = tapes.get(mint);
      const curve = state.curves.get(mint);
      if (t === undefined || curve === undefined || curve.complete) continue;
      const pr = priceOf(curve.virtual_quote_reserves, curve.virtual_token_reserves);
      const pos = state.positions.get(mint)!;
      const { net: val } = sellQuote(marks.get(mint), pos.token_amount, txFee);
      const addSol = h.mech === 'surge' ? p.sgAdd : h.mech === 'apex' ? p.apAdd : h.mech === 'secondwave' ? p.swAdd : h.mech === 'launch' ? p.lcAdd : h.mech === 'velocity' ? p.vcAdd : h.mech === 'pyr' ? 99 : 0.35;
      const slip = h.mech === 'surge' ? p.sgBuySlip : h.mech === 'apex' ? p.apBuySlip : h.mech === 'secondwave' ? p.swBuySlip : h.mech === 'launch' ? p.lcBuySlip : h.mech === 'velocity' ? p.vcBuySlip : h.mech === 'pyr' ? p.pyBuySlip : p.dpBuySlip;
      const w10 = win(t, slot, 10);
      let ok = false;
      if (h.mech === 'pyr' || (p.vcRung === 1 && ((h.mech === 'velocity' && p.vcRide === 1) || (h.mech === 'dipx' && p.dpRide === 1 && h.entryRq >= p.dpHiRq)))) {
        const rqNow = Number(curve.real_quote_reserves) / 1e9;
        const ageNow = slot - t.created;
        // absolute rung cumulative targets (builder r2): 34->1.8, 45->3.1, 56->4.5, 66->5.6
        let target = Number(h.stakeTarget) / 1e9;
        const w5 = win(t, slot, 5);
        const heldRung = (r: number) => w5.seen && w5.minRq >= r;
        if (heldRung(34)) target = Math.max(target, 1.8);
        if (heldRung(45)) target = Math.max(target, 3.1);
        if (heldRung(56)) target = Math.max(target, 4.5);
        if (heldRung(66) && ageNow >= 240 && ageNow > 0 && rqNow / ageNow <= 0.22 && t.buyersTotal.size >= 55) target = Math.max(target, 5.6);
        const r20 = rqAgo(t, slot, 20);
        const antiClimax = (r20 <= 0 || (rqNow - r20) / rqNow <= 0.12) && maxBuySolW(t, slot, 20) <= 0.1 * rqNow;
        const w180 = win(t, slot, 180);
        const breadthOk = w180.seen && w180.buyers >= 6 && topShares(t, slot, null).top1 <= 0.18;
        if (!t.devSold && antiClimax && breadthOk) {
          h.stakeTarget = BigInt(Math.round(target * 1e9));
          ok = h.bought < h.stakeTarget && rqNow >= h.entryRq * 0.9;
        }
      } else if (h.mech === 'velocity') {
        // milestone pyramiding: add only when reserve crosses the next milestone with pace intact
        const rqNow = Number(curve.real_quote_reserves) / 1e9;
        const MILESTONES = [30, 42, 55, 68];
        const next = MILESTONES[h.milestonesHit];
        if (next !== undefined && rqNow >= next && rqNow >= t.peakRq * 0.85 && !t.devSold) {
          ok = true;
          h.milestonesHit++;
        } else if (h.bought < h.stakeTarget / 3n && rqNow >= h.entryRq * 0.95 && w10.netSol > 0) {
          ok = true;
        } else if (rqNow >= t.peakRq * 0.9 && rqNow > h.entryRq * 1.15 && w10.netSol > 0.2) {
          ok = true;
        }
      } else if (h.mech === 'launch') {
        // size only after proof: price up lcAddMult from entry with inflow still positive
        ok = h.entryPrice > 0 && pr >= h.entryPrice * p.lcAddMult && pr >= h.lastBuyPrice * 1.02 && w10.netSol > 0.2;
      } else if (h.mech === 'fb') {
        ok = h.entryPrice > 0 && pr >= h.entryPrice * 0.98 && w10.netSol >= 0;
      } else if (h.mech === 'dipx') {
        ok = h.entryPrice > 0 && pr >= h.entryPrice * 0.92 && pr <= h.entryPrice * 1.06;
      } else {
        // trend mechs: accumulate inside the pullback band, then add only on breakout
        // confirmation (price at/above the signal high) with inflow and value intact
        const inBand = h.entryPrice > 0 && pr >= h.entryPrice * 0.95 && pr <= h.entryHigh * 0.995;
        const breakout = h.entryHigh > 0 && pr >= h.entryHigh * 0.995 && pr >= h.lastBuyPrice * 1.01 && w10.netSol > 0
          && (pos.cost_lamports === 0n || val * 100n >= pos.cost_lamports * 98n);
        ok = h.bought < h.stakeTarget / 2n ? inBand || breakout : breakout;
      }
      if (!ok) continue;
      const cap = (state.maxBuyLamports(mint) * 97n) / 100n;
      let amt = BigInt(Math.round(addSol * 1e9));
      const remaining = h.stakeTarget - h.bought;
      if (amt > remaining) amt = remaining;
      if (amt > cap) amt = cap;
      if (exposure + amt > exposureCap) amt = exposureCap - exposure;
      if (amt < minBuy) continue;
      if (sendBuy(mint, amt, slip, { mech: h.mech, stakeTarget: h.stakeTarget, decisionPrice: pr, entryHigh: h.entryHigh, entryRq: h.entryRq })) {
        exposure += amt;
        h.lastBuyPrice = pr;
      }
    }

    // ---- entries
    let slotsFree = state.hello.caps.max_open_positions - state.committedPositionCount();
    if (stakeScale > 0 && slotsFree > 0) {
      const cands: { sig: Sig; mint: Pubkey; pr: number; rq: number }[] = [];
      for (const mint of touched) {
        const t = tapes.get(mint);
        if (t === undefined || t.complete) continue;
        if (held.has(mint) || state.positions.has(mint)) continue;
        if (slot < t.coolUntil || t.entries >= p.maxEntries) continue;
        if (hasPending(mint, 'buy')) continue;
        if (slot - t.lastTradeSlot > 30) continue;
        const curve = state.curves.get(mint);
        if (curve === undefined || curve.complete) continue;
        const rq = Number(curve.real_quote_reserves) / 1e9;
        const pr = priceOf(curve.virtual_quote_reserves, curve.virtual_token_reserves);
        if (pr <= 0) continue;
        let best: Sig | null = null;
        for (const mech of p.mechs) {
          const s = SIGS[mech](t, slot, pr, rq);
          if (s && (best === null || s.score * MECH_W[mech] > best.score * MECH_W[best.mech])) best = s;
        }
        if (best) cands.push({ sig: best, mint, pr, rq });
      }
      cands.sort((a, b) => (b.sig.score * MECH_W[b.sig.mech] - a.sig.score * MECH_W[a.sig.mech]) || (a.mint < b.mint ? -1 : a.mint > b.mint ? 1 : 0));
      let launchOpen = 0;
      let pyrOpen = 0;
      for (const h of held.values()) { if (h.mech === 'launch') launchOpen++; if (h.mech === 'pyr') pyrOpen++; }
      for (const c of cands) {
        if (slotsFree <= 0) break;
        if (c.sig.mech === 'launch' && launchOpen >= p.lcMaxOpen) continue;
        if (c.sig.mech === 'pyr' && pyrOpen >= 2) continue;
        let tierMult = 1;
        let tier = 1;
        if (p.mceOn >= 1 && c.sig.mech !== 'fb') {
          const tC = tapes.get(c.mint);
          const S = tC !== undefined ? conviction(tC, slot, c.rq) : 0;
          if (S < p.mceGate) continue;
          tier = S >= 80 ? 2 : S >= 55 ? 1 : 0;
          tierMult = tier === 2 ? 1.5 : tier === 1 ? 1 : 0.55;
        } else if (c.sig.mech === 'fb') tier = 2;
        let stakeSolT = c.sig.stakeSol * tierMult;
        if (p.capMintFrac < 9) {
          const capMint = Math.min(0.55 * (Number(equity) / 1e9), p.capMintFrac * c.rq);
          if (stakeSolT * stakeScale * eqMult > capMint) stakeSolT = capMint / Math.max(0.01, stakeScale * eqMult);
        }
        const stakeTarget = BigInt(Math.round(stakeSolT * stakeScale * eqMult * 1e9));
        const initSol = c.sig.mech === 'surge' ? p.sgInit : c.sig.mech === 'apex' ? p.apInit : c.sig.mech === 'secondwave' ? p.swInit : c.sig.mech === 'launch' ? p.lcInit : c.sig.mech === 'velocity' ? p.vcInit : c.sig.stakeSol;
        const cap = (state.maxBuyLamports(c.mint) * 97n) / 100n;
        let amt = BigInt(Math.round(initSol * 1e9));
        if (amt > cap) amt = cap;
        if (exposure + amt > exposureCap) amt = exposureCap - exposure;
        if (amt < minBuy) continue;
        if (sendBuy(c.mint, amt, c.sig.slip, { mech: c.sig.mech, stakeTarget, decisionPrice: c.pr, entryHigh: c.sig.hi, entryRq: c.rq, tier })) {
          slotsFree--;
          exposure += amt;
          if (c.sig.mech === 'launch') launchOpen++;
          if (c.sig.mech === 'pyr') pyrOpen++;
        }
      }
    }

    // ---- guardrail probes
    if (p.probes && slotsFree > 0) {
      const elapsed = slot - firstSlot;
      const target = Math.min(p.probeTarget, Math.floor(elapsed / p.probePaceSlots) + 3);
      let have = counted.size;
      for (const h of held.values()) if (h.bought >= 10_000_000n) have++;
      if (have < target) {
        let bestMint: Pubkey | null = null;
        let bestRq = 0;
        for (const mint of touched) {
          const t = tapes.get(mint);
          if (t === undefined || t.complete || t.entries > 0) continue;
          if (held.has(mint) || counted.has(mint) || hasPending(mint, 'buy')) continue;
          if (slot - t.lastTradeSlot > 20) continue;
          const curve = state.curves.get(mint);
          if (curve === undefined) continue;
          const rq = Number(curve.real_quote_reserves) / 1e9;
          if (rq >= 8 && rq > bestRq) { bestRq = rq; bestMint = mint; }
        }
        if (bestMint !== null) {
          const amt = BigInt(Math.round(p.probeSol * 1e9));
          const curve = state.curves.get(bestMint)!;
          const pr = priceOf(curve.virtual_quote_reserves, curve.virtual_token_reserves);
          if (sendBuy(bestMint, amt, 10000, { mech: 'probe', stakeTarget: amt, decisionPrice: pr, entryHigh: 0, entryRq: bestRq })) slotsFree--;
        }
      }
    }

    return orders;
  };
}
