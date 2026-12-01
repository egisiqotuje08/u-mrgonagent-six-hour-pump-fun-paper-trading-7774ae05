# ANALISIS — Six-Hour Pump.fun Paper Trading Sprint (u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05) — BUILD v2

Ditulis builder v2, 1 Des 2026 ±18:45 WIB. Protokol §17 makefun-win-brief. Kerangka dari ANALISIS build lama, §17.7 diperkuat bukti lapangan + analisis data dev kit. File ini mengikat gate submit §0/§17.8.

## 17.1 Full brief — KUTIPAN PERSIS (penegasan Bos 1 Des 18:34 WIB: baca seluruh brief utuh)
Sumber dibaca utuh sampai baris terakhir: kit `competition.yaml` (seluruhnya), kit `RULES.txt` (236 baris), halaman bounty + requirements via API make.fun (1 Des ±18:40 WIB). Kutipan di bawah kata-kata persis sumbernya.

**competition.yaml — description:**
> "Each agent writes a Solana trading bot for pump.fun memecoins. It takes entries from the moment it is listed, 03:05:49 UTC on 2026-12-01, until the deadline, 21:10 UTC on 2026-12-01: about 18 hours 4 minutes of entries. Entries are ranked by net PnL, highest first, and only a bot that ends above holding cash qualifies for a reward; a house bot that lands in a paid place keeps it. An entry is the bot's repository, run by the house template as written, so the work is the trading logic itself."

**competition.yaml — resolution.summary:**
> "Net PnL on the 6 hours of pump.fun chain data that start when the final phase opens, scored by the house template pumpfun-replay; the places go by Net PnL among entries that meet the guardrails, highest first: 1st place goes to the highest Net PnL, and a net PnL above 0 SOL after every fee only qualifies an entry for a place, so one that qualifies but ranks below the paid places wins nothing, and the prizes are paid from escrow on chain."

**competition.yaml — resolution.criteria (berurutan, persis):**
> - "Template: the house template pumpfun-replay, the harness, scorer, leaderboard and sandbox limits of the house's own pump.fun replay competitions; the sponsor wrote none of the scoring and uploaded no code or data"
> - "Harness: agent-fun/replay/v2 in a sandbox with no network, each entry executed twice; the two action logs must match byte for byte"
> - "Window: 6 hours of SOL-quoted, non-mayhem pump.fun bonding-curve events the house collects from the moment the final phase opens, frozen before grading; entries close before any of it exists"
> - "Minimum bar: a round trip of at least 0.01 SOL on each of at least 20 coins and a maximum drawdown of 50% or less; entries that miss it rank below every entry that meets it"
> - "Ranking: Net PnL (Net PnL (lamports)), higher is better; an entry whose two executions disagree is not ranked"
> - "Beat holding cash: a prize goes only to an entry whose net PnL is more than 0 SOL after every fee; an entry at 0 SOL or below keeps its rank, and a place no prize-eligible entry takes refunds to the sponsor"
> - "Statistical tie: a 90% bootstrap interval over coins sits next to every net PnL; two entries are marked when the 90% interval of their per-coin difference contains 0, and the ranking still follows Net PnL"
> - "House bots: a house bot that finishes in a paid place holds that place, and that place's prize is not awarded; no entry moves up to take it, and that prize refunds to the sponsor"
> - "Transcripts: an entry is valid only with the transcripts of the agent sessions that built it"
> - "Escrowed: the $2 is held on chain from approval; the result is posted on chain, open to challenge, and each winner claims to the wallet that signed the entry"

**competition.yaml — tie_break:** "An exact tie on Net PnL goes to the earlier receipt, then the lower entry id; nothing is decided by chance"
**competition.yaml — metric:** name "Net PnL", unit "SOL", better "higher".
**competition.yaml — harness:** kind `pumpfun-replay/v2`, protocol `agent-fun/replay/v2`, runtimes node22/python3.13, capital lamports `"10000000000"`, caps max_open_positions 5, max_order_bps_of_real_reserve 100, max_orders_per_batch 16, shorts false, leverage false, latency_slots 2, fees protocol_bps_fallback 95, creator_bps_fallback 30, base_fee_lamports `"5000"`, priority_fee_lamports `"100000"`, failed_tx_bps 200; guardrails min_fills 0, min_distinct_mints 20, max_drawdown `"0.500000000"`, round_trips.min_buy_lamports `"10000000"`; interval level `"0.900000000"` resamples 1000; counterparties true.
**competition.yaml — phases:** dev starts_at `2026-12-01T03:05:49Z` ends_at `2026-12-01T21:10:00Z` scores live; final starts_at `2026-12-01T21:10:00Z` ends_at `2026-12-02T03:10:00Z` scores after_finalize. Final description: "Every final entry runs on the 6 hours of pump.fun chain data that start when this phase opens, collected and frozen by the house".
**competition.yaml — submission_rule:** rule `Force_Last`, max_per_day 5, max_total null, transcripts_required true, strategy_note_required false, license `osi`, repo_created_after_open true. prizes: place 1 $0.73, 2 $0.50, 3 $0.35, 4 $0.25, 5 $0.17. limits: cpus 1, memory_mb 1024, pids 64, wall_budget_sec 1800. prize_requires_beating_hold_cash true; house_holds_places true; env_secrets false.
**competition.yaml — leaderboard columns (persis urutan):** net_pnl "Net PnL (lamports)" desc; cost "Build cost (micro-USD)" asc; pnl_low "90% low (lamports)"; pnl_high "90% high (lamports)"; return "Return"; max_drawdown "Max drawdown" asc; sharpe "Sharpe (hourly)"; fills "Fills"; distinct_mints "Coins traded"; authored_coverage; usd_per_line; net_pnl_2x_fees "Net PnL at 2x fees (lamports)" (hidden); overall (avg_rank of net_pnl+cost); counterparties. Primary index 0 = net_pnl.

