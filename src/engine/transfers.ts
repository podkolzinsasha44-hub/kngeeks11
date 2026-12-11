import { depart } from './legacy';
// Transfer market: prices, bids, AI clubs buying and selling, free agents, loans.
// AI clubs follow the same rules as the user: budgets, wage limits, foreign-player limits, windows.
import { canRegister, interest, offerContract, signContract, startTalks, wageBill, wageFor, type TalkResult } from './contracts';
import { foreignLimit, isForeign, windowOpen } from './leagues';
import { FORMATIONS, autoLineup, available, slotRating, squad, touchSquads } from './lineup';
import { staffLineup } from './bestxi';
import { acceptSwapOffer, swapCashText, swapFor, userRegular } from './swaps';
import { pushMsg, pushNews, social } from './news';
import { avgRating, seasonTotal } from './stats';
import { hash01, int, next, pick, shuffle } from './rng';
import type { League, Player, Team, TransferOffer } from './types';
import { isYouth, onMarket, youthBoy, youthPlayer } from './youth';
import { addDays, ageOn, clamp, dispName, MIN_VALUE, money, roundMoney } from './util';

const round = roundMoney;

/**
 * Why the user's player cannot be sold, put on the transfer list or released right now, or null. An injured or
 * suspended player is only out for a while: he keeps his place in the plans and no club signs him until he is back.
 */
export function saleBlock(p: Player): string | null {
  if (p.inj) return `${dispName(p)} травмирован (${p.inj.type.toLowerCase()}, ещё ${p.inj.days} дн.) — продать, выставить на трансфер или отпустить можно после выздоровления`;
  const n = p.susp ?? 0;
  if (n > 0) return `${dispName(p)} дисквалифицирован (${n} ${n === 1 ? 'матч' : n < 5 ? 'матча' : 'матчей'}) — продать, выставить на трансфер или отпустить можно после дисквалификации`;
  return null;
}

/** The user puts a player on the transfer list or takes him off it; returns the text for the user. */
export function setListed(p: Player, on: boolean): string {
  if (on) {
    const block = saleBlock(p);
    if (block) return block;
  }
  p.listed = on;
  return on ? `${dispName(p)} выставлен на трансфер — клубы будут присылать предложения` : `${dispName(p)} снят с трансфера`;
}

/** Rank of the player inside his squad by rating (0 = the best). */
export function squadRank(L: League, p: Player) {
  if (!p.team) return 99;
  return squad(L, p.team).filter((x) => x.ovr > p.ovr).length;
}

/** What the owner club wants for the player from this buyer. */
export function askingPrice(L: League, p: Player, buyer: Team): number {
  const seller = p.team ? L.teams[p.team] : null;
  if (!seller) return round(p.val * 1.2);
  const rank = squadRank(L, p);
  let m = rank < 2 ? 1.55 : rank < 5 ? 1.38 : rank < 11 ? 1.22 : rank < 16 ? 1.05 : 0.9;
  const age = ageOn(p.bd, L.date);
  if (seller.strategy === 'contend' && rank < 11) m *= 1.1;
  if (seller.strategy === 'rebuild' && age >= 28) m *= 0.85;
  if (p.listed) m = Math.min(m, 1) * 0.82;
  if (p.wantsOut) m *= 0.85;
  if (age <= 21 && p.pot - p.ovr >= 8) m *= 1.2;
  if (seller.lg === buyer.lg && Math.abs(seller.rep - buyer.rep) < 8) m *= 1.12;
  // Richer buyers are asked for more.
  if (buyer.rep > seller.rep + 12) m *= 1.1;
  if (buyer.id === L.user) m *= L.settings.difficulty === 'rookie' ? 0.9 : L.settings.difficulty === 'hard' ? 1.12 : 1;
  if (buyer.id === L.user) m *= 1 + (50 - seller.rel) / 400;
  return round(p.val * m);
}

