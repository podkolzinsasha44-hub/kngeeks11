# Source inventory

Static index of named declarations and direct imports. Nested declarations included. Dynamic URLs, runtime calls and callback closures require separate inspection. Regenerate with node scripts/inventory.mjs.

## [scripts/build-l2a.mjs](../scripts/build-l2a.mjs)

Imports — node:fs, node:path, node:url, ./ratings.mjs

Symbols — ROOT, RAW, WORLD, API, IMG, LEAGUE, SEASON, ID_BASE, sleep, get, f, r, j, groups, rank, table, ID, world, taken, colors, TR, lat, CTRY, unknownCtry, ROLES, nkey, existing, teams, info, coach, squad, col, ppg, rot, pi, gk, st, v, parts, bd, ctry, k, role, min, rgb, TIER, out, a, ovr, src, room, pot, val, until, outTeams, sq, best, lvl, wages, prevGroups, club, all, n, ppgs

## [scripts/build-l2b.mjs](../scripts/build-l2b.mjs)

Imports — node:fs, node:path, node:url, ./ratings.mjs

Symbols — ROOT, RAW, WORLD, API, IMG, LEAGUE, SEASON, GROUP, sleep, get, f, r, j, groupOf, rank, table, ID, world, taken, colors, TR, lat, CTRY, unknownCtry, ROLES, SPECIAL, nkey, existing, teams, info, coach, squad, col, ppg, games, rot, mine, pi, gk, st, v, parts, bd, dup, ctry, k, role, min, rgb, TIER, out, a, ovr, src, room, pot, val, until, outTeams, sq, best, lvl, wages, real, all, gp, scale

## [scripts/build-ucl.mjs](../scripts/build-ucl.mjs)

Imports — node:fs, node:path, node:url, ./club-tm.mjs, ./countries.mjs, ./fetch-data.mjs, ./ratings.mjs

Symbols — ROOT, RAW, WORLD, UA, PAGE, EXT, FINAL_VENUE, sparql, r, esc, text, pots, holderTitle, MONTHS, dateOf, a, b, m, fixtures, heads, body, t1, day, titles, rows, tmOf, REDIRECTS, ourByTm, idOf, tm, id, world, tmClubs, tmPlayers, tmById, inWorld, ROLE, WIKI_ROLE, photoKey, wageFor, rate, p, ovr, hi, room, pot, real, val, fromTm, ext, c, dsName, ids, pid, w, thin, pageOf, sq, pages, bd, part, have, norm, info, last, parts, src, before, drop, extra, tv, best, lvl, holder

## [scripts/build-world.mjs](../scripts/build-world.mjs)

Imports — node:fs, node:path, node:readline, node:url, ./club-tm.mjs, ./fetch-data.mjs, ./countries.mjs, ./ratings.mjs

Symbols — ROOT, RAW, TODAY, SPECIAL, norm, canon, lev, m, cur, ratio, nameSim, ca, ta, full, last, first, sub, anyTok, tmPlayers, tmClubs, wd, leaguesRaw, tmById, k, taken, photoKey, matchTM, alt, sim, free, c, y, okYear, s, RU_COLORS, PALETTE, LG_INFO, hex, cleanRu, infobox, i, box, get, teams, squadsRaw, w, col, cap, coach, ru, cityM, ruCity, t, ruSq, rw, blk, no, l, ruName, ROLE, WIKI_ROLES, byPage, stat, rot, mkPlayer, wp, key, parts, fn, ln, tk, id, p, r, dobWiki, nat, tm, tmIdOfTeam, teamTm, tmToTeam, wcText, wc, heads, code, body, a, dob, keep, stale, agg, rl, season, teamMv, wageMul, wageFor, out, ovr, hi, room, pot, same, real, lg, val, hist, loanTeam, medal, value, groups, outTeams, sq, tv, best, lvl, rep, winner, txt, facts, byTitle, used, nations, world, size, ts, top, rpl

## [scripts/build-youth.mjs](../scripts/build-youth.mjs)

Imports — node:fs, node:path, node:url

Symbols — ROOT, WORLD, CLUBS, world, taken, teams

## [scripts/calibrate.ts](../scripts/calibrate.ts)

Imports — node:fs, ../src/engine/leagues, ../src/engine/match, ../src/engine/projection, ../src/engine/season, ../src/engine/standings, ../src/engine/stats, ../src/engine/types, ../src/engine/world

Symbols — N, world, REAL, CARDS_REAL, CARDS_CORRIDOR, CAL, CORRIDOR, UCL_REAL, UCL_CORRIDOR, ucl, acc, t0, L, mc, q, t, gp, a, f, cell, ok, cr, card, v

## [scripts/check-arena.mjs](../scripts/check-arena.mjs)

Imports — playwright-core, node:assert/strict, node:fs, vite

Symbols — server, root, browser, page, click, bad, cards, report

## [scripts/check-detail.mjs](../scripts/check-detail.mjs)

Imports — playwright-core

Symbols — browser, page, shot, click

## [scripts/check-legacy.mjs](../scripts/check-legacy.mjs)

Imports — playwright-core

Symbols — browser, page, shot, click

## [scripts/check-moments.mjs](../scripts/check-moments.mjs)

Imports — playwright-core

Symbols — browser, page, click, snap

## [scripts/check-pitch.mjs](../scripts/check-pitch.mjs)

Imports — playwright-core

Symbols — browser, page, click, clock

## [scripts/check-preview-offline.mjs](../scripts/check-preview-offline.mjs)

Imports — playwright-core, node:assert/strict

Symbols — browser, context, p, base

## [scripts/club-tm.mjs](../scripts/club-tm.mjs)

Imports — —

Symbols — CLUB_TM

## [scripts/countries.mjs](../scripts/countries.mjs)

Imports — —

Symbols — COUNTRIES, ALIASES, byName, codes, fifa, n, flagEmoji, sub

## [scripts/fetch-data.mjs](../scripts/fetch-data.mjs)

Imports — node:fs, node:path, node:zlib, node:stream/promises, node:url

Symbols — ROOT, RAW, UA, sleep, LEAGUES, EXTRA_PAGES, fileFor, cached, f, api, u, r, j, wait, fetchPages, todo, batch, alias, got, asked, text, out, clubLinks, tplParams, parts, two, named, m, templates, re, start, link, enSquad, i, rest, blk, l, download, main, TM, leagues, titles, w, wc, wdFile, wd, seen, title, val, bd

## [scripts/fetch-photos.mjs](../scripts/fetch-photos.mjs)

Imports — node:fs, node:path, node:url, node:child_process

Symbols — ROOT, RAW, WORLD, FNL, FNL_IMG, TM, UA, sleep, get, f, r, out, cut, code, world, missing, norm, before, got, fnlPhotos, teams, sq, key, url, parts, hit, portrait, m, MONTHS, birth, s, tmUrl, ph, html, ids, prof, bd

## [scripts/inventory.mjs](../scripts/inventory.mjs)

Imports — node:fs, node:child_process

Symbols — paths, lines, src, names, deps

## [scripts/perf-forecast.mjs](../scripts/perf-forecast.mjs)

Imports — node:fs, ../src/engine/world.ts, ../src/engine/projection.ts, ../src/engine/season.ts, ../src/workers/forecast.ts, node:assert/strict

Symbols — L, g, wasm, base, times, start

## [scripts/perf-tabs.mjs](../scripts/perf-tabs.mjs)