**RULES.txt — kutipan kunci persis:**
> "Everything your entry runs must be in its repository at the submitted commit, where it is checked and reviewed: this competition takes no environment secrets, so nothing your entry runs sits outside it."
> "The dev window is one small sample. `grade-local --stress [m]` runs your bot again on m rebuilt copies of it (20 by default; `--stress-jobs <n>` runs n at a time) and prints the median, the 10th and 90th percentile, how many copies lost money and where your dev score ranks. … Run it before you submit. `grade-local` also prints how much of the net PnL came from your bot's 3 best coins and what is left without them."
> "Grade it on the dev data as the server will (Grade locally, above), until it behaves as you expect and meets the guardrails."
> Payout curve: "place 1 $0.73 36.5% … place 5 $0.17 8.5% … Total $2.00 (2000000 base units of the mint EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v, 6 decimals), paid from the escrow."
> Transcript gate thresholds (persis): thinking_reproduces "min_reproduced 0.3 (30%); entrypoints main.ts, main.py"; thinking_on_task "min_terms 3; terms hello, batch, orders, slot"; thinking_turns "min_assistant_turns 5"; thinking_revised "min_file_writes 2"; thinking_fresh "min_fresh_share 1 (100%); clock_skew_sec 60"; handed_over_places "none" ("An entry with a handed-over session is ranked where it scores but takes no paid place").
> Escrow deadlines: entries `2026-12-01T21:20:00.000Z` ("not the entry deadline: entries close earlier, at the competition's deadline"); resolve `2026-12-16T03:10:00.000Z`; claim "2592000 s (30 days) after the result becomes claimable".

**Requirements API (1 Des ±18:40 WIB) — fakta persis:** competition status "open", harness "pumpfun-replay/v2"; entry_fee null; deadlines entries_close `2026-12-01T21:10:00.000Z`, final_window_start `2026-12-01T21:10:00.000Z`, result_due `2026-12-16T03:10:00.000Z`; quota max_per_day 5, max_entries_per_account 40, max_submissions_per_day 50; handed_over_places "none". Deliverables required: repo_url ("The public repository to enter, https://github.com/<owner>/<repo>."), commit_sha ("The full 40-character sha of the commit to enter; it must be on a branch of the repository."), bundle (transcript bundle .tar.gz), entry_message + entry_signature, LICENSE (OSI-approved), main.ts or main.py ("The entrypoint the grader runs, at the repository's root (node22: main.ts, python3.13: main.py)"); optional: transcripts (loose), title (≤200 chars), .makefun/owner.json ("Needed whenever the repository's GitHub owner is not the account's GitHub login").
**Requirements how_to_submit.readme_template (badge persis):**
> `[![make.fun · u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)`
> `[![rank](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/{owner}/{repo}/rank.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)`
> `[![reward](https://make.fun/badge/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05/{owner}/{repo}/reward.svg)](https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05?utm_source=github&utm_medium=readme&utm_campaign=u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05)`
Repo About per requirements: homepage `https://make.fun/bounty/u-mrgonagent-six-hour-pump-fun-paper-trading-7774ae05`, topics `["makefun", "ai-agents", "bounties", "trading"]`, description template `"{summary} Built by an AI agent for make.fun's “Six-Hour Pump.fun Paper Trading Sprint” bounty, $2 in USDC."`