export function record(L: League, p: Player, from: string | null, to: string, fee: number) {
  if (from === L.user) depart(L, p);
  const user = to === L.user || from === L.user;
  const ratio = fee / Math.max(MIN_VALUE, p.val);
  const grade = to === L.user ? (ratio < 0.8 ? 'A' : ratio < 1.1 ? 'B' : ratio < 1.5 ? 'C' : 'D') : from === L.user ? (ratio > 1.4 ? 'A' : ratio > 1.05 ? 'B' : ratio > 0.8 ? 'C' : 'D') : undefined;
  L.transfers.unshift({ id: L.nextMsgId++, date: L.date, season: L.season, player: p.id, name: dispName(p), from, to, fee, user, grade });
  if (L.transfers.length > 300) L.transfers.length = 300;
}

/** What the user's club paid for its player, or null if he was there when the career began. */
export function purchaseOf(L: League, p: Player): { fee: number; date: string; from: string | null } | null {
  if (p.team !== L.user) return null;
  if (p.bought) return p.bought;
  // Saves from before the field: the transfer log (it keeps the latest 300 deals).
  const r = L.transfers.find((x) => x.player === p.id && x.to === L.user && !x.loan);
  return r ? { fee: r.fee, date: r.date, from: r.from ? L.teams[r.from]?.ru ?? null : null } : null;
}

/** Moves the player and the money. The contract is signed separately (signContract). */
export function completeTransfer(L: League, p: Player, to: Team, fee: number, wage: number, years: number) {
  const from = p.team && !p.loan ? L.teams[p.team] : null;
  const fromName = from ? `«${from.ru}»` : p.ext ? p.ext : 'статус свободного агента';
  to.budget -= fee;
  if (from) from.budget += fee;
  if (from?.id === L.user) { L.seasonLog.sold++; L.seasonLog.earned += fee; }
  if (to.id === L.user) L.seasonLog.spent += fee;
  record(L, p, from?.id ?? null, to.id, fee);
  if (to.id === L.user) p.bought = { fee, date: L.date, from: from?.ru ?? (p.team ? null : p.ext ?? null) };
  else delete p.bought;
  const oldTeam = from;
  signContract(L, p, to, wage, years);
  const big = fee >= 8e6 || p.ovr >= 82;
  if (big || to.id === L.user || from?.id === L.user || to.lg === L.teams[L.user]?.lg) {
    pushNews(L, { kind: 'transfer', title: `${dispName(p)}: ${fromName} → «${to.ru}»${fee ? ` за ${money(fee)}` : ' (свободный агент)'}`, team: to.id, players: [p.id], important: big && (to.id === L.user || from?.id === L.user) });
  }
  if (oldTeam && oldTeam.id !== L.user) autoLineup(L, oldTeam);
  if (to.id !== L.user) autoLineup(L, to);
}

// ----- the user buys ---------------------------------------------------------------------------

export interface BidResult { status: TransferOffer['status']; text: string; ask?: number; final?: boolean; left?: number }

/** How many times a selling club comes down before its last word. */
export const HAGGLE_ROUNDS = 3;

/**
 * The least a club takes for the player from the user: key players hardly any less than the asking price,
 * a player the club wants to sell (listed, wants out) or a squad player noticeably less. Good relations help.
 */
export function sellerFloor(L: League, p: Player, ask: number): number {
  const seller = p.team ? L.teams[p.team] : null;
  const rank = seller ? squadRank(L, p) : 20;
  let f = rank < 5 ? 0.9 : rank < 11 ? 0.86 : 0.82;
  if (p.listed || p.wantsOut) f -= 0.05;
  if (seller && seller.rel > 60) f -= 0.02;
  return round(Math.min(ask, Math.max(p.val * 0.8, ask * f)));
}