Imports — playwright-core, node:path

Symbols — browser, page, url, results, wait, data, start, ready, o

## [scripts/ratings.mjs](../scripts/ratings.mjs)

Imports — node:fs

Symbols — TODAY, readCsv, s, rows, c, h, hash, rnd, clamp, ageOn, TPL, W, TIER, targetOvr, a, v, mvs, med, last, buildAttrs, n, r, calc, t, hs, min, per90, exp, gd, ad, ht, dis, sta

## [scripts/smoke.ts](../scripts/smoke.ts)

Imports — node:fs, ../src/engine/leagues, ../src/engine/intl, ../src/engine/season, ../src/engine/standings, ../src/engine/world, ../src/engine/util

Symbols — seasons, team, world, L, t0, until, r, t, gp, hw, top, cup, me, pl

## [scripts/wasm.mjs](../scripts/wasm.mjs)

Imports — node:child_process, node:fs

Symbols — root

## [src/App.tsx](../src/App.tsx)

Imports — motion/react, react, ./store/game, ./store/nav, ./ui/components/shell, ./ui/components/Sidebar, ./ui/keep, ./engine/season, ./ui/screens/Menu, ./ui/routes, ./ui/screens/SimOverlay, ./ui/components/Rooms, ./engine/news

Symbols — App, L, GameShell, tab, stack, dir, modal, route, Comp, badges, ModalComp, desktop, month, mood, useShortcuts, h, el, nav, g, after, n

## [src/arena/Benchmark.tsx](../src/arena/Benchmark.tsx)

Imports — react, ../engine/world, ../engine/season, ../engine/match, ../engine/projection, ../workers/forecast, ../ui/pitch/stadium

Symbols — now, raf, stats, a, frames, elapsed, request, end, cancel, timer, Benchmark, stop, run, ctrl, lost, start, output, check, el, cadence, t, gpu, url, L, g, worker, t0, odds, answer, wallMs, equal, days, init, scene, initMs, b

## [src/arena/Play.tsx](../src/arena/Play.tsx)

Imports — react, ../engine/field, ../engine/match, ../ui/components/PlayerCard, ../ui/pitch/stadium

Symbols — interpolate, mix, x, Play, field, pad, knob, reset, state, el, stop, lost, tick, pose, seconds, move, b, begin

## [src/arena/Squad.tsx](../src/arena/Squad.tsx)

Imports — ../ui/pitch/TV, ../ui/keep, react, ../engine/lineup, ../engine/leagues, ../engine/ai, ../engine/types, ../engine/match, ../engine/projection, ../ui/format, ../ui/components/PlayerCard, ../ui/components/media, ./Play

Symbols — Play, places, counts, Squad, t, p, index, change, lim, choose, a, incoming, next, shape, left, xi, color, opponent, card

## [src/engine/advice.ts](../src/engine/advice.ts)

Imports — ./contracts, ./leagues, ./lineup, ./transfers, ./types, ./util

Symbols — Chance, Deal, dealFor, free, fee, wage, Pick, Advice, chanceOf, bestSlot, roles, slots, players, cur, mine, xi, gain, transferAdvice, role, t, base, open, sq, lim, foreignIn, foreignOn, wageRoom, starterOvr, avgStarter, rating, all, young, p, isFree, will, age, talent, best, slot, notes, out, pick, blocked, spread, per, byGain, now, taken, cost, span, value, future, regulars, away

## [src/engine/ai.ts](../src/engine/ai.ts)

Imports — ./contracts, ./leagues, ./lineup, ./rng, ./standings, ./types, ./util

Symbols — groupByTeam, m, foreignOnPitch, fixForeign, lim, roles, pinned, inXI, locals, p, loss, b, out, aiLineup, sq, updateStrategies, teams, power, table, gp, aiRenewals, t, age, rank, keep, extRenewals

## [src/engine/bestxi.ts](../src/engine/bestxi.ts)

Imports — ./ai, ./leagues, ./lineup, ./types

Symbols — ShapeOption, lineupOptions, pool, lim, maxF, foreign, pins, options, roles, tmp, xi, power, fixed, v, onPitch, was, starters, lineup, off, weakest, out, withStandIns, ln, team, cover, r, bestLineups, kept, staffLineup, o, pen

## [src/engine/broadcast.ts](../src/engine/broadcast.ts)

Imports — ./lineup, ./match, ./types, ./util

Symbols — Point, Runner, Sequence, lerp, fraction, reach, sequence, rand, home, side, x, z, players, form, attacking, push, keeper, speed, run, team, pick, score, finisher, flank, skill, direct, solo, passes, cross, lane, origin, passer, starter, place, pace, drive, rivals, marker, def, miss, target, height, release, arrival, strike, power, impact, oIndex, role, index, sample, t, opening, first, start, passed, from, flight, settle

## [src/engine/club.ts](../src/engine/club.ts)

Imports — ./leagues, ./medical, ./news, ./rng, ./lineup, ./types, ./util

Symbols — INTENSITY, FOCUS, trainingOf, facility, recovery, t, tr, TRAIN_INJ, weeklyTraining, week, risk, days, trainWeight, trainingGrowth, trainingPerSeason, focusKeys, FACILITY, MAX_LEVEL, BUILD_DAYS, upgradeCost, lvl, base, upgradeBlock, cost, startUpgrade, block, dailyClub, k

## [src/engine/contracts.ts](../src/engine/contracts.ts)

Imports — ./legacy, ./leagues, ./lineup, ./news, ./rng, ./types, ./util

Symbols — wageFor, mul, ageAdj, modelValue, a, left, updateValues, p, m, wageBill, foreignCount, canRegister, sq, lim, WAGE_SWAP, raiseWageBudget, t, cost, interest, cur, formerClub, repNow, starters, rank, role, home, level, need, top, above, tooGood, v, talkYears, talksWill, askingWage, base, i, diff, startTalks, ask, years, n, TalkResult, offerContract, want, lenPenalty, eff, block, JOIN_MORALE, signContract, fresh, endYear, until, freeNumber, used, yearsLeft

## [src/engine/cup.ts](../src/engine/cup.ts)

Imports — ./leagues, ./news, ./rng, ./schedule, ./standings, ./types, ./util

Symbols — onDow, tue, tierOf, RPL_ROUND, initCup, rpl, fnl, lower, cup, k, drawRound, ent, pairs, rest, addTie, tie, day, final, g, aggregateFor, first, isDecider, onCupGame, agg, homeWon, loser, done, t, PO_LEAGUES, initPlayoffs, start, c, top, from

## [src/engine/events.ts](../src/engine/events.ts)

Imports — ./leagues, ./news, ./rng, ./types, ./util

Symbols — weeklyMorale, user, p, t, streak, s, share, starter, better

## [src/engine/extras.ts](../src/engine/extras.ts)

Imports — ./gen, ./rng, ./types

Symbols — Extra, EXTRAS, addExtras, flag, year, p

## [src/engine/field.ts](../src/engine/field.ts)

Imports — ./lineup, ./football, ./style, ./match, ./types, ./util