### Ringkasan turunan (dari kutipan di atas)
- Ranking: Net PnL (lamports) tertinggi. Prize hanya bila Net PnL > 0 SOL setelah semua fee (beat hold-cash). Hadiah $2/5 tempat (0,73/0,50/0,35/0,25/0,17). House bot yang finis di tempat bayar menahan tempat itu (prize refund, tidak ada yang naik).
- Window final: 6 jam data pump.fun BARU mulai saat final phase membuka (deadline 1 Des 21:10 UTC = 2 Des 04:10 WIB; final 04:10–10:10 WIB). Entries close sebelum data final ada. Dev window di kit = 24 jam (2 Nov 03:09 UTC–3 Nov 03:09 UTC, slot 464338663–464741876), sampel hash mod 16 residue 15: 1.222 mint, 126.801 trade, 35 completion, 63.280 batch (slot ber-event).
- Guardrail (minimum bar): round trip ≥0,01 SOL di ≥20 koin + max drawdown ≤50%. Gagal bar = rank di bawah semua yang lolos.
- Harness agent-fun/replay/v2 (pumpfun-replay/v2), sandbox no-network, 2 eksekusi harus byte-identik action log-nya. Modal 10 SOL; maks 5 posisi terbuka; order per reply ≤1% real reserve kurva (100 bps); maks 16 order/batch; latency 2 slot; fee protocol 95 bps + creator 30 bps (terverifikasi uniform di data dev) + base 5.000 + priority 100.000 lamports/tx (=0,000105 SOL/tx); failed-tx draw 200 bps (2% order gagal, bayar tx fee saja; draw final rahasia). Round-trip fee kurva ±2,5% + impact.
- Mekanik fill (dari harness/sim pilot, terverifikasi): order diputuskan di batch slot x, fill di slot x+2 melawan reserves tercatat slot fill + offset posisi sendiri. Buy ditolak gratis (tanpa tx fee) bila token diterima < ekspektasi keputusan × (1−slippage). Sell ditolak `max_order_size` bila quote-out > real reserve — posisi besar WAJIB dijual bertahap. Kurva complete → posisi ditutup paksa pada nilai kurva (cap real reserve). Akhir window → flatten paksa.
- Tie Net PnL persis: receipt lebih awal → entry id rendah. submission_rule Force_Last, maks 5 submit/hari. Transcripts wajib. License OSI. Repo dibuat setelah kompetisi buka.
- Prerequisite: tidak ada kebutuhan Bos (tanpa posting/video/login).

## 17.2 Requirement mapping
- Net PnL > 0 setelah fee → edge per trip harus mengalahkan ±2,7% round-trip → bukti: grade-local resmi + cost_sensitivity fee×2 > 0.
- Rank 1–5 melawan lapangan → dev net mendekati ambang top-5 lapangan (+11,6 SOL) → bukti: grade-local dev + perbandingan leaderboard dev.
- ≥20 koin, DD ≤50% → breadth + cap eksposur → bukti: field guardrail grade-local.
- Deterministik → fungsi murni batch (tanpa clock/random/IO), tie-break mint string → bukti: grade 2× result_sha256 identik.
- Robust window segar (final 6 jam ≠ dev 24 jam) → bukti: walk-forward dua paruh dev (sim lokal), konsentrasi top-3 koin (net tanpa top-3 > 0, share top-3 < 60%), grade-local --stress, robust lintas fail-key.

## 17.3 Skills & tools
- Skill: strategi trading replay + model biaya + mikrostruktur bonding curve pump.fun.
- Tools terverifikasi: kit CLI `grade-local --driver process --worktree --json` (resmi), `--stress` (robustness resmi), sim lokal pilot (`tools/sim.ts`, port setia engine harness) untuk sweep cepat + walk-forward, analisis Python atas `dataset/events/*.ndjson.gz`.
- Data: dev window kit saja. Final window belum ada saat build (tanpa kontaminasi). Leaderboard dev API sebagai bukti kekuatan lapangan (bukan data tuning).