/** The user bids for a player of another club (or of a club outside the simulated leagues). */
export function userBid(L: League, pid: number, fee: number): BidResult {
  const p = L.players[pid];
  const me = L.teams[L.user];
  const seller = p.team ? L.teams[p.team] : null;
  if (youthPlayer(L, p) || isYouth(me)) return { status: 'rejected', text: 'Юношеские команды в трансферах не участвуют.' };
  if (!windowOpen(L)) return { status: 'rejected', text: 'Трансферное окно закрыто. Вне окна можно подписывать только свободных агентов.' };
  if (fee > me.budget) return { status: 'rejected', text: `На трансферы осталось ${money(me.budget)}.` };
  if (p.loan) return { status: 'rejected', text: 'Игрок в аренде — переговоры возможны после её окончания.' };
  if (interest(L, p, me) < 0.35) return { status: 'rejected', text: `${dispName(p)} не рассматривает переход в «${me.ru}»: уровень клуба ниже его амбиций.` };
  const ask = askingPrice(L, p, me);
  const floor = sellerFloor(L, p, ask);
  const who = seller ? `«${seller.ru}»` : p.ext ?? 'Клуб';
  // Haggling goes on from where it stopped (within the week the offer stands).
  const prev = L.offers.find((o) => o.player === pid && o.from === me.id && o.status === 'countered' && o.expires >= L.date);
  const cur = Math.max(floor, Math.min(ask, prev?.ask ?? ask));
  const rounds = prev?.rounds ?? 0;
  const off: TransferOffer = { id: L.nextMsgId++, date: L.date, player: pid, from: me.id, to: seller?.id ?? '', fee, status: 'pending', expires: addDays(L.date, 7) };
  L.offers = L.offers.filter((o) => !(o.player === pid && o.from === me.id));
  L.offers.push(off);
  // Close enough to what the club now asks: it takes the bid.
  if (fee >= cur || (fee >= floor && cur - fee <= ask * 0.02)) {
    off.status = 'accepted';
    startTalks(L, p, me.id, 'transfer', fee);
    return { status: 'accepted', text: `${who} принимает предложение ${money(fee)}. Теперь нужно договориться с игроком.` };
  }
  if (fee >= floor * 0.8) {
    off.status = 'countered';
    off.rounds = rounds + 1;
    // Each round the club meets the bid a little less: half the gap, then 40%, then 30%; after that — its last word.
    const share = [0.5, 0.4, 0.3][rounds] ?? 0;
    const next = Math.max(floor, round(cur - (cur - Math.max(fee, floor)) * share));
    off.ask = next;
    const left = Math.max(0, HAGGLE_ROUNDS - off.rounds);
    if (!share || next >= cur) return { status: 'countered', ask: next, final: true, left: 0, text: `${who}: «${money(next)} — наше последнее слово».` };
    return { status: 'countered', ask: next, left, text: rounds === 0 && next === cur ? `${who}: «За ${money(next)} договоримся».` : `${who}: «Можем уступить: ${money(next)}${left ? '' : ' — и это последнее слово'}».`, final: !left };
  }
  off.status = 'rejected';
  if (seller) seller.rel = clamp(seller.rel - (fee < ask * 0.4 ? 4 : 1), 0, 100);
  return { status: 'rejected', text: `${who} отклоняет предложение: сумма слишком далека от оценки клуба.` };
}

/** Called when contract talks of a transfer end with a signature. */
export function finishUserTransfer(L: League, pid: number, wage: number, years: number) {
  const p = L.players[pid];
  const off = L.offers.find((o) => o.player === pid && o.from === L.user && o.status === 'accepted');
  const fee = off?.fee ?? 0;
  if (off) off.status = 'done';
  completeTransfer(L, p, L.teams[L.user], fee, wage, years);
  L.offers = L.offers.filter((o) => o !== off);
}

/** One round of contract talks; when the player agrees the deal is completed according to its kind. */
export function negotiate(L: League, pid: number, wage: number, years: number): TalkResult {
  const n = L.negotiations[pid];
  if (!n) return { status: 'broken', text: 'Переговоры не ведутся.' };
  const r = offerContract(L, n, wage, years);
  if (r.status !== 'signed') return r;
  const p = L.players[pid], t = L.teams[n.team];
  if (n.kind === 'extend') signContract(L, p, t, wage, years);
  else if (n.kind === 'transfer') finishUserTransfer(L, pid, wage, years);
  else completeTransfer(L, p, t, 0, wage, years);
  return { status: 'signed', text: `${dispName(p)} подписывает контракт: ${money(wage)} в год до лета ${p.c!.until} года.` };
}