Symbols — HZ, dt, XY, sq, Pose, Man, Frame, Finish, Strike, attr, r, Control, Field, c, target, weight, frames, i, minute, side, diff, leader, awayPressure, pressure, own, channel, danger, read, plan, flank, text, fatigue, dis, severity, card, sanction, named, quality, d, penalty, kind, range, direct, point, duration, p, home, tactic, gap, lane, x, attack, score, provider, chemistry, marker, foul, corner, offside, passes, rate, old, form, k, prior, a, base, leaving, sums, value, next, passer, dist, untilBreak, dx, u, bond, aim, distance, weak, error, tx, tz, high, drag, bonus, ability, ref, xg, scatter, s, tactics, b, threat, avoid, cushion, offBall, line, team, steer, pad, len, carrying, sprint, top, scale, ax, f, angle, closing, shared, radius, correction, impulse, wet, turn, vx, interval, lead, sx, q, rash, contactSpeed, lineTime, offset, reach, onTarget, glove, over, lateral, inside, l, frame

## [src/engine/football.ts](../src/engine/football.ts)

Imports — ./types, ./match, ./util

Symbols — Weather, sky, conditions, u, month, pair, understanding, remember, links, squad, a, mins, key, keys, instincts, r, vision, brain, nerve, risk, burst, style, offsideAtPass, MatchFacts, facts

## [src/engine/gen.ts](../src/engine/gen.ts)

Imports — ./names, ./rng, ./types, ./util, ./contracts, ./lineup

Symbols — personality, v, devType, ROLES, TPL, KEYS, attrsFor, n, a, t, d, GenOpts, genPlayer, country, pool, role, age, ovr, pot, fn, y, p, NewPlayer, createPlayer, past

## [src/engine/intl.ts](../src/engine/intl.ts)

Imports — ./football, ./lineup, ./match, ./leagues, ./medical, ./news, ./rng, ./stats, ./types, ./util

Symbols — setNations, nationName, flag, UEFA, CONMEBOL, CONCACAF, AFC, OFC, confed, WC_QUOTA, eligible, out, p, nationPower, best, updateRanking, by, initIntl, pickSquad, pool, nationLineup, ps, xi, pen, HOSTS, field, rank, hosts, eu, emptyRec, createTournament, all, nGroups, teams, seeded, groups, letters, part, start, T, pairs, nameSquads, mine, sideFor, ln, playIntl, ko, box, r, upd, t, key, l, days, winnerOf, cmp, x, groupOrder, STAGES, advance, open, firsts, c, q, stage, day, last, prev, next, w, losers, finish, fin, gold, intlDaily, date, year, cur

## [src/engine/leagues.ts](../src/engine/leagues.ts)

Imports — ./types

Symbols — LeagueCfg, LEAGUES, LEAGUE_IDS, isLeague, leagueTeams, out, UCL_STYLE, styleOf, UCL_CARDS, cardsOf, INCIDENTS, incidentsOf, rulesOf, c, HOME_RUS, isForeign, foreignLimit, season, iso, leagueDates, transferWindows, windowOpen, rolloverDay, statKey

## [src/engine/legacy.ts](../src/engine/legacy.ts)

Imports — ./types, ./match, ./util, ./lineup, ./news

Symbols — missions, Legacy, legacy, agencies, agency, standing, story, d, startMission, member, pledge, resolve, influence, depart, mentor, careerMatch, rival, score, own, a, p, stat, b, s, c, m, scoutDay, skill, prev, progress, Scenario, scenario, t

## [src/engine/lineup.ts](../src/engine/lineup.ts)

Imports — ./types, ./util

Symbols — FORMATIONS, FORMATION_IDS, BENCH_SIZE, slotXY, roles, X, fixedY, out, idx, MIRROR, NEAR, familiarity, pp, slotRating, available, touchSquads, squad, p, arr, emptyLineup, Pin, pinsFor, bestXI, n, table, col, cols, xi, used, fixed, at, pk, x, pickBench, inXI, rest, bench, keeper, bestTaker, autoLineup, avail, forms, r, s, validateLineup, notes, all, ok, ln, id, cands, top, named, sub, old, xiSet, extra, keepChoices, applyBackups, done, b, setCover, c, orig, returnRegulars, subId, reg, i, lineupValid, PHASE, offQ, midQ, defQ, OnPitch, Strength, condition, strengthOf, f, down, lineupOnPitch, adjust, ta, Sideish, teamStrength, teamPower, SHORT_ABSENCE, backSoon, plannedLineup, back, cur, g, planned

## [src/engine/loans.ts](../src/engine/loans.ts)

Imports — ./contracts, ./leagues, ./lineup, ./news, ./transfers, ./types, ./util

Symbols — LoanTarget, STARTERS, loanBlock, b, loanTargets, out, me, t, line, rank, k, top, avg, loanOut, block, loanedOut

## [src/engine/match.ts](../src/engine/match.ts)

Imports — ./field, ./style, ./rng, ./lineup, ./types, ./util, ./football

Symbols — K, MEAN_XG, MatchSide, MatchOpts, PStat, Side, FieldSide, Attempt, MatchBox, P, fin, a, vis, shooterWeight, assistWeight, gap, finishing, expectedGoals, one, g, vol, p, mkSide, roles, stats, on, st, c, side, refresh, sta, played, tired, pickW, nm, INJ_TYPES, rollInjury, u, createMatch, detail, H, events, attempts, snapshot, recordShot, shot, shotsMap, injuries, momentum, ev, styleShot, maxSubs, cardY, substitute, v, sendOff, gkB, victim, goal, keeper, attack, taker, scored, shooter, bonus, save, x, y, discipline, knocks, changes, n, cands, trailing, out, sc, minuteTick, diff, late, hPush, aPush, tempo, share, heat, level, shootout, kick, order, k, ok, hk, finish, total, all, opp, won, back, eligible, mom, result, field, att, scorer, attempt, assist, player, red, minuteEnd, sync, stream, closeMinute, world, refreshAt, count, step, tick, minute, sideOfMatch, s, LiveSide, LiveMatch, simulateMatch, live, keeperQuality

## [src/engine/medical.ts](../src/engine/medical.ts)

Imports — ./lineup, ./types, ./util

Symbols — injure, med, days, absenceText, MONTHS, dateRu, Absence, absences, t, games, coverOf, c, out, back, n

## [src/engine/moments.ts](../src/engine/moments.ts)

Imports — ./types, ./match

Symbols — choices, Moment, important, matches, seekSlice, until, event

## [src/engine/names.ts](../src/engine/names.ts)

Imports — —

Symbols — YOUTH, MEDIA, PRESIDENT

## [src/engine/news.ts](../src/engine/news.ts)

Imports — ./names, ./rng, ./types

Symbols — pushNews, item, pushMsg, msg, social, pool, author, unreadCount

## [src/engine/offseason.ts](../src/engine/offseason.ts)

Imports — ./ai, ./contracts, ./cup, ./gen, ./intl, ./leagues, ./lineup, ./names, ./news, ./owner, ./progression, ./rng, ./schedule, ./standings, ./stats, ./transfers, ./ucl, ./types, ./util

Symbols — award, endLeague, table, champ, key, c, inLg, top, half, byRating, mvp, mine, movers, out, lo, n, w, other, income, factor, base, rollover, season, me, myLg, place, moves, cup, ucl, relegated, champion, goalWas, delta, result, tb, inc, hi, leaving, p, dev, keep, q, st, intake, lvl, was, goal, up, down

## [src/engine/owner.ts](../src/engine/owner.ts)

Imports — ./leagues, ./lineup, ./names, ./news, ./rng, ./types, ./util

Symbols — TARGET, ownerGoalFor, t, ranks, rank, cfg, into, places, targetPlace, n, evaluateSeason, o, target, mul, ownerReact, fire, me, same, abroad