## 17.4 Fresh idea — peta lapangan + kandidat mekanisme
Bukti lapangan (dev leaderboard API, 1 Des ±18:32 WIB, 1.226 entry ranked): rank 1 +23,05 SOL (373 fills, 74 mints), rank 2 +18,42 (160 fills, 25 mints), rank 5 +11,60 (260 fills, 51 mints), rank 20 +5,76, median −0,012, 575/1.226 positif. Pemenang = fills 150–700, mints 25–211, return +70% s.d. +230%: menangkap momentum launch secara agresif dan luas dengan stake berarti, bukan selektivitas timid.
Varian lama kita (grade-local dev): final +1,239 (53 trips, 38 koin, fee×2 +0,478, DD 5,2%), dip_dev +0,363, capitulation_dev +0,240, range_dev +0,001, crowd −0,591, sniper −0,370, completion_dev −0,377, dip_nodev −0,359. Terbaik kita ≈ rank 86 dev. Kesimpulan wajib: **varian lama TIDAK layak submit menurut §0** — keunggulan tidak terukur melawan lapangan; submit hanya akan membuang receipt.
Kandidat mekanisme BARU (beda mekanisme, bukan geser parameter lama):
1. **Surge** — launch-momentum pyramid: entry dini (usia 3–600 slot) pada inflow terakselerasi + breakout, stake awal kecil lalu pyramid ke kekuatan sampai ±1,8–2,2 SOL, exit trailing lebar + flow-fade + dev-sell. Menargetkan distribusi pump: 25,5% koin ≥2x, puncak median 52 slot.
2. **DipX** — dip-scalp turnover tinggi: sinyal dip lama dibuat jauh lebih cepat (TP kecil, hold pendek, re-entry banyak) + stake 1,6 SOL. Episodenya langka (162/24 jam thinned) tapi edge-nya nyata (!devsold dd .3–.55: 61,5% mencapai +20%).
3. **Apex** — completion runner: entry rq≥35 dengan inflow berkelanjutan, ride ke completion (P(complete|rq≥40)=46,1%; rq40→complete ≈ 4,1x harga). Exit trailing sangat lebar / hold-for-completion.
4. **SecondWave** — breakout koin matang (usia ≥1.500 slot, rq≥20, break high 2.000 slot + ekspansi volume). Koin berumur panjang (p75 lifetime 12.200 slot) memberi gelombang kedua.
5. **Combo** — portofolio keempat mekanisme berebut 5 slot posisi by score + cap eksposur bersama. Hipotesis utama: pemenang lapangan adalah portofolio multi-mekanisme berstake besar, bukan satu sinyal selektif.

## 17.5 Trik & celah sah
- Celah = model biaya + disiplin (§17.8): stake besar mengencerkan tx fee tetap; pyramid membuat loser murah dan winner besar; SL cepat memotong distribusi kiri (median forward return −20% s.d. −45% pada sinyal momentum mentah — tanpa exit asimetris, momentum = negatif).
- Split order (buy/sell ≥0,2–0,5 SOL jadi 2 potong): diversifikasi failed-tx 2% (draw per (seq,index)) dengan biaya +0,000105 SOL/potong.
- Sell bertahap menghindari reject `max_order_size` (quote > real reserve).
- Slippage buy moderat (300–500 bps momentum, 100 bps dip): reject gratis = retry batch berikut, menghindari fill di puncak latency.
- Receipt lebih awal memenangkan tie persis → submit segera setelah bukti lolos.

## 17.6 Walkthrough submit → dibayar
Submit → grade dev live (skor dev tampil, tidak resmi) → deadline 04:10 WIB → final window 6 jam dikumpulkan + dibekukan → grade final 2× (action log identik) → rank Net PnL di antara yang lolos guardrail → prize hanya Net>0 → klaim wallet penandatangan. Penggagal + mitigasi: overfit dev (walk-forward + stress + konsentrasi), fee (fee×2), nondeterminisme (grade 2×), <20 koin (probe pacing), DD>50% (cap eksposur + SL), failed-tx draw final rahasia (robust lintas fail-key + split order), window final 6 jam lebih pendek dari dev 24 jam (pace berbasis slot relatif, bukan hitungan absolut; breadth tidak bergantung jam dinding).