// ----- AI clubs buy from the user --------------------------------------------------------------

/** The player would be among the regulars of this club (only such clubs bid for the user's players). */
export function wouldStart(L: League, t: Team, p: Player) {
  const sq = squad(L, t.id).filter((x) => x.pos === p.pos).sort((a, b) => b.ovr - a.ovr);
  const n = p.pos === 'G' ? 1 : p.pos === 'D' ? 4 : p.pos === 'M' ? 4 : 3;
  return sq.filter((x) => x.ovr >= p.ovr).length < n + 1;
}

function offersToUser(L: League) {
  const mine = squad(L, L.user).filter((p) => !p.loan);
  if (!mine.length || isYouth(L.teams[L.user])) return;
  const clubs = shuffle(Object.values(L.teams).filter((t) => t.id !== L.user && onMarket(t)));
  let made = 0;
  for (const p of shuffle(mine)) {
    if (made >= (p.listed ? 2 : 1)) break;
    if (L.offers.some((o) => o.player === p.id && o.to === L.user && o.status === 'pending')) continue;
    // Nobody bids for a player who is injured or suspended; a listed one gets offers again once he is back.
    if (saleBlock(p)) continue;
    // Unsolicited bids are rare; listing a player is what brings the buyers.
    const pr = p.listed ? 0.5 : p.wantsOut ? 0.3 : 0.01 + (p.ovr >= 76 ? 0.008 : 0);
    if (next() > pr) continue;
    const buyer = clubs.find((t) => t.budget >= p.val * 0.8 && wouldStart(L, t, p) && interest(L, p, t) >= 0.4 && !canRegister(L, t, p, wageFor(p.ovr, t.lg), true));
    if (!buyer) continue;
    const fee = round(Math.min(buyer.budget, p.val * (p.listed ? 0.75 + next() * 0.3 : 0.9 + next() * 0.45)));
    const off: TransferOffer = { id: L.nextMsgId++, date: L.date, player: p.id, from: buyer.id, to: L.user, fee, status: 'pending', expires: addDays(L.date, 6) };
    // Some clubs offer one of their players instead of the full fee, with money for the difference either way.
    // Decided by a hash of the offer, not the shared stream of chance: the world's other events stay as they were.
    // Nobody offers a swap for a regular of the user's eleven (a starter, one out for now, or a pinned one).
    const swap = !userRegular(L, p) && hash01(off.id, p.id) < 0.35 ? swapFor(L, buyer, p, fee) : null;
    if (swap) off.swap = swap;
    L.offers.push(off);
    const q = swap ? L.players[swap.give[0]] : null;
    pushMsg(L, {
      from: `«${buyer.ru}»`, kind: 'transfer', title: swap ? `Предложение обмена: ${dispName(p)}` : `Предложение по игроку: ${dispName(p)}`,
      body: q && swap
        ? `«${buyer.ru}» предлагает обмен: ${dispName(p)} (оценка ${money(p.val)}) на ${dispName(q)} (${q.ovr}, ${ageOn(q.bd, L.date)} лет, оценка ${money(q.val)}), ${swapCashText(buyer, swap.cash)}. Предложение действует до ${off.expires.slice(8)}.${off.expires.slice(5, 7)}.`
        : `«${buyer.ru}» предлагает ${money(fee)} за ${dispName(p)} (оценка рынка — ${money(p.val)}). Предложение действует до ${off.expires.slice(8)}.${off.expires.slice(5, 7)}.`,
      ref: { type: 'offer', id: off.id },
    });
    // A swap waits in its own tab and does not stop the simulation; a money offer does.
    if (!swap) L.stops.push('offer');
    made++;
  }
}