## [src/engine/progression.ts](../src/engine/progression.ts)

Imports — ./club, ./stats, ./rng, ./types, ./util

Symbols — ageless, keepAge, md, leap, bmd, fadePotential, curve, a, developPlayer, age, st, keeper, room, played, delta, w, focus, ageW, share, before, developAll, movers, p, d, shouldRetire, lim, pr, expectedOvr, out, q

## [src/engine/projection.ts](../src/engine/projection.ts)

Imports — ./leagues, ./lineup, ./match, ./rng, ./standings, ./types, ./util

Symbols — sideOf, Odds, matchOdds, saved, r, gameOdds, Rating, ratingOf, poissonCdf, out, quickOdds, p, s, SeasonOdds, seasonOdds, teams, cfg, rt, rem, draw, res, nTeams, downFrom, pts, x, order, o

## [src/engine/renewals.ts](../src/engine/renewals.ts)

Imports — ./contracts, ./lineup, ./news, ./types, ./util

Symbols — Verdict, VERDICT_RU, RenewalCase, NEED, lossWithout, t, i, role, inXi, xi, renewalCases, sq, starters, avgStarter, room, out, final, age, wage, years, fair, ratio, loss, will, staying, talent, key, depth, fits, starter, core, quality, pros, terms, wanted, tooOld, pricey, what, why, order, renewNow, RENEW_MONTHS, autoRenew, done, c

## [src/engine/rng.ts](../src/engine/rng.ts)

Imports — —

Symbols — RngState, splitmix32, seedState, sm, useState_, getState, next, result, t, rotl, rand, chance, int, range, pick, weighted, normal, u, v, poisson, L, shuffle, j, hash01

## [src/engine/sale.ts](../src/engine/sale.ts)

Imports — ./contracts, ./progression, ./club, ./lineup, ./renewals, ./transfers, ./types, ./util

Symbols — SaleView, OfferView, round, floorTo, replacementFor, me, need, wageRoom, c, fee, saleView, age, val, i, role, loss, starters, avgStarter, key, core, talent, renewal, leaving, samePos, replacement, why, offerView, p, buyer, v, ceiling, reach, SellPick, sellAdvice, sq, clubs, out, starter, surplus, fading, bidders, best, reason, rank, ValueOutlook, valueOutlook, b, origin, ovrs, path, date, q, now, gain, yearsLeft, next, drop, x

## [src/engine/schedule.ts](../src/engine/schedule.ts)

Imports — ./leagues, ./rng, ./types, ./util

Symbols — busy, freeDay, d, roundRobin, t, n, round, a, matchDays, dates, start, free, sats, w, need, extra, days, out, scheduleLeague, ids, first, second, all, day, g, c

## [src/engine/season.ts](../src/engine/season.ts)

Imports — ./football, ./legacy, ./ai, ./contracts, ./cup, ./events, ./gen, ./intl, ./leagues, ./lineup, ./match, ./news, ./offseason, ./projection, ./rng, ./standings, ./stats, ./transfers, ./types, ./util, ./renewals, ./bestxi, ./progression, ./medical, ./club, ./ucl

Symbols — DayReport, setLastBox, prepareUserLineup, lim, tooMany, flag, roles, out, why, notes, optsOf, playGame, H, isUser, box, startLive, applyLive, me, checkEnds, c, applyGame, r, league, key, played, p, l, sta, days, mine, won, t, res, daily, back, keep, returned, subbed, inXI, advanceDay, date, report, todays, byTeam, playing, userFixture, finishDay, exp, nextUserGame, userGameToday, teamGames

## [src/engine/standings.ts](../src/engine/standings.ts)

Imports — ./leagues, ./types

Symbols — emptyRecord, h2h, ab, ga, compareTeams, ra, h, gda, sortedTeams, placeOf, t, applyResult, r, res, m

## [src/engine/stats.ts](../src/engine/stats.ts)

Imports — ./leagues, ./types

Symbols — emptyLine, line, avgRating, seasonTotal, t, comp, s, career, c, leaders, out, p, v

## [src/engine/style.ts](../src/engine/style.ts)

Imports — ./types

Symbols — intensity, burst, signature, abilities, finishBonus

## [src/engine/swaps.ts](../src/engine/swaps.ts)

Imports — ./leagues, ./lineup, ./contracts, ./news, ./transfers, ./types, ./util, ./youth

Symbols — swapWorth, SwapReply, swapBlock, me, net, lim, f, doSwap, given, value, moved, cash, proposeSwap, target, club, give, unwilling, block, ask, got, who, need, swapFor, pool, q, acceptSwapOffer, theirs, swapCashText, userRegular, ln

## [src/engine/transfers.ts](../src/engine/transfers.ts)

Imports — ./legacy, ./contracts, ./leagues, ./lineup, ./bestxi, ./swaps, ./news, ./stats, ./rng, ./types, ./youth, ./util

Symbols — round, saleBlock, n, setListed, block, squadRank, askingPrice, seller, rank, age, record, user, ratio, grade, purchaseOf, r, completeTransfer, from, fromName, oldTeam, big, BidResult, HAGGLE_ROUNDS, sellerFloor, userBid, p, me, ask, floor, who, prev, cur, rounds, off, share, next, left, finishUserTransfer, fee, negotiate, wouldStart, sq, offersToUser, mine, clubs, pr, buyer, swap, q, buyerCeiling, respondOffer, err, autoFixUserLineup, t, ok, weakestSlot, roles, v, aiDeals, bought, need, aiFreeAgents, fa, keen, short, ensureSquads, called, weeklyMarket, pool, returnLoans, owner, was, st, releasePlayer, cost, foreignLeft, lim

## [src/engine/types.ts](../src/engine/types.ts)

Imports — ./legacy, ./football

Symbols — Pos, Role, Status, Difficulty, Incidents, Intensity, TrainFocus, Facility, LeagueId, Strategy, FormationId, Tactic, OutfieldAttrs, KeeperAttrs, Attrs, Contract, StatLine, Injury, Personality, Player, Lineup, Record_, Coach, Team, Game, CupTie, Cup, NewsKind, News, Message, TransferOffer, TransferRecord, Negotiation, SeasonSummary, OwnerState, GMState, Settings, Scouting, LeagueComp, UclRow, Ucl, IntlKind, IntlGame, IntlRecord, Tournament, IntlState, League, GameEvent, GameResult

## [src/engine/ucl.ts](../src/engine/ucl.ts)

Imports — ./ai, ./contracts, ./gen, ./leagues, ./lineup, ./news, ./rng, ./schedule, ./standings, ./stats, ./types, ./util

Symbols — UCL, ExtClub, UclWorld, club, isExt, rosterOf, t, out, p, makeExt, REF, ROUNDS, PRIZE, shift, years, d0, uclCalendar, row, pay, start, prev, ids, cal, cup, me, opp, initUclFromWorld, qualifiers, QUOTA, inn, hl, guests, initUclSeason, holder, order, pots, pairs, days, byMd, day, makePots, left, pot, drawLeague, games, met, k, pair, bump, assign, m, ok, options, o, a, b, sigma, host, away, matchdays, n, col, at, set, unset, free, fu, both, path, g, old, perm, refreshGuests, level, need, fa, uclOrder, u, x, addTie, tie, hh, seeded, endLeaguePhase, plan, groups, s, ties, top, place, text, nextRound, won, w, mine, onUclGame, h, hs, first, loser, uclStage, r, playerClub, gameLabel, rd, name, compName