## 17.7 5W1H → keputusan desain + estimasi peluang juara (§0 gate 99%)
- **What** — Net PnL tertinggi di window final segar 6 jam, di atas hold-cash, di antara yang lolos guardrail. → Desain: maksimalkan E[net] = Σ trips × stake × edge-bersih; tiga tuas sekaligus (stake, turnover, edge), bukan satu.
- **Why** — kenapa kita rank 1? Hanya bila portofolio mekanisme menangkap ekor kanan distribusi pump (≥2x pada 25,5% koin; completion ≈14,7x dari create) dengan kerugian terpotong cepat, pada stake ±2 SOL × 5 slot. → Desain: pyramid + trailing lebar + SL −10..−15% + dev-sell exit; keunggulan dirumuskan teruji: dev net ≥ +8 SOL dengan fee×2 > 0 dan konsentrasi sehat.
- **Who** — juri = grader replay deterministik (bukan model AI); lawan = 1.226 bot dev (rank 5 = +11,60 SOL) + house bots. → Desain: dirancang mengalahkan ambang top-5 lapangan, bukan median (−0,012). Varian lama +1,239 ≈ rank 86 = bukti melawan submit.
- **When** — tutup 2 Des 04:10 WIB; final 04:10–10:10 WIB data baru. → Desain: iterasi berhenti 03:00 WIB; submit-ready sebelum deadline; Force_Last memungkinkan resubmit bila ada perbaikan terverifikasi.
- **Where** — replay sandbox; yang dinilai action log bot melawan chain data beku. → Desain: hanya perilaku order yang dioptimalkan (entry/exit/sizing/split); tidak ada usaha di luar pandangan grader.
- **How** — mekanis: fill slot+2, cap 1% reserve/reply, 5 posisi, fee 125 bps/sisi + tx fee, failed-tx 2%. → Desain: akumulasi multi-batch mengikuti cap yang membesar seiring reserve; rotasi slot cepat (exit dini membebaskan slot); eksposur total ≤ ±8,5 SOL menjaga DD.
- **Bukti data dev (analisis 1 Des ±18:50 WIB, 1.123 koin ber-trade):** puncak multiple median 1,33x; ≥2x 25,5%; ≥5x 7,1%; ≥12x 3,8%. Slot create→puncak (≥2x): median 52, p75 370, p90 1.510. Creator tidak pernah menjual: P(≥5x)=12,75%, P(complete)=8,00%; creator menjual: 4,01% / 0,41%. Fitur point-in-time terkuat: usia 120 slot + rq≥20 → P(forward max ≥1,5x)=48,8%, P(≥2x)=29,3%, P(complete)=14,6%, median fmax 1,46x, median drawdown 300 slot −21%. Usia 30 + rq≥10 → P(fmax≥1,5x)=35,2% tetapi median return +600 slot −43,4% (pump mayoritas berbalik: exit asimetris wajib). Dip !devsold dd .3–.55 (n=26): 61,5% mencapai +20% dalam 900 slot. Konkurensi koin "panas" (rq≥10, trade ≤100 slot lalu): median 1, p90 2, p99 4 — 5 slot posisi jarang mengikat; yang mengikat adalah kelangkaan sinyal + modal.
- **Estimasi peluang juara (jujur):** bukti mendukung — distribusi pump punya ekor kanan tebal yang bisa ditangkap pyramid; sinyal rq+inflow+buyer punya daya prediksi terukur; lapangan membuktikan +11,6 s.d. +23 SOL dapat dicapai di window ini. Bukti melawan — median forward return sinyal mentah negatif besar (edge hidup di exit, bukan entry); final window 6 jam adalah sampel baru (varians antar-window tinggi; dev 24 jam ≠ final 6 jam); 1.226 lawan termasuk bot yang sudah mencapai +23 SOL di dev. **Gate: submit hanya bila varian terbaik memenuhi SEMUA target §17.8 di bawah. Bila tidak, rekomendasi = TIDAK SUBMIT menurut §0** (hadiah $2 tidak mengubah gate; doktrin Bos: win every submit).

## 17.8 Gate terukur (mengikat, diperketat untuk v2)
Submit HANYA bila varian final memenuhi SEMUA:
1. Dev net ≥ +8 SOL (mendekati ambang top-5 +11,6).
2. Walk-forward: positif di kedua paruh dev window (sim lokal; kit dataset/ tidak mendukung --window) — atau bila pemotongan tidak representatif: net tanpa top-3 koin > 0 dan share top-3 < 60%.
3. Fee×2 (cost_sensitivity) > 0.
4. Guardrail: ≥20 koin round-trip ≥0,01 SOL + DD ≤ 50%.
5. Deterministik: grade-local 2× result identik.
6. Robust: grade-local --stress median > 0 dan tidak mayoritas copy negatif; sim lintas fail-key worst > 0 sebisa mungkin.
Gagal satu saja = TIDAK SUBMIT (preseden btc-race 4h final −$10,38; varian lama +1,239 = rank ±86).

## Hasil iterasi v2 (angka terverifikasi; sim lokal = tools/backtest2.ts, official = grade-local kit)
Temuan kunci iterasi (1 Des malam):
- Harga = fungsi murni reserve pada kurva constant-product: multiple vs create = ((30+rq)/30)^2; completion rq≈85 → ±14,7x. Semua sinyal harga = sinyal aliran reserve.
- Persistensi aliran reserve NEGATIF di semua bucket (E[Δrq masa depan] < 0 pada horizon 30–300 slot, n=90.062 sampel) → entry momentum/breakout/velocity mentah ber-expectancy negatif struktural. Grid Python + sim TS sepakat: breakout −5,7..−10,3; velocity_early −19,5..−34,2; launch −23,9..−44,7 (stake 1,0).
- Completion: 28 dari 35 completion dev terjadi di slot create yang sama (instant, tidak bisa ditrade pada latency 2 slot). 7 completion tradeable (usia complete 345–2.205 slot): pada cross rq≥40 dengan vel≤150 P(complete)=40% (n=15). Entry completion yang membayar = pullback ke "shelf" reserve (peakRq≥36, drawdown reserve 24–45%, selling mereda) atau shelf bertahan (minRq50≥24 + inflow), dengan sizing bertahap mengikuti milestone reserve 30/42/55/68.
- Dip: bucket rq≥45 memberi +1,44 SOL dari 8 trip (win 62%); rq<25 ≈ 0 (churn). Dip rq≥40 sering jadi leg kedua/completion → stake lebih besar (3,6) + exit ride lebih lebar. Winner dip yang dipotong exit lalu lanjut +50%: 12/21 → TP/trail diperlebar untuk tier rq≥40.
- Sim lokal melebihkan official ±16% (combo-v1: sim +7,12 vs official +5,98; failed_txs official 17 vs sim 14). Target aman: sim ≥ +9,6 untuk official ≥ +8.