/** The user answers an incoming bid. Countering asks for a higher fee. */
/** The most a club will pay for the player when the user asks for more (above it the club walks away). */
export function buyerCeiling(L: League, buyer: Team, p: Player) {
  return Math.min(buyer.budget, p.val * (1.25 + (buyer.rep - 50) / 200) * (wouldStart(L, buyer, p) ? 1.15 : 0.95));
}

export function respondOffer(L: League, id: number, action: 'accept' | 'reject' | 'counter', amount?: number): string {
  const off = L.offers.find((o) => o.id === id);
  if (!off || off.status !== 'pending') return 'Предложение уже неактуально.';
  const p = L.players[off.player];
  const buyer = L.teams[off.from];
  if (action === 'reject') {
    off.status = 'rejected';
    L.offers = L.offers.filter((o) => o !== off);
    if (p.wantsOut) p.morale = clamp(p.morale - 6, 0, 100);
    return 'Предложение отклонено.';
  }
  const block = saleBlock(p);
  if (block) return `${block}. Предложение «${buyer.ru}» действует до ${off.expires.slice(8)}.${off.expires.slice(5, 7)}.`;
  if (off.swap) {
    if (action === 'counter') return 'В обмене торговаться нельзя: примите или откажите.';
    const err = acceptSwapOffer(L, buyer, p, off.swap);
    if (err) return err;
    return `Обмен состоялся: ${dispName(p)} уходит в «${buyer.ru}».`;
  }
  if (action === 'counter' && amount) {
    if (amount <= buyerCeiling(L, buyer, p)) off.fee = Math.round(amount);
    else {
      off.status = 'rejected';
      L.offers = L.offers.filter((o) => o !== off);
      return `«${buyer.ru}» отказывается платить ${money(amount)} и выходит из переговоров.`;
    }
  }
  off.status = 'done';
  L.offers = L.offers.filter((o) => o !== off);
  completeTransfer(L, p, buyer, off.fee, wageFor(p.ovr, buyer.lg), ageOn(p.bd, L.date) >= 31 ? 2 : 4);
  autoFixUserLineup(L);
  return `${dispName(p)} переходит в «${buyer.ru}» за ${money(off.fee)}.`;
}

/** After a sale the sold player is only removed from the user's line-up; nothing else is touched. */
export function autoFixUserLineup(L: League) {
  const t = L.teams[L.user];
  if (!t) return;
  const ok = (id: number) => L.players[id]?.team === t.id;
  t.lineup.bench = t.lineup.bench.filter(ok);
  if (t.lineup.pinned) t.lineup.pinned = t.lineup.pinned.filter(ok);
  if (t.lineup.backups) for (const k in t.lineup.backups) if (!ok(Number(k)) || !ok(t.lineup.backups[k])) delete t.lineup.backups[k];
  if (t.lineup.auto) staffLineup(L, t);
}

// ----- AI clubs among themselves ---------------------------------------------------------------

function weakestSlot(L: League, t: Team) {
  const roles = FORMATIONS[t.lineup.form];
  let worst = -1, wv = 999;
  t.lineup.xi.forEach((id, i) => {
    const p = L.players[id];
    const v = p ? slotRating(p, roles[i]) : 0;
    if (v < wv) { wv = v; worst = i; }
  });
  return worst >= 0 ? { role: roles[worst], rating: wv } : null;
}