## [src/engine/util.ts](../src/engine/util.ts)

Imports — ./types

Symbols — clamp, addDays, d, daysBetween, ageOn, b, age, dow, isKeeper, of, gk, W, W_ROLE, keeperOvr, roleRating, w, calcOvr, posOfRole, fullName, shortName, dispName, dispShort, parts, seasonLabel, moneyUnit, roundMoney, floorMoney, MIN_VALUE, money, a, hash

## [src/engine/world.ts](../src/engine/world.ts)

Imports — ./legacy, ./ai, ./contracts, ./cup, ./intl, ./leagues, ./lineup, ./names, ./news, ./owner, ./rng, ./schedule, ./standings, ./ucl, ./youth, ./progression, ./types, ./util

Symbols — WorldPlayer, WorldTeam, WorldJson, NewCareerOpts, DEFAULT_SETTINGS, OUT, KEEP, photoFile, upgradeSave, age, modelledValues, lg, attachUcl, w, names, q, first, attachPhotos, byId, makeTeam, attachLeagues, ids, expandPlayer, pos, r, h, pers, medal, newCareer, seed, season, L, champ, mvp, me, near, goal, ageOf, restoreRealPlayers, shift, room, was, fresh, p

## [src/engine/youth.ts](../src/engine/youth.ts)

Imports — ./ai, ./gen, ./lineup, ./rng, ./types, ./util

Symbols — YOUTH_LG, isYouth, onMarket, youthPlayer, SHAPE, youthBoy, born, age, p, fillYouth, YouthEdit, editYouthPlayer, role, ovr, addYouthPlayer, t, used, removeYouthPlayer, renameYouthTeam

## [src/main.tsx](../src/main.tsx)

Imports — react, react-dom/client, @fontsource-variable/inter, @fontsource-variable/oswald, ./index.css, ./liquid.css, ./detail.css, ./arena/arena.css, ./ui/effects, ./App, ./arena/Squad, virtual:pwa-register, ./store/cloud, ./ui/viewport, ./store/game, ./store/nav, ./arena/Benchmark, ./engine/world

Symbols — check, root, params, preview, L

## [src/persistence/cloud.ts](../src/persistence/cloud.ts)

Imports — ../engine/types

Symbols — ALPHABET, CODE_LEN, CHUNK, newCode, r, showCode, parseCode, c, CloudError, project, env, j, m, base, p, Fields, call, t, RoomMeta, str, int, metaOf, f, n, s, getRoom, doc, roomMeta, pushRoom, b, cur, bytes, rev, meta, pre, pullRoom, parts, data, L, gzip, stream, gunzip, concat, out, toB64, fromB64, bin, LINKS, RoomLink, readLinks, roomLink, setRoomLink, all

## [src/persistence/db.ts](../src/persistence/db.ts)

Imports — dexie, ../engine/types

Symbols — SaveMeta, DB, db, LAST, lastSaveId, setLast, saveLeague, meta, loadLeague, b, listSaves, deleteSave, requestPersistence, exportFile, blob, name, file, nav, download, a, importFile, text, L

## [src/store/cloud.ts](../src/store/cloud.ts)

Imports — zustand, ../engine/types, ../persistence/db, ../persistence/cloud, ./game

Symbols — Conflict, CloudState, useCloud, patch, PUSH_DELAY, current, message, afterSave, link, serial, pushNow, t, c, meta, remote, pullIfNewer, takeRemote, resolveConflict, createRoom, code, joinRoom, saveId, leaveRoom, installCloudSync

## [src/store/game.ts](../src/store/game.ts)

Imports — zustand, ../engine/types, ../engine/world, ../engine/season, ../engine/extras, ../engine/intl, ../persistence/db, ./nav, ./cloud

Symbols — SimMode, SimResult, SimState, Toast, GameState, ALWAYS, EVENT, applyTheme, root, t, lum, accent, resultOf, mine, useGame, w, res, json, L, id, saveId, sim, stopSet, r, hit, s, onStop, nav, afterStop, game, useL

## [src/store/nav.ts](../src/store/nav.ts)

Imports — zustand

Symbols — Tab, Route, ROOT, root, NavState, useNav, base, currentRoute, s, st

## [src/ui/calm.ts](../src/ui/calm.ts)

Imports — react, ../store/game

Symbols — same, useCalm, running, ref, c, Entry, reports, useReport, league, version, inputs, hit, value

## [src/ui/components/Choice.tsx](../src/ui/components/Choice.tsx)

Imports — react, ./shell, ./kit, ./media, ../../engine/types, ../../engine/util, ../format, ../../engine/legacy

Symbols — Entry, Choice, current, normalized, results, face, PlayerChoice, scenarios, ScenarioChoice

## [src/ui/components/Desk.tsx](../src/ui/components/Desk.tsx)

Imports — react, ../../store/game, ../../store/nav, ../../engine/lineup, ../../engine/util, ./media, ./shell, ../format, ../../engine/season, ../../engine/ucl

Symbols — normalize, Finder, Results, L, q, teams, people, visit, Schedule, games, home, Brief, roster, items

## [src/ui/components/Formation.tsx](../src/ui/components/Formation.tsx)

Imports — react, ../../engine/lineup, ../../engine/types, ../../store/nav, ../format, ./charts, ./PlayerCard

Symbols — cardXY, roles, count, fullBacks, spread, Y, X, seen, k, usePitchBox, box, el, ro, Pitch, PitchTag, TeamPitch, push, ln, xy, bench, p, style

## [src/ui/components/Medical.tsx](../src/ui/components/Medical.tsx)

Imports — react, ../../engine/medical, ../../engine/types, ../../store/game, ../../store/nav, ./kit, ./media, ../format

Symbols — plural, a, matchesRu, MedicalCard, push, t, ver, list, xi

## [src/ui/components/NewPlayer.tsx](../src/ui/components/NewPlayer.tsx)

Imports — react, ../../engine/gen, ../../engine/types, ../../store/game, ../../store/nav, ../format, ./kit, ./shell

Symbols — ROLES, field, label, portrait, url, img, W, cw, sx, c, NewPlayerSheet, L, act, toast, push, file, pickPhoto, save, p

## [src/ui/components/PlayerCard.tsx](../src/ui/components/PlayerCard.tsx)

Imports — motion/react, ../../engine/ucl, react, ../../engine/types, ../../store/game, ../format, ./kit, ./media

Symbols — LOOK, SPARKLES, Decor, c, Photo, src, fail, surname, HOLO, Shield, TierBadge, PlayerCard, t, tier, look, box, el, io, mx, rx, ry, glareX, W, attrs, r, glow, onMove, b, reset, fade, MiniCard, ArenaFace, PitchCard, lg, v, EmptyCard

## [src/ui/components/Pulse.tsx](../src/ui/components/Pulse.tsx)

Imports — react, ../../engine/types

Symbols — Pulse, duration, moments, selected

## [src/ui/components/Rooms.tsx](../src/ui/components/Rooms.tsx)

Imports — react, ../../store/game, ../../store/cloud, ../../persistence/cloud, ./kit, ./shell, ../format

Symbols — ago, m, RoomSettings, saveId, toast, link, share, text, JoinRoomSheet, busy, code, go, L, ConflictDialog, conflict