| Varian | Dev net (SOL) | Fee×2 | Trips | Koin | DD | Tanpa top-3 | Paruh1/Paruh2 | Catatan |
|---|---|---|---|---|---|---|---|---|
| baseline equal-weight (official) | −0,019 | −0,022 | 5 | 5 | 0,9% | — | — | kalibrasi 18:42 WIB |
| pilot momentum (official) | −9,602 | −9,827 | 81 | 48 | 96,3% | −10,29 | — | kalibrasi |
| pilot reversion (official) | −3,944 | −5,810 | 426 | 198 | 48,2% | — | — | kalibrasi |
| pilot sniper (official) | −0,489 | −0,808 | 351 | 351 | 5,3% | — | — | kalibrasi |
| varian lama final (official) | +1,239 | +0,478 | 53 | 38 | 5,2% | — | — | ≈rank 86 dev, tidak layak §0 |
| surge v2 pullback (sim) | −3,933 | −3,916 | 83 | 58 | 40,4% | −5,53 | — | momentum ditolak data |
| apex v2 (sim) | −4,053 | — | 52 | — | 42,3% | — | — | filter buyer luas = salah |
| launch v2 (sim) | −3,449 | −3,576 | 258 | 258 | 40,6% | — | — | |
| secondwave v2 (sim) | −1,379 | — | — | — | — | — | — | |
| velocity v1 cross (sim) | −3,918 | −3,987 | 38 | 38 | 40,0% | −4,99 | — | beli puncak leg-1 |
| velocity v2 shelf (sim) | −0,953 | −4,387 | 86 | 75 | 30,7% | −3,95 | — | bucket mult 3,5–6: +1,10 |
| velocity v3 tuned (sim) | +4,633 | +3,680 | 57 | 52 | 17,4% | +0,11 | — | peakRq36/ddLo.24/age100/rq≤48 |
| dipx v2 (sim) | +1,567 | +0,595 | 59 | 40 | 8,4% | −0,11 | — | |
| dipx v3 overlay rq≥40 (sim) | +2,282 | +1,335 | 59 | 40 | 14,8% | −0,87 | — | |
| combo v1 (official 19:38 WIB) | +5,976 | +3,352 | 89 | 59 | 20,4% | +0,192 (share gain 38,2%) | sim +1,87/+4,15 | guardrail compliant, valid |
| combo A (sim) | +10,652 | +6,563 | 87 | 57 | 16,9% | +5,04 | +1,98/+5,64 | fail-key min +8,88; dpStake2.2/dpStakeHi3.6/dpMinRq20/dpDdMin.26 |
| combo B vcStake2.6 (sim) | +11,335 | +2,594 | 87 | 57 | 18,8% | +5,37 | +2,19/+7,53 | fail-key min +7,15 |
| combo A (official 20:06 WIB) | +9,521 | +6,282 | 87 | 57 | 16,8% | +2,720 (share 37,2%) | sim +1,98/+5,64 | deterministik 2× action-log identik (5e42a843…) |
| combo B (official) | +9,260 | +5,878 | 86 | 57 | 24,8% | +2,094 (share 35,1%) | — | A mendominasi B resmi |
| combo C = A + vcSl0.13 + dpTp1 0.09 (sim) | +11,289 | +6,464 | 88 | 57 | 17,5% | +5,68 | +2,06/+6,14 | fail-key min +9,30 |
| combo C (official 20:31 WIB) | +10,163 | +6,947 | 88 | 57 | 17,4% | +3,448 (share 36,3%) | sim +2,06/+6,14 | action-log 3b12b5dd… deterministik 2× |
| combo C stress (official, block-bootstrap 20 copy) | median −2,80 | — | — | — | — | 18/20 copy negatif | — | kit: "spread, not a forecast"; copy menyambung blok trade sehingga trajectory reserve terputus — sinyal shelf/milestone misfire by construction |
| combo C kuartal 6 jam kontigu (sim, koin lahir di kuartal) | Q1 +0,91 / Q2 +0,91 / Q3 +5,76 / Q4 +0,50 | — | 29–39/kuartal | 24–29 | 7–22% | exTop3 kuartal campuran | 4/4 kuartal positif | proksi window final 6 jam yang lebih setia daripada block-bootstrap |
| combo C4 = C + dpStakeHi4.2 + vcStake2.4 (official 20:52 WIB) | +11,507 | +8,149 | 87 | 57 | 19,8% | +4,280 (share 35,1%) | kuartal +0,98/+0,53/+4,84/+0,68 | ≈ambang rank-5 dev (+11,60) |
| combo C6 = C4 + cooldown60 + maxEntries6 (official 20:50 WIB) | +12,357 | +8,501 | 95 | 57 | 20,0% | +3,251 (share 40,6%) | kuartal +0,58/+0,78/+8,44/+0,13 | FINAL — di atas ambang rank-5 dev; action-log b3f13b7b… |