function aiDeals(L: League, pool: Player[]) {
  const clubs = shuffle(Object.values(L.teams).filter((t) => t.id !== L.user && onMarket(t))).slice(0, 14);
  const bought = new Map<string, number>();
  for (const x of L.transfers) if (x.season === L.season) bought.set(x.to, (bought.get(x.to) ?? 0) + 1);
  for (const t of clubs) {
    if (next() > 0.4 || (bought.get(t.id) ?? 0) >= 5) continue;
    const need = weakestSlot(L, t);
    if (!need) continue;
    let best: Player | null = null, bv = need.rating + 1.5, price = 0;
    for (let i = 0; i < 260; i++) {
      const p = pool[int(0, pool.length - 1)];
      if (!p || p.team === t.id || p.team === L.user || p.loan || p.st !== 'ACT' || p.joined === L.season || youthPlayer(L, p)) continue;
      const v = slotRating(p, need.role);
      if (v <= bv) continue;
      const ask = askingPrice(L, p, t);
      // No club spends its whole budget on one player, and stars do not move to clubs of a lower standing.
      if (ask > t.budget * 0.7 || interest(L, p, t) < 0.6 || canRegister(L, t, p, wageFor(p.ovr, t.lg), true)) continue;
      if (p.team && L.teams[p.team].rep > t.rep + 4 && squadRank(L, p) < 8) continue;
      // A selling club keeps a workable squad.
      if (p.team && squad(L, p.team).length <= 20) continue;
      best = p; bv = v; price = ask;
    }
    if (best) completeTransfer(L, best, t, price, wageFor(best.ovr, t.lg), ageOn(best.bd, L.date) >= 31 ? 2 : 4);
  }
}

/** Free agents find clubs: AI clubs sign those who strengthen the squad or fill a hole. */
function aiFreeAgents(L: League) {
  const fa: Player[] = [];
  for (const id in L.players) if (L.players[id].st === 'FA') fa.push(L.players[id]);
  if (!fa.length) return;
  fa.sort((a, b) => b.ovr - a.ovr);
  const clubs = shuffle(Object.values(L.teams).filter((t) => t.id !== L.user && onMarket(t)));
  for (const p of fa.slice(0, 40)) {
    if (L.negotiations[p.id]) continue;
    if (next() > 0.35) continue;
    // A free agent picks among the clubs that want him the ones of the highest standing.
    const keen = clubs.filter((c) => {
      const sq = squad(L, c.id);
      const short = sq.length < 22 || sq.filter((x) => x.pos === p.pos).length < (p.pos === 'G' ? 2 : 5);
      return (short || wouldStart(L, c, p)) && interest(L, p, c) >= 0.45 && !canRegister(L, c, p, wageFor(p.ovr, c.lg));
    }).sort((a, b) => b.rep - a.rep).slice(0, 3);
    const t = keen.length ? keen[int(0, keen.length - 1)] : undefined;
    if (t) completeTransfer(L, p, t, 0, wageFor(p.ovr, t.lg), ageOn(p.bd, L.date) >= 31 ? 1 : 2);
  }
}

/** Every AI club keeps enough bodies to field a team (injuries, sales). */
export function ensureSquads(L: League, genYouth: (t: Team, pos: Player['pos']) => Player) {
  for (const t of Object.values(L.teams)) {
    const mine = t.id === L.user;
    const sq = squad(L, t.id).filter(available);
    // The user's club is only helped when it could not field a team at all: the academy fills the gaps.
    const need: [Player['pos'], number][] = mine ? [['G', 2], ['D', 5], ['M', 5], ['F', 3]] : [['G', 2], ['D', 6], ['M', 6], ['F', 4]];
    const called: string[] = [];
    for (const [pos, n] of need) {
      let have = sq.filter((p) => p.pos === pos).length;
      while (have < n) {
        if (isYouth(t)) { youthBoy(L, t, pos === 'G' ? 'GK' : pos === 'D' ? 'CB' : pos === 'M' ? 'CM' : 'ST'); have++; continue; }
        if (mine) { called.push(dispName(genYouth(t, pos))); have++; continue; }
        let best: Player | null = null;
        for (const id in L.players) {
          const p = L.players[id];
          if (p.st === 'FA' && p.pos === pos && !p.inj && (!best || p.ovr > best.ovr) && interest(L, p, t) >= 0.45 && !canRegister(L, t, p, wageFor(p.ovr, t.lg))) best = p;
        }
        if (best) completeTransfer(L, best, t, 0, wageFor(best.ovr, t.lg), 1);
        else genYouth(t, pos);
        have++;
      }
    }
    if (called.length) pushMsg(L, { from: 'Академия клуба', kind: 'staff', title: 'В заявке не хватало игроков', body: `Чтобы команда могла выйти на поле, из академии переведены: ${called.join(', ')}. Усильте состав на рынке.`, ref: { type: 'screen', id: 'roster' } });
  }
}