## [src/ui/components/Sidebar.tsx](../src/ui/components/Sidebar.tsx)

Imports — motion/react, ../../engine/ucl, react, ../../store/game, ../../store/nav, ../../engine/leagues, ../../engine/season, ../format, ./kit, ./media, ./shell, ../screens/SimOverlay

Symbols — Sidebar, L, sim, simulate, stop, tab, setTab, t, ng, active

## [src/ui/components/SwapSheet.tsx](../src/ui/components/SwapSheet.tsx)

Imports — react, ../../engine/lineup, ../../engine/swaps, ../../engine/transfers, ../../engine/types, ../../store/game, ../../store/nav, ../format, ./kit, ./shell

Symbols — SwapSheet, act, push, me, club, ask, mine, step, worth, gap, flip, maxPay, maxGet, send, on, b

## [src/ui/components/charts.tsx](../src/ui/components/charts.tsx)

Imports — motion/react, react

Symbols — Sparkline, min, pts, d, Momentum, max, PitchSvg, id, u, W, M, field, turn, goal, ShotMap, isH, x, r, Ring

## [src/ui/components/kit.tsx](../src/ui/components/kit.tsx)

Imports — motion/react, react, ../format

Symbols — cx, BtnVariant, Button, sizes, variants, Card, SectionTitle, Segmented, id, Chips, Meter, w, Stat, Ovr, c, Empty, Pill, Row, Divider, Chevron, Delta, Spinner

## [src/ui/components/media.tsx](../src/ui/components/media.tsx)

Imports — react, ../../engine/ucl, ../../store/game, ../../store/nav, ../../engine/types, ../format, ../../engine/intl, ./kit

Symbols — lum, inkOn, TeamBadge, L, t, crestUrl, DrawnBadge, a, uid, ISO_ALIAS, isoOf, e, ri, tags, Flag, iso, Kit, PlayerKit, Silhouette, initials, clubBase, clubAccent, HEAD_FADE, PlayerPhoto, src, bg, StatusDots, PlayerRow, push, OddsBar, p

## [src/ui/components/shell.tsx](../src/ui/components/shell.tsx)

Imports — motion/react, react, react-dom, ../../store/nav, ../../store/game, ./kit, ../keep

Symbols — DESKTOP, subscribeDesktop, m, useDesktop, Icon, p, Screen, pop, canBack, showBack, routeKey, mainRef, touch, top, s, y, t, TABS, TabBar, tab, setTab, active, Sheet, desktop, h, Toasts, toasts, Dialog

## [src/ui/effects.tsx](../src/ui/effects.tsx)

Imports — motion/react, react, zustand, ../store/game

Symbols — key, initial, useEffects, Effects, lite, sim, reduced, root

## [src/ui/format.ts](../src/ui/format.ts)

Imports — ../engine/leagues, ../engine/types, ../engine/util, ../engine/intl

Symbols — HAS_FLAGS, flag, moneyStep, raw, pow, m, POS_RU, POS_FULL, ROLE_RU, ROLE_FULL, ATTR_RU, ATTR_SHORT, FOOT_RU, MONTHS, MONTHS_FULL, DOW, dateShort, dateLong, dowRu, playerAge, plural, a, TIERS, Tier, TIER_ORDER, tierOf, SPECIAL, cardOf, age, peak, recent, won, ovrColor, phaseLabel, t, c, teamName, recordStr, pct, clubLabel, fitColor, photoUrl, potLabel, spread

## [src/ui/keep.ts](../src/ui/keep.ts)

Imports — react, ../store/nav

Symbols — mem, RouteKey, useKeep, id, set, next, scrollOf, saveScroll, live, keepFor

## [src/ui/pitch/TV.tsx](../src/ui/pitch/TV.tsx)

Imports — ../../engine/field, react, ../../engine/broadcast, ../../engine/match, ../../engine/types, ../../engine/util, ../effects, ../components/shell, ./tv.css, ./stadium

Symbols — kits, rgb, dist, home, away, drawRadar, ctx, replayFrame, i, mix, ball, team, q, turn, TV, weather, canvas, radar, title, wide, lite, state, colors, el, fail, resize, step, s, source, film, length, pose, player, titleText, b, outcome, text, label, t, Highlights, play

## [src/ui/pitch/players.ts](../src/ui/pitch/players.ts)

Imports — three, ../../engine/field, ../../engine/util

Symbols — Ring, sculpt, pos, a, k, geo, normals, l, squadRenderer, cloth, batches, projected, soft, project, batch, mesh, shade, n, atlas, g, texture, jersey, torso, cells, shirts, head, hair, shorts, calf, boot, tube, detail, root, skinTone, styles, bootColors, cache, put, idx, draw, key, fresh, active, numbers, id, shirt, dark, accent, trim, skin, number, start, run, cheer, fall, dive, gait, phase, pitch, h, hip, top, side, theta, swing, kick, ankleZ, ankleY, dist, mid, thigh, ky, fy, arm, elbow, spread, sx, ex, hsl

## [src/ui/pitch/stadium.ts](../src/ui/pitch/stadium.ts)

Imports — ./surface, ../../engine/football, ./players, ./stands, ../../engine/field, three, ../../engine/broadcast, ../../engine/util

Symbols — turf, el, g, noise, x, patch, shade, roof, arc, tex, stadium, overcast, renderer, scene, haze, drops, sun, map, plane, cube, arena, helper, add, lines, z, box, n, releaseStands, squad, ad, ctx, adMap, boards, net, pen, shadowMap, shadows, shadow, leather, ball, ring, resize, w, observer, draw, b, team, f, dive, save, lean, running, dir, aim, phase, contact, kick, strands, renderFrame, elapsed, blend, active, aspect, s, k, rise, age, pulse, radius, amp

## [src/ui/pitch/stands.ts](../src/ui/pitch/stands.ts)

Imports — three

Symbols — stands, rand, el, g, shirts, skin, y, x, top, c, face, raised, shade, crowd, mat, geo, rail, length, floor, tier, depth, ledge, matchBall, ctx, map

## [src/ui/pitch/surface.ts](../src/ui/pitch/surface.ts)

Imports — three, ../../engine/football

Symbols — surface, wet, cloudy, mat, data, noise, grain, rainfall, lines, x, geometry, clock

## [src/ui/routes.tsx](../src/ui/routes.tsx)

Imports — react, ./screens/Office, ./screens/Roster, ./screens/Player, ./screens/Market, ./screens/Negotiate, ./screens/League, ./screens/Match, ./screens/Youth, ./screens/Club, ./screens/More

Symbols — RouteComp, ROUTES, MODALS

## [src/ui/screens/Club.tsx](../src/ui/screens/Club.tsx)

Imports — ../components/Desk, ../../store/game, ../../store/nav, ../../engine/club, ../../engine/loans, ../../engine/leagues, ../../engine/stats, ../../engine/util, ../../engine/medical, ../../engine/types, ../components/kit, ../components/shell, ../components/media, ../format

Symbols — ClubScreen, L, act, toast, push, t, tr, set, I, rec, grow, loans, f, lvl, block, cost, club, st, Effect

## [src/ui/screens/Director.tsx](../src/ui/screens/Director.tsx)

Imports — ../../store/game, ../keep, ../../engine/lineup, ../../engine/util, ../../engine/legacy, ../../engine/types, ../components/Choice

Symbols — Director, L, act, roster, morale, c, options, seniors, juniors, pick, player, select, name, value