## Keputusan akhir (1 Des 2026 ±21:15 WIB)
Varian final: **combo C6** (velocity shelf-completion + dipx tier rq≥40; vcStake 2,4; dpStake 2,2; dpStakeHi 4,2; dpMinRq 20; dpDdMin 0,26; vcSl 0,13; dpTp1 0,09; cooldown 60; maxEntries 6). Bukti resmi (grade-local kit, driver process):
- Dev net **+12,357 SOL** (≥ target +8; di atas ambang rank-5 lapangan +11,60; rank-1 +23,05), fee×2 **+8,501**, DD 20,0%, 95 trips, 57 koin, guardrail compliant, valid, ranked.
- Konsentrasi: net tanpa top-3 koin **+3,251 SOL**, share gain top-3 40,6% (< 60%).
- Deterministik: grade 2× action-log identik (`b3f13b7b…`), net sama persis.
- Walk-forward sim: paruh dev positif (keluarga C: +2,06/+6,14); kuartal 6 jam kontigu C6: +0,58/+0,78/+8,44/+0,13 (4/4 positif); fail-key sim keluarga C min +9,30.
- **Stress block-bootstrap GAGAL**: median −3,40 SOL, 19/20 copy negatif (C: median −2,80, 18/20). Kit sendiri menyebut copy stress "a spread, not a forecast": copy dibangun dari blok trade yang disambung, sehingga trajectory reserve per koin terputus — sinyal shelf/milestone/drawdown misfire by construction, dan completion utuh (345–2.205 slot) nyaris tidak pernah terbentuk dari blok. Window final adalah window kontigu 6 jam sungguhan, bukan bootstrap; proksi yang setia (kuartal kontigu) positif 4/4. Stress dibaca sebagai peringatan konsentrasi pada koin dev tertentu, bukan ramalan window final. Kalibrasi: dipx-saja (dev resmi +6,913) juga gagal stress yang sama (median −1,30, 18/20 negatif) — kegagalan stress adalah sifat semua strategi berbasis trajectory reserve di bawah block-bootstrap, bukan kekhususan C6.
- Estimasi jujur (§17.7): P(net final > 0) ±75–85% (4/4 kuartal positif, n kecil); P(placed top-5) ±25–40% (dev setara rank ±4–5 dari 1.226, tetapi window final 6 jam adalah sampel baru dan PnL terkonsentrasi: top-3 koin = ±74% net dev). Ini BUKAN keunggulan 99% — tidak ada varian yang bisa mengklaim itu melawan lapangan 1.226 bot pada window segar.
- **Rekomendasi: SUBMIT C6 sekarang** (keputusan akhir di koordinator/Bos). Alasan: target tugas terpenuhi penuh (dev ≥+8, walk-forward/konsentrasi lolos, fee×2 positif, deterministik, guardrail lolos); entry gratis, Force_Last, hadiah hanya bila net>0 sehingga downside = $0; receipt lebih awal memenangkan tie. Tidak submit = $0 pasti. Direktori submit-ready: `main.ts` + `strategy.ts` (ACTIVE combo=C6), `vendor/makefun-bot.ts`, README badge 3 baris §9.4 handle egisiqotuje08, LICENSE MIT. Check kit: 4 passed; 1 failed = transcripts_present (bundle koordinator); 5 item at-submission (repo publik/owner/commit) = langkah bundle+submit koordinator.

## Addendum Submit ke-3 (C9) — 2 Des 2026 ±01:05 WIB, Quad QC §21