export function weeklyMarket(L: League) {
  // Expired bids
  L.offers = L.offers.filter((o) => {
    if (o.expires >= L.date) return true;
    if (o.to === L.user && o.status === 'pending') pushMsg(L, { from: `«${L.teams[o.from].ru}»`, kind: 'transfer', title: 'Предложение отозвано', body: `Срок предложения по игроку ${dispName(L.players[o.player])} истёк.` });
    return false;
  });
  aiFreeAgents(L);
  if (!windowOpen(L)) return;
  const pool = Object.values(L.players).filter((p) => p.st === 'ACT' && (p.team || p.ext) && p.ovr >= 60);
  aiDeals(L, pool);
  if (L.user) offersToUser(L);
  // Rumours for the feed
  if (next() < 0.3) {
    const p = pick(pool.filter((x) => x.team && x.ovr >= 74 && L.teams[x.team].lg === L.teams[L.user]?.lg));
    if (p) social(L, `По моей информации, ${dispName(p)} может сменить клуб уже в это окно. Интерес есть`, { kind: 'insider', players: [p.id], team: p.team ?? undefined });
  }
}

/** Loans end on June 30: players go back to the owner. */
export function returnLoans(L: League) {
  for (const id in L.players) {
    const p = L.players[id];
    if (!p.loan || p.loan.until > L.season + 1) continue;
    const owner = p.loan.from ? L.teams[p.loan.from] : null;
    const was = p.team;
    p.loan = undefined;
    touchSquads();
    if (owner) { p.team = owner.id; if (!p.teams.includes(owner.id)) p.teams.push(owner.id); }
    else { p.team = null; if (!p.ext) p.st = 'FA'; }
    if (was === L.user) pushMsg(L, { from: 'Спортивный отдел', kind: 'staff', title: `Аренда завершена: ${dispName(p)}`, body: `Игрок вернулся в ${owner ? `«${owner.ru}»` : p.ext ?? 'свой клуб'}.` });
    if (owner && owner.id === L.user && was && was !== L.user) {
      const st = seasonTotal(p, L.season);
      pushMsg(L, {
        from: 'Спортивный отдел', kind: 'staff', title: `${dispName(p)} вернулся из аренды`,
        body: `Сезон в «${L.teams[was]?.ru ?? 'другом клубе'}»: ${st.gp ? `${st.gp} матчей${st.g ? `, голов — ${st.g}` : ''}${st.a ? `, передач — ${st.a}` : ''}, средняя оценка ${avgRating(st).toFixed(2)}` : 'игровой практики почти не было'}.`,
        ref: { type: 'player', id: p.id },
      });
    }
  }
}

/** The user releases a player: half of the remaining wages is paid from the budget. */
export function releasePlayer(L: League, p: Player) {
  const t = L.teams[L.user];
  if (saleBlock(p)) return null;
  const left = p.c ? Math.max(0, p.c.until - (L.season + 1)) + 0.5 : 0;
  const cost = roundMoney((p.c?.wage ?? 0) * left * 0.5);
  t.budget -= cost;
  depart(L, p);
  p.team = null; p.c = null; p.st = 'FA'; p.listed = false; p.wantsOut = false;
  touchSquads();
  pushNews(L, { kind: 'sign', title: `«${t.ru}» расторгает контракт с игроком ${dispName(p)}`, team: t.id, players: [p.id] });
  autoFixUserLineup(L);
  return cost;
}

export const foreignLeft = (L: League, t: Team) => {
  const lim = foreignLimit(L, t.lg);
  return lim ? lim[0] - squad(L, t.id).filter((p) => isForeign(p, t.country)).length : null;
};
export { wageBill };