## [src/ui/screens/League.tsx](../src/ui/screens/League.tsx)

Imports — react, ../../store/game, ../../store/nav, ../calm, ../../engine/leagues, ../../engine/lineup, ../../engine/projection, ../../engine/standings, ../../engine/stats, ../../engine/types, ../../engine/ucl, ./Ucl, ../components/kit, ../components/shell, ../components/media, ../components/Formation, ../format, ../../engine/intl, ../keep

Symbols — TabId, LeagueScreen, L, chips, holder, russian, Table, push, table, cfg, odds, n, up, zone, GameRow, openModal, mine, Games, games, rounds, cur, next, list, Leaders, key, CupView, cup, ties, TeamScreen, t, sq, roles, sub, Mini

## [src/ui/screens/LiveMatch.tsx](../src/ui/screens/LiveMatch.tsx)

Imports — react, ../../arena/Play, ../../engine/football, ../pitch/TV, ./Playback, ../../engine/moments, ../../engine/field, ../components/Pulse, motion/react, ../../engine/season, ../../engine/ucl, ../../engine/match, ../../engine/types, ../../store/game, ../components/kit, ../components/shell, ../components/media, ../format, ../sound

Symbols — Play, EVENT_ICON, running, LiveMatchScreen, L, act, toast, g, live, seek, home, H, pitch, controls, seconds, clock, interval, finish, advance, hit, update, result, score, mineGoals, opp, poss, setTactic, count, shown, events, SubSheet, v, fresh, f, EventFeed, isHome, big

## [src/ui/screens/Market.tsx](../src/ui/screens/Market.tsx)

Imports — react, ../../store/game, ../../engine/advice, ../../engine/sale, ../../store/nav, ../calm, ../../engine/leagues, ../../engine/transfers, ../../engine/contracts, ../../engine/lineup, ../../engine/types, ../components/kit, ../components/shell, ../components/media, ../format, ../components/PlayerCard, ../keep

Symbols — TabId, Market, L, me, incoming, swaps, fl, AGE_LO, ageLabel, LINE_ROLES, Search, setPos, ver, out, deals, s, p, a, d, by, key, pages, page, SORTS, LGS, flip, active, toggle, SwapOfferCard, act, toast, push, theirs, cash, getVal, ratio, block, Swaps, offers, Offers, talks, mine, v, OwnedLine, t, buy, i, place, absent, diff, CounterSheet, step, min, max, risky, send, Shortlist, ps, Log, list, CHANCE, ALL_ROLES, AdviceTab, adv, sell, weak, weakP, sections, teamPowerText, AdviceRow, sub, OFFER_VERDICT, SellRow

## [src/ui/screens/Match.tsx](../src/ui/screens/Match.tsx)

Imports — ../../engine/football, ../pitch/TV, ../components/Pulse, react, ../../engine/ucl, motion/react, ../../store/game, ./LiveMatch, ../../store/nav, ../../engine/season, ../components/kit, ../components/shell, ../components/media, ../components/charts, ../format, ../sound

Symbols — ICON, MatchScreen, L, MatchReview, closeModal, close, push, g, box, total, live, id, shown, goalsNow, H, last, score, r, comp, rows, home, big, Stat, sum

## [src/ui/screens/Menu.tsx](../src/ui/screens/Menu.tsx)

Imports — ../components/Choice, ../../engine/legacy, react, motion/react, ../../store/game, ../../persistence/db, ../../engine/leagues, ../../engine/types, ../../engine/world, ../components/kit, ../components/shell, ../components/media, ../components/Rooms, ../format

Symbols — Menu, file, refresh, last, f, NewCareer, info, m, by, val, top, teams, sel, inf, active, Toggle

## [src/ui/screens/More.tsx](../src/ui/screens/More.tsx)

Imports — ../components/Desk, ../../engine/leagues, ../../engine/club, ../../engine/types, react, ./Ucl, motion/react, ../../store/game, ../../store/nav, ../../persistence/db, ../../engine/transfers, ../../engine/ai, ../../engine/contracts, ../../engine/renewals, ../../engine/intl, ../../engine/lineup, ../../engine/world, ../../engine/owner, ../components/kit, ../effects, ../components/shell, ../components/Rooms, ../components/media, ../format, ../../engine/util, ../keep

Symbols — TILES, MoreScreen, L, push, quit, badge, InboxScreen, act, nav, follow, NEWS_ICON, NewsScreen, list, FinanceScreen, t, sq, bill, lim, WageRaise, toast, room, steps, raise, ScreenInfo, probe, cs, standalone, HistoryScreen, CareerScreen, take, old, g, SettingsScreen, save, s, T, on, world, STAGE, IntlRow, TournamentView, ko, mine, IntlScreen, year, nextYear, CelebrationModal, close, cup, isOn, Switch, VERDICT_COLOR, Renewals, ver, cases, groups, RenewalSheet

## [src/ui/screens/Negotiate.tsx](../src/ui/screens/Negotiate.tsx)

Imports — react, ../../store/game, ../../store/nav, ../../engine/contracts, ../../engine/transfers, ../components/kit, ../components/shell, ../components/media, ../format, ../keep

Symbols — NegotiateScreen, L, act, toast, pop, p, n, me, market, bill, kind, step, max, send, r

## [src/ui/screens/Office.tsx](../src/ui/screens/Office.tsx)

Imports — ../components/Desk, ./Director, motion/react, ../../engine/ucl, ./Ucl, react, ../../store/game, ../../store/nav, ../../engine/leagues, ../../engine/lineup, ../../workers/useForecast, ../../engine/season, ../../engine/standings, ../../engine/news, ../../engine/contracts, ../../engine/ai, ../components/kit, ../components/shell, ../components/media, ../components/charts, ../format, ./SimOverlay, ../../engine/advice, ../../engine/bestxi, ../keep, ../components/PlayerCard, ../components/Medical, ../calm

Symbols — Office, L, push, go, openModal, t, ng, lim, opp, home, unread, recent, valid, cfg, place, simulate, r, UclCard, u, stage, next, UclWatch, order, me, played, first, cup, lead, status, why, Side, AdviceCard, ver, adv, top, out, open, BestLineupButton, act, toast, best, before, after

## [src/ui/screens/Playback.tsx](../src/ui/screens/Playback.tsx)

Imports — ../../engine/moments, ../components/kit, ../components/shell

Symbols — keys, pref, readMoments, saved, result, Playback, save, seconds, on

## [src/ui/screens/Player.tsx](../src/ui/screens/Player.tsx)

Imports — ../../engine/football, ../../engine/legacy, ../../engine/style, ../../engine/medical, ../../engine/util, ../components/Medical, ../../engine/loans, react, ../../engine/renewals, ../../engine/sale, ../components/SwapSheet, ./More, ../../store/game, ../../engine/ucl, ../../store/nav, ../../engine/contracts, ../../engine/leagues, ../../engine/transfers, ../../engine/stats, ../../engine/types, ../components/kit, ../components/shell, ../components/media, ../components/PlayerCard, ../components/charts, ../format, ../keep, ../calm

Symbols — OUT, KEEP, MEDAL, TOUR, Tab, PlayerScreen, L, act, p, desktop, t, shortlisted, Badges, items, Facts, age, Actions, toast, push, mine, blocked, btns, extra, club, bar, LoanSheet, targets, Info, a, keys, Stats, seasons, c, s, ContractTab, ver, rc, sv, vo, ValueCard, o, how, max, Mini, BidSheet, me, step, bid, middle, want, rank, hint