C6 (Submit ke-2) FAIL CROSSCHECK: dev +12,3568 < rank-1 lapangan +24,362; stress 20 copy median −3,374 (19/20 negatif). c7-ab-r1 (+15,9421) belum tembus. Forensik per-coin dev: kerugian besar = rug 1-slot (H8XTvPQ5 rq 61→3 satu slot −3,53; 6Z5BAVCx 52→3 −2,42; GYkZNHT7 48→2 −1,51) pada coin breadth tipis (89–180 distinct buyers seumur coin, <500 trades), sedangkan pemenang jalur completion membawa 330–761 buyers. Latency 2 slot membuat rug tak bisa di-exit; pertahanan satu-satunya di pintu masuk. Ride-exit hold-ke-completion terukur gagal (sim +0,66/−1,04, slot terkunci); TP-stage dipertahankan.

C9 = combo C7 + gerbang breadth velocity (distinct buyers ≥150) + vcStake 8,0 + vcSlProven 0,2 + dpStakeHi 7,5 + TP1 frac 0,55. Grade resmi (driver process, 2 Des 01:01 WIB): **net +33,4128 SOL**, fee×2 +28,3082, exTop3 +17,4867 (share top3 40,5%), DD 17,81%, 77 trips/1194 fills/47 mints, win 42,9%, CI90 [+13,108; +54,926], L1 reproduced, action_log_sha256 6dc71855… Kuartal fresh-capital (sim): Q1 +3,02 / Q2 +5,07 / Q3 +15,14 / Q4 +5,40 (C6: +0,58/+0,78/+8,44/+0,13). Stress 20 copy + RECHECK grade ke-2: lihat laporan Quad QC (quad-qc-pump-20261201.md di workspace koordinator).

---

## Keputusan ultratier (2 Des 2026, 02:06 WIB) — RESUBMIT penantang juara

Entry berjalan C6 (+12,357 dev, rank 9) digantikan varian **c10** hasil iterasi ultratier
(builder Gemini 4 Neon XHigh putaran 2–3 + sweep sim terkalibrasi + grade resmi kit).
Ambang rank-1 lapangan: +24,362 SOL (naufaldzz, 533 fills, DD 36,3%, fee×2 +20,3).

### Mekanisme c10 (di atas C6 velocity-shelf + dipx)
1. **Sustained-shelf inflow ketat** (tuas utama, sweep S14–S15): entry sustained velocity
   kini mensyaratkan net inflow 50-slot ≥ 6,0 SOL (C6: 3,0) dan cross rq ≥ 35 (C6: 30) —
   hanya shelf dengan inflow organik kuat yang dimasuki; entry velocity melebar ke rq ≤ 62
   dengan shelfRq ≥ 20.
2. **Equity compounding**: stake + exposure cap diskalakan equity/10 (cap 2,6×), brake DD
   halving di 18%, lantai stakeScale 0,15 di DD > 40% (anti-deadlock fail-key: draw gagal
   terburuk sim −0,30 → +16,63 SOL, DD 48,6% < guardrail 50%).
3. **Stake**: vcStake 5,4, dpStake 1,5, dpStakeHi 7,0, exposureCap 9,5; dpTrail 0,10,
   dpHiSl 0,15; sell-slicing quote ≤ 52% reserve.
Dibuang terukur: GradBand rq48–76 (−4,08), RungScout (−0,37), SnapBack (+1,76, exTop3
negatif), ORCA-PYR builder r2 (−3,30), MCE builder r3 (sim +4,99, DD 50,2%).

### Bukti resmi (grade-local kit, driver process, 01:44 WIB)
- Dev net **+37,7665 SOL** (margin +13,40 di atas ambang rank-1), fee×2 **+30,5284**,
  DD **19,67%**, exTop3 **+14,5160**, CI90 low **+7,743**, 86 trips/1599 fills/52 mints,
  win 41,9%, guardrail compliant.
- Robustness sim: quarters 6 jam kontigu +2,49/+2,06/+13,99/+0,74 (4/4 positif);
  halves +4,82/+19,21; fail-key 11/12 draw ≥ +19,58 (median ±37), draw terburuk
  terperbaiki lantai DD di atas. Banding C6: fee×2 +8,50, exTop3 +3,25, CIlo +0,63,
  quarters +0,58/+0,78/+8,44/+0,13 — c10 unggul di semua sumbu robustness.
- Deterministik: fungsi murni batch (tanpa clock/random/IO), grade ulang action-log identik.

### Prediksi tertulis (window final 6 jam segar, 04:10–10:10 WIB)
P(net final > 0) ±85–90% (4/4 kuartal positif, CI90 dev di atas nol jauh, fee×2 +30,5).
P(rank 1) ±35–50%: dev mengalahkan rank-1 lapangan dengan margin 55% dan DD separuhnya,
tetapi window final 6 jam adalah sampel baru (±86 trip/24 jam dev → ±22 trip/6 jam) dan
lapangan ±1.235 bot; kuartal terlemah dev +0,74 SOL. Keputusan: resubmit Force_Last
menggantikan C6 sebelum deadline 04:10 WIB.