## [src/ui/screens/Roster.tsx](../src/ui/screens/Roster.tsx)

Imports — ../../arena/Squad, ../components/Desk, motion/react, react, ../../store/game, ../../store/nav, ../../engine/ai, ../../engine/bestxi, ../../engine/contracts, ../../engine/leagues, ../../engine/lineup, ../../engine/types, ../components/kit, ../components/shell, ../components/media, ../components/PlayerCard, ../components/Formation, ../format, ../keep, ../../engine/loans, ../components/NewPlayer

Symbols — TabId, Roster, L, t, sq, push, edit, SquadList, xi, loans, lim, foreign, badge, row, sorted, Zone, Sel, PitchEditor, act, toast, ln, roles, xy, fOn, valid, s, inXI, reserves, manual, ok, covers, refuse, swap, zones, incoming, toXI, l, put, arr, out, covered, setBackup, b, backups, pinnedIds, pinned, togglePin, on, tap, a, setForm, left, p, candidates, selP, isSel, controls, style, rating, at, can, BackupSheet, i, role, cur, list, BestSheet, apply, top, d, ins, outs

## [src/ui/screens/SimOverlay.tsx](../src/ui/screens/SimOverlay.tsx)

Imports — motion/react, ../../engine/ucl, react, ../../store/game, ../../engine/season, ../../engine/leagues, ../format, ../components/shell, ../components/kit

Symbols — SimOverlay, sim, L, stop, w, SimOption, SimSheet, simulate, ng, options, SimDock

## [src/ui/screens/Ucl.tsx](../src/ui/screens/Ucl.tsx)

Imports — react, ../../store/nav, ../../engine/leagues, ../../engine/stats, ../../engine/types, ../../engine/ucl, ../components/kit, ../components/media, ../format, ../keep, ./League

Symbols — UclTab, Tab, UCL_TABS, uclDefaultTab, openUcl, nav, root, UclView, u, ZONE, Table, push, order, mine, t, MyPath, next, out, opp, Games, cup, games, stages, i, cur, list, days, Bracket, rounds, TieRow, openModal, legs, played, gh, last, H, open, Scorers, key

## [src/ui/screens/Youth.tsx](../src/ui/screens/Youth.tsx)

Imports — react, ../../store/game, ../../engine/lineup, ../../engine/types, ../../engine/youth, ../components/kit, ../components/shell, ../components/media, ../format

Symbols — ROLES, ORDER, field, YouthScreen, L, act, toast, t, sq, add, list, EditSheet

## [src/ui/sound.ts](../src/ui/sound.ts)

Imports — —

Symbols — ac, C, horn, c, t, gain, filter, o, chime, g

## [src/ui/viewport.ts](../src/ui/viewport.ts)

Imports — —

Symbols — standalone, typing, el, installViewportFix, portrait, expected, remeasure, root, scrolled, soon

## [src/workers/days.worker.ts](../src/workers/days.worker.ts)

Imports — ../engine/world, ../engine/season

Symbols — L, start

## [src/workers/forecast.ts](../src/workers/forecast.ts)

Imports — ../engine/projection, ../engine/match, ../engine/leagues, ../engine/standings, ../engine/types

Symbols — fixture, sides, players, predict, pack, teams, games, data, ratings, a, Packet, decode, out, compact, r, draw, u, p, k, kernel, api, v

## [src/workers/office.worker.ts](../src/workers/office.worker.ts)

Imports — ./forecast, ./forecast.wasm?url&no-inline

Symbols — Job, start, backend, so, seasonMs, odds

## [src/workers/useForecast.ts](../src/workers/useForecast.ts)

Imports — react, ../store/game, ./forecast, ../engine/projection, ../engine/types

Symbols — Answer, cache, useForecast, ver, hit, t, finish, result, fallback, timer, season

## [tests/broadcast.test.ts](../tests/broadcast.test.ts)

Imports — node:fs, vitest, ../src/engine/world, ../src/engine/match, ../src/engine/projection, ../src/engine/rng, ../src/engine/broadcast

Symbols — world, L, scores, h, live, team, shots, before, make, c, end

## [tests/control.test.ts](../tests/control.test.ts)

Imports — vitest, node:fs, ../src/engine/world, ../src/engine/match, ../src/engine/projection

Symbols — L, match, m

## [tests/engine.test.ts](../tests/engine.test.ts)

Imports — node:fs, node:path, vitest, ../src/engine/leagues, ../src/engine/lineup, ../src/engine/match, ../src/engine/projection, ../src/engine/rng, ../src/engine/season, ../src/engine/transfers, ../src/engine/swaps, ../src/engine/contracts, ../src/engine/advice, ../src/engine/ai, ../src/engine/bestxi, ../src/engine/renewals, ../src/engine/sale, ../src/engine/types, ../src/engine/world, ../src/engine/youth, ../src/engine/gen, ../src/engine/extras, ../src/engine/intl, ../src/engine/util, ../src/engine/cup, ../src/engine/club, ../src/engine/progression, ../src/engine/loans, ../src/engine/offseason, ../src/engine/standings, ../src/engine/ucl

Symbols — career, playUntilUserGame, r, L, youth, sq, lim, t, roles, st, reserve, picked, starters, subs, day, hurt, r2, now, stand, other, benched, out, opp, box, count, real, g, before, mineBefore, powerBefore, reserves, order, after, mineAfter, mc, q, src, dir, hits, a, run, me, target, from, n, ask, floor, low, asks, filler, fa, p, until, t0, adv, top, auto, starter, best, pinned, sent, setup, slot, backup, others, shrink, left, playOut, h, T, yamal, mine, old, age0, mineBd, gone, goneId, ret, young, y, o, made, b, star, kid, normal, all, club, give, first, pays, L2, extra, b0, ln, bench, swap, bill, ok, toDate, cs, wages, off, offer, rank, v, list, max, injure, healthy, checkLeaguePhase, potOf, ctry, per, clubs, finish, rest, rpl, ties, sizes, lg, down, at, cup, r1, tier, g0, near, adult, u, games, ids, pots, pairs, md, on, late, r16, half, final, light, hard, ai, clone, base, trained, lvl, cost, targets, to, live, shots, m, inn, g2

## [tests/field.test.ts](../tests/field.test.ts)

Imports — ../src/engine/moments, node:fs, vitest, ../src/engine/world, ../src/engine/projection, ../src/engine/match, ../src/engine/rng, ../src/engine/field

Symbols — world, L, make, run, live, shot, r, team, other, direct, hits, event, frames

## [tests/forecast.test.ts](../tests/forecast.test.ts)

Imports — vitest, node:fs, ../src/engine/world, ../src/engine/projection, ../src/workers/forecast, ../src/engine/season

Symbols — world, wasm, L, target, g

## [tests/intelligence.test.ts](../tests/intelligence.test.ts)

Imports — vitest, node:fs, ../src/engine/world, ../src/engine/season, ../src/engine/football

Symbols — world, L, game, W, quick, watched, live, facts

## [tests/legacy.test.ts](../tests/legacy.test.ts)

Imports — node:fs, vitest, ../src/engine/world, ../src/engine/legacy, ../src/engine/match, ../src/engine/projection, ../src/engine/lineup, ../src/engine/style

Symbols — world, career, L, box, game, trust, p
