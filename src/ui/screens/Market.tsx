import { useState } from 'react';
import { useGame, useL } from '../../store/game';
import { dealFor, transferAdvice, type Chance, type Deal, type Pick } from '../../engine/advice';
import { offerView, sellAdvice, type SellPick } from '../../engine/sale';
import { useNav } from '../../store/nav';
import { useCalm, useReport } from '../calm';
import { LEAGUES, LEAGUE_IDS, windowOpen } from '../../engine/leagues';
import { foreignLeft, purchaseOf, respondOffer, saleBlock, setListed } from '../../engine/transfers';
import { wageBill } from '../../engine/contracts';
import { FORMATIONS, teamPower } from '../../engine/lineup';
import type { League, Player, Pos, Role, TransferOffer } from '../../engine/types';
import { Button, Card, Chips, cx, Empty, Pill, SectionTitle, Segmented } from '../components/kit';
import { Icon, Screen, Sheet,useLandscape,useDesktop } from '../components/shell';
import { PlayerRow, TeamBadge } from '../components/media';
import { dateLong, dateShort, dispName, money, moneyStep, playerAge, POS_RU, ROLE_RU } from '../format';
import { surname } from '../components/PlayerCard';
import { useKeep } from '../keep';

type TabId = 'search' | 'advice' | 'free' | 'offers' | 'swaps' | 'list' | 'log';

export function Market({ params }: { params: Record<string, unknown> }) {
  const L = useL();
  const [tab, setTab] = useKeep<TabId>('market.tab', (params.tab as TabId) ?? 'search');
  const me = L.teams[L.user];
  const incoming = L.offers.filter((o) => o.to === L.user && o.status === 'pending' && !o.swap);
  const swaps = L.offers.filter((o) => o.to === L.user && o.status === 'pending' && o.swap);
  const fl = foreignLeft(L, me);
  return (
    <Screen
      title="Рынок"
      subtitle={`${windowOpen(L) ? 'Окно открыто' : 'Окно закрыто'} · бюджет ${money(me.budget)}${fl != null ? ` · мест для легионеров: ${Math.max(0, fl)}` : ''}`}
      headerExtra={<div className="px-4 pb-2"><Segmented value={tab} onChange={setTab} options={[{ v: 'search', label: 'Поиск' }, { v: 'advice', label: 'Советы' }, { v: 'free', label: 'Агенты' }, { v: 'offers', label: `Сделки${incoming.length ? ` · ${incoming.length}` : ''}` }, { v: 'swaps', label: `Обмены${swaps.length ? ` · ${swaps.length}` : ''}` }, { v: 'list', label: '★' }, { v: 'log', label: 'Лента' }]} /></div>}
    >
      {tab === 'search' && <Search L={L} free={false} />}
      {tab === 'advice' && <AdviceTab L={L} />}
      {tab === 'free' && <Search L={L} free />}
      {tab === 'offers' && <Offers L={L} />}
      {tab === 'swaps' && <Swaps L={L} />}
      {tab === 'list' && <Shortlist L={L} />}
      {tab === 'log' && <Log L={L} />}
    </Screen>
  );
}

const AGE_LO = 15, AGE_HI = 40;
const ageLabel = (a: number, b: number) => (a <= AGE_LO && b >= AGE_HI ? 'любой' : a <= AGE_LO ? `до ${b}` : b >= AGE_HI ? `от ${a}` : a === b ? `${a}` : `${a}–${b}`);

const LINE_ROLES: Record<Exclude<Pos, 'G'>, Role[]> = { D: ['CB', 'LB', 'RB'], M: ['DM', 'CM', 'AM', 'LM', 'RM'], F: ['LW', 'RW', 'ST'] };

function Search({ L, free }: { L: League; free: boolean }) {
  const me = L.teams[L.user];
  const [pos, setPosRaw] = useKeep<'all' | Pos>('market.pos', 'all');
  // A position inside the line (ЛВ, ЦП…): players who play there, naturally or as their second position.
  const [role, setRole] = useKeep<'all' | Role>('market.role', 'all');
  const setPos = (v: 'all' | Pos) => { setPosRaw(v); setRole('all'); };
  // Several leagues at once; empty = all of them. 'ext' = clubs outside the simulated leagues.
  const [lgs, setLgs] = useKeep<string[]>('market.lgs', []);
  const [sort, setSort] = useKeep<'ovr' | 'pot' | 'val' | 'age'>('market.sort', 'ovr');
  const [q, setQ] = useKeep('market.q', '');
  const [afford, setAfford] = useKeep('market.afford', false);
  // Age range of the search: 15 and 40 are the open ends ("any").
  const [ageMin, setAgeMin] = useKeep('market.ageMin', AGE_LO);
  const [ageMax, setAgeMax] = useKeep('market.ageMax', AGE_HI);
  // On by default: only players who would join the club now, for the money it has.
  const [can, setCan] = useKeep('market.can', true);
  const ver = useGame((st) => st.ver);
  const { list, deals } = useReport('search', () => {
    const out: Player[] = [];
    const deals = new Map<number, Deal>();
    const s = q.trim().toLowerCase();
    for (const id in L.players) {
      const p = L.players[id];
      if (p.team === L.user || p.st === 'RET') continue;
      if (free ? p.st !== 'FA' : p.st !== 'ACT') continue;
      if (pos !== 'all' && p.pos !== pos) continue;
      if (role !== 'all' && p.role !== role && !p.alt?.includes(role)) continue;
      if (!free && lgs.length && !lgs.includes(p.team ? L.teams[p.team].lg : 'ext')) continue;
      if (afford && p.val > me.budget) continue;
      if (ageMin > AGE_LO || ageMax < AGE_HI) {
        const a = playerAge(L, p);
        if (a < ageMin || a > ageMax) continue;
      }
      if (s && !`${p.fn} ${p.ln} ${p.ru ?? ''}`.toLowerCase().includes(s)) continue;
      if (can) {
        const d = dealFor(L, p, me);
        if (!d) continue;
        deals.set(p.id, d);
      }
      out.push(p);
    }
    const by = { ovr: (p: Player) => -p.ovr, pot: (p: Player) => -p.pot, val: (p: Player) => -p.val, age: (p: Player) => playerAge(L, p) }[sort];
    return { list: out.sort((a, b) => by(a) - by(b) || b.ovr - a.ovr), deals };
  }, [L, L.date, ver, me.budget], [pos, role, lgs.join(','), sort, q, afford, ageMin, ageMax, free, can]);
  const [paging, setPaging] = useKeep('market.paging', { key: '', page: 0 });
  const key = JSON.stringify([pos,role,lgs,sort,q,afford,ageMin,ageMax,free,can]);
  const landscape=useLandscape(),desktop=useDesktop();
  const pageSize=landscape&&!desktop?6:16;
  const pages = Math.ceil(list.length / pageSize);
  const page = paging.key === key ? Math.max(0,Math.min(pages-1,paging.page)) : 0;
  // Only the search and the position stay on screen: the rest of the filters live in a sheet, so the
  // list starts in the upper half of the phone.
  const [sheet, setSheet] = useState(false);
  const SORTS = [{ v: 'ovr' as const, label: 'Рейтинг' }, { v: 'pot' as const, label: 'Потенциал' }, { v: 'val' as const, label: 'Стоимость' }, { v: 'age' as const, label: 'Моложе' }];
  // The youth league is outside the market.
  const LGS = [...LEAGUE_IDS.filter((id) => id !== 'U17').map((id) => ({ v: id as string, label: LEAGUES[id].short })), { v: 'ext', label: 'Другие лиги' }];
  const flip = (v: string) => setLgs((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]));
  const active = [
    ...(free ? [] : lgs.map((v) => ({ label: LGS.find((x) => x.v === v)?.label ?? v, off: () => setLgs((x) => x.filter((y) => y !== v)) }))),
    sort !== 'ovr' && { label: `↓ ${SORTS.find((x) => x.v === sort)!.label}`, off: () => setSort('ovr') },
    !free && afford && { label: 'По карману', off: () => setAfford(false) },
    (ageMin > AGE_LO || ageMax < AGE_HI) && { label: `Возраст ${ageLabel(ageMin, ageMax)}`, off: () => { setAgeMin(AGE_LO); setAgeMax(AGE_HI); } },
    can && { label: 'Можно подписать', off: () => setCan(false) },
  ].filter(Boolean) as { label: string; off: () => void }[];
  const toggle = (on: boolean, set: (v: boolean) => void, label: string) => (
    <button onClick={() => set(!on)} className={cx('press h-11 px-4 rounded-full text-[14.5px] font-medium border', on ? 'bg-white text-[#05070d] border-white' : 'glass')}>{label}</button>
  );
  return (
    <>
      <div className="marketGrid"><div className="min-w-0">
      <div className="market-search flex gap-2 mt-1 mb-2.5">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти игрока" aria-label="Найти игрока" enterKeyHint="search" className="flex-1 min-w-0 h-11 rounded-2xl glass px-4 text-[16px] outline-none placeholder:text-faint" />
        <button onClick={() => setSheet(true)} aria-label="Фильтры" className={cx('press relative h-11 px-3.5 rounded-2xl flex items-center gap-1.5 text-[14.5px] font-medium', active.length ? 'bg-white text-[#05070d]' : 'glass')}>
          <Icon name="sliders" size={18} />Фильтры{active.length > 0 && <span className="num">· {active.length}</span>}
        </button>
      </div>
      <Chips value={pos} onChange={setPos} options={[{ v: 'all', label: 'Все амплуа' }, ...(['G', 'D', 'M', 'F'] as Pos[]).map((v) => ({ v, label: POS_RU[v] }))]} />
      {pos !== 'all' && pos !== 'G' && (
        <div className="mt-2"><Chips value={role} onChange={setRole} options={[{ v: 'all', label: `Все: ${POS_RU[pos]}` }, ...LINE_ROLES[pos].map((v) => ({ v, label: ROLE_RU[v] }))]} /></div>
      )}
      <div className="flex gap-2 mt-2 items-center flex-wrap">
        {active.map((a) => (
          <button key={a.label} onClick={a.off} className="press hit h-8 pl-3 pr-2 rounded-full glass text-[13px] flex items-center gap-1" aria-label={`Убрать фильтр ${a.label}`}>{a.label}<span className="text-muted text-[15px] leading-none">×</span></button>
        ))}
        <div className="flex-1 text-right text-[12.5px] text-muted">{list.length} игроков</div>
      </div>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Фильтры">
        {!free && (
          <>
            <div className="text-[12px] uppercase tracking-wider text-muted mb-2">Лиги · можно несколько</div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setLgs([])} className={cx('press h-11 px-4 rounded-full text-[14.5px] font-medium border', !lgs.length ? 'bg-white text-[#05070d] border-white' : 'glass')}>Все лиги</button>
              {LGS.map((o) => <button key={o.v} onClick={() => flip(o.v)} aria-pressed={lgs.includes(o.v)} className={cx('press h-11 px-4 rounded-full text-[14.5px] font-medium border', lgs.includes(o.v) ? 'bg-white text-[#05070d] border-white' : 'glass')}>{lgs.includes(o.v) ? '✓ ' : ''}{o.label}</button>)}
            </div>
          </>
        )}
        <div className="text-[12px] uppercase tracking-wider text-muted mt-5 mb-2">Сортировка</div>
        <Segmented value={sort} onChange={setSort} options={SORTS} />
        <div className="text-[12px] uppercase tracking-wider text-muted mt-5 mb-2">Ещё</div>
        <div className="flex flex-wrap gap-2">
          {toggle(can, setCan, 'Можно подписать сейчас')}
          {!free && toggle(afford, setAfford, `По карману (до ${money(me.budget)})`)}
        </div>
        <div className="flex items-center justify-between mt-5 mb-1">
          <span className="text-[12px] uppercase tracking-wider text-muted">Возраст</span>
          <span className="num text-[18px]">{ageLabel(ageMin, ageMax)}</span>
        </div>
        <label className="flex items-center gap-3 text-[13px] text-muted">от
          <input type="range" min={AGE_LO} max={AGE_HI} value={ageMin} onChange={(e) => { const v = Number(e.target.value); setAgeMin(v); if (ageMax < v) setAgeMax(v); }} className="flex-1 h-11 accent-[var(--accent)]" aria-label="Возраст от" />
        </label>
        <label className="flex items-center gap-3 text-[13px] text-muted">до
          <input type="range" min={AGE_LO} max={AGE_HI} value={ageMax} onChange={(e) => { const v = Number(e.target.value); setAgeMax(v); if (ageMin > v) setAgeMin(v); }} className="flex-1 h-11 accent-[var(--accent)]" aria-label="Возраст до" />
        </label>
        <div className="flex flex-wrap gap-2 mt-1">
          {([[AGE_LO, 21, 'до 21'], [AGE_LO, 23, 'до 23'], [AGE_LO, 26, 'до 26'], [24, 29, '24–29'], [30, AGE_HI, 'от 30'], [AGE_LO, AGE_HI, 'любой']] as const).map(([a, b, l]) => (
            <button key={l} onClick={() => { setAgeMin(a); setAgeMax(b); }} className={cx('press hit h-8 px-3 rounded-full text-[13px] border', ageMin === a && ageMax === b ? 'bg-white text-[#05070d] border-white' : 'glass')}>{l}</button>
          ))}
        </div>
        <div className="text-[12px] text-muted mt-2 leading-snug">«Можно подписать» — игрок готов к разговору с клубом{free ? '' : ', окно открыто, цена клуба в пределах бюджета'}, а его зарплата помещается в зарплатный бюджет и лимит легионеров. Справа — {free ? 'зарплата, которую он попросит' : 'цена клуба и зарплата'}.</div>
        <div className="flex gap-2 mt-6">
          {active.length > 0 && <Button onClick={() => active.forEach((a) => a.off())}>Сбросить</Button>}
          <Button variant="primary" size="lg" full onClick={() => setSheet(false)}>Показать {list.length}</Button>
        </div>
      </Sheet>
      </div><div className="min-w-0">
      {list.length ? (
        <Card pad={false} className="mt-3 overflow-hidden">
          {list.slice(page * pageSize, (page + 1) * pageSize).map((p) => {
            const d = can ? deals.get(p.id) : undefined;
            return <PlayerRow key={p.id} p={p} showClub right={d
              ? <span className="flex flex-col items-end mr-1 leading-tight"><span className="num text-[13px]">{d.fee ? money(d.fee) : 'бесплатно'}</span><span className="text-[11.5px] text-muted">{money(d.wage)}/год</span></span>
              : <span className="num text-[13px] text-muted mr-1">{money(p.val)}</span>} />;
          })}
        </Card>
      ) : free && !Object.values(L.players).some((p) => p.st === 'FA')
        ? <Empty icon="🧳" title="Свободных агентов сейчас нет" text="Здесь игроки без клуба — их можно подписать без платы за трансфер. Клубы разобрали всех летом; новые появятся 20 июня, когда истекут контракты. Продать своих игроков — во вкладке «Советы» (раздел «Кого выгодно продать») или кнопкой «На трансфер» в профиле." />
        : can
          ? <Empty icon="🔒" title="Сейчас подписать некого" text={`${!free && !windowOpen(L) ? 'Трансферное окно закрыто — переходы за деньги откроются 20 июня или 20 января. ' : ''}Бюджет на трансферы ${money(me.budget)}, свободно в зарплатном бюджете ${money(Math.max(0, me.wageBudget * 1.02 - wageBill(L, me.id)))} в год. Продайте кого-то или выключите фильтр «Можно подписать», чтобы увидеть всех.`} />
          : <Empty title="Никого не нашлось" text={q.trim() ? 'Измените фильтры. Своего игрока (например, из вашей академии) можно создать: «Состав» → «+ Игрок» вверху справа.' : 'Измените фильтры.'} />}
      {pages > 1 && <div className="market-pages">
        {[-1,1].map(step=><button key={step} disabled={page+step<0 || page+step>=pages}
          aria-label={step<0?'Предыдущая страница':'Следующая страница'} className="glass press" onClick={e=>{
            setPaging({key,page:page+step});
            e.currentTarget.closest('main')?.scrollTo({top:0});
          }}><Icon name="back" className={step>0?'rotate-180':''}/></button>)}
        <span>{page+1} / {pages} · {list.length} игроков</span>
      </div>}</div></div>
    </>
  );
}

/** A club offers one of its players (and money either way) for one of the user's. */
function SwapOfferCard({ L, o }: { L: League; o: TransferOffer }) {
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const push = useNav((s) => s.push);
  const p = L.players[o.player], from = L.teams[o.from];
  const theirs = o.swap!.give.map((id) => L.players[id]).filter(Boolean);
  const cash = o.swap!.cash;
  // What the user gets against what he gives, at market value.
  const getVal = theirs.reduce((s, q) => s + q.val, 0) + cash;
  const ratio = getVal / Math.max(1, p.val);
  const [title, color] = ratio >= 1.08 ? ['Выгодно', '#3ddc97'] : ratio >= 0.95 ? ['Равноценно', '#ffb547'] : ['Невыгодно', '#ff5a5f'];
  const block = saleBlock(p);
  return (
    <Card className="mb-2.5">
      <div className="flex items-center gap-3">
        <TeamBadge team={from} size={40} />
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">Обмен с «{from.ru}»</div>
          <div className="text-[12.5px] text-muted">до {dateShort(o.expires)}</div>
        </div>
        <span className="text-[13px] font-semibold" style={{ color }}>{title}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="rounded-xl bg-bad/10 px-3 py-2" onClick={() => push('player', { id: p.id })}>
          <div className="text-[10.5px] uppercase tracking-wider text-muted">Отдаёте</div>
          <div className="text-[14px] font-medium truncate">{dispName(p)}</div>
          <div className="text-[12px] text-muted">{p.ovr} · {playerAge(L, p)} лет · {money(p.val)}</div>
        </div>
        {theirs.map((q) => (
          <div key={q.id} className="rounded-xl bg-good/10 px-3 py-2" onClick={() => push('player', { id: q.id })}>
            <div className="text-[10.5px] uppercase tracking-wider text-muted">Получаете</div>
            <div className="text-[14px] font-medium truncate">{dispName(q)}</div>
            <div className="text-[12px] text-muted">{q.ovr} · {ROLE_RU[q.role]} · {playerAge(L, q)} лет · {money(q.val)}</div>
          </div>
        ))}
      </div>
      <div className="text-[13.5px] mt-2">{cash > 0 ? <>«{from.ru}» доплачивает вам <span className="num text-good">{money(cash)}</span></> : cash < 0 ? <>Вы доплачиваете <span className="num text-bad">{money(-cash)}</span></> : 'Без доплаты'}</div>
      {block ? <div className="mt-2 text-[13px] text-warn">⛔ {block}.</div> : (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <Button full variant={ratio >= 1 ? 'good' : 'glass'} size="sm" onClick={() => { const t = act(() => respondOffer(L, o.id, 'accept')); toast(t, t.startsWith('Обмен состоялся') ? 'good' : 'bad'); }}>Принять обмен</Button>
          <Button full variant="danger" size="sm" onClick={() => toast(act(() => respondOffer(L, o.id, 'reject')))}>Отказать</Button>
        </div>
      )}
    </Card>
  );
}

/** Swaps: the ones clubs offer for the user's players, and how to offer one. */
function Swaps({ L }: { L: League }) {
  const offers = L.offers.filter((o) => o.to === L.user && o.status === 'pending' && o.swap);
  return (
    <>
      <Card className="mt-1 text-[13px] leading-snug">
        <div className="font-semibold text-[14.5px] mb-0.5">🔄 Обмены</div>
        Чтобы предложить обмен, откройте профиль игрока другого клуба → «Обмен»: до трёх своих игроков и доплата в любую сторону. Клубы тоже иногда предлагают обмен за ваших игроков — такие предложения появляются здесь, игру они не останавливают.
      </Card>
      {offers.length ? (
        <>
          <SectionTitle>Предлагают вам</SectionTitle>
          {offers.map((o) => <SwapOfferCard key={o.id} L={L} o={o} />)}
        </>
      ) : <Empty icon="🔄" title="Предложений обмена нет" text="Клубы предлагают обмены в трансферные окна — чаще за игроков, выставленных на трансфер." />}
    </>
  );
}

function Offers({ L }: { L: League }) {
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const push = useNav((s) => s.push);
  const incoming = L.offers.filter((o) => o.to === L.user && o.status === 'pending' && !o.swap);
  const talks = Object.values(L.negotiations).filter((n) => n.team === L.user && n.status === 'open');
  const mine = L.offers.filter((o) => o.from === L.user && o.status === 'countered');
  const [asking, setAsking] = useState<TransferOffer | null>(null);
  if (!incoming.length && !talks.length && !mine.length) return <Empty icon="📭" title="Сделок нет" text="Здесь появятся предложения клубов по вашим игрокам и ваши переговоры. Выставьте игрока на трансфер, чтобы предложений стало больше." />;
  return (
    <>
      {incoming.length > 0 && <SectionTitle className="!mt-2">Предложения по вашим игрокам</SectionTitle>}
      {incoming.map((o) => {
        const p = L.players[o.player], from = L.teams[o.from];
        const v = offerView(L, o);
        const block = saleBlock(p);
        const [title, color] = OFFER_VERDICT[v.verdict === 'reject' && v.keep ? 'keep' : v.verdict];
        return (
          <Card key={o.id} className="mb-2.5">
            <div className="flex items-center gap-3" onClick={() => push('player', { id: p.id })}>
              <TeamBadge team={from} size={40} />
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{dispName(p)} → «{from.ru}»</div>
                <div className="text-[12.5px] text-muted">оценка рынка {money(p.val)} · до {dateShort(o.expires)}</div>
              </div>
              <div className="num text-[20px]" style={{ color }}>{money(o.fee)}</div>
            </div>
            <OwnedLine L={L} p={p} fee={o.fee} />
            <div className="mt-3 rounded-2xl px-3 py-2.5" style={{ background: `color-mix(in oklab, ${color} 10%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 30%, transparent)` }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13px] font-semibold" style={{ color }}>🧭 {title}</span>
                <span className="text-[12px] text-muted">{v.label}</span>
              </div>
              <div className="text-[13.5px] mt-1 leading-snug">{v.text}</div>
              <div className="text-[12px] text-muted mt-1 leading-snug">{v.keep ? 'Замены нет' : <>Не дешевле <span className="num text-ink">{money(v.min)}</span> · хорошая цена <span className="num text-ink">{money(v.good)}</span></>} · {v.why.slice(0, 2).join('; ')}</div>
            </div>
            {block ? (
              <>
                <div className="mt-3 text-[13px] text-warn leading-snug">⛔ {block}. Предложение ждёт до {dateShort(o.expires)}.</div>
                <Button full variant="danger" size="sm" className="mt-2" onClick={() => toast(act(() => respondOffer(L, o.id, 'reject')))}>Отказать</Button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 mt-3">
                <Button full variant={v.verdict === 'accept' ? 'good' : 'glass'} size="sm" onClick={() => toast(act(() => respondOffer(L, o.id, 'accept')), 'good')}>Принять</Button>
                <Button full variant="danger" size="sm" onClick={() => toast(act(() => respondOffer(L, o.id, 'reject')))}>Отказать</Button>
                <Button full variant={v.verdict === 'accept' || v.ask == null ? 'glass' : 'primary'} size="sm" className="col-span-2" onClick={() => setAsking(o)}>{v.ask != null ? `Просить больше · совет ${money(v.ask)}` : 'Просить больше'}</Button>
              </div>
            )}
          </Card>
        );
      })}
      {asking && <CounterSheet L={L} o={asking} onClose={() => setAsking(null)} />}
      {talks.length > 0 && <SectionTitle>Переговоры о контракте</SectionTitle>}
      {talks.map((n) => {
        const p = L.players[n.player];
        return (
          <Card key={n.player} className="mb-2.5 flex items-center gap-3" onClick={() => push('negotiate', { id: p.id })}>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{dispName(p)}</div>
              <div className="text-[12.5px] text-muted">{n.kind === 'extend' ? 'продление' : n.kind === 'transfer' ? `переход за ${money(n.fee ?? 0)}` : 'свободный агент'} · запрос {money(n.ask.wage)} × {n.ask.years}</div>
            </div>
            <Pill color="#3ddc97">продолжить</Pill>
          </Card>
        );
      })}
      {mine.length > 0 && <SectionTitle>Встречные условия клубов</SectionTitle>}
      {mine.map((o) => {
        const p = L.players[o.player];
        return (
          <Card key={o.id} className="mb-2.5 flex items-center gap-3" onClick={() => push('player', { id: p.id })}>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{dispName(p)}</div>
              <div className="text-[12.5px] text-muted">вы предлагали {money(o.fee)} · клуб хочет {money(o.ask ?? 0)}</div>
            </div>
          </Card>
        );
      })}
    </>
  );
}

/** For a player of the user's club: what was paid for him and where he is in the team now. */
function OwnedLine({ L, p, fee }: { L: League; p: Player; fee: number }) {
  const t = L.teams[L.user];
  const buy = purchaseOf(L, p);
  const i = t.lineup.xi.indexOf(p.id);
  const place = i >= 0 ? `в основе · ${ROLE_RU[FORMATIONS[t.lineup.form][i]]}` : t.lineup.bench.includes(p.id) ? 'в запасе' : 'вне заявки на матч';
  const absent = p.inj ? `травма: ${p.inj.type}, ещё ${p.inj.days} дн.` : p.susp ? `дисквалификация: ${p.susp} ${p.susp === 1 ? 'матч' : p.susp < 5 ? 'матча' : 'матчей'}` : null;
  const diff = buy ? fee - buy.fee : 0;
  return (
    <div className="mt-2 flex flex-col gap-1 text-[12.5px] leading-snug">
      <div className="text-muted">
        {buy ? (
          <>{buy.fee ? <>Куплен за <span className="num text-ink">{money(buy.fee)}</span></> : 'Подписан бесплатно'}{buy.from ? ` у «${buy.from}»` : buy.fee ? '' : ' (свободный агент)'} · {dateLong(buy.date)}
            {buy.fee > 0 && <> · <span className={diff >= 0 ? 'text-good' : 'text-bad'}>{diff >= 0 ? '+' : '−'}{money(Math.abs(diff))} к цене покупки</span></>}</>
        ) : p.yth ? 'Выпускник академии клуба' : 'В клубе с начала карьеры — покупки не было'}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Pill color={i >= 0 ? '#3ddc97' : undefined}>{place}</Pill>
        {absent && <Pill color="#ff5a5f">{i >= 0 ? `но ${absent}` : absent}</Pill>}
      </div>
    </div>
  );
}

/** The user names the fee for an incoming bid: up to what the buyer can pay the deal is done, above it the club walks away. */
function CounterSheet({ L, o, onClose }: { L: League; o: TransferOffer; onClose: () => void }) {
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const p = L.players[o.player], from = L.teams[o.from];
  const v = offerView(L, o);
  const step = moneyStep(Math.max(p.val, o.fee), 1000);
  const min = Math.floor(o.fee / step) * step + step;
  const max = Math.ceil(Math.max(v.good * 1.5, o.fee * 3, v.ceiling * 1.5) / step) * step;
  const [fee, setFee] = useState(() => Math.max(min, v.ask ?? Math.floor(v.ceiling / step) * step));
  const risky = fee > v.ceiling;
  const send = () => { const text = act(() => respondOffer(L, o.id, 'counter', fee)); toast(text, text.includes('переходит') ? 'good' : 'bad'); onClose(); };
  return (
    <Sheet open onClose={onClose} title={`Встречная цена: ${dispName(p)}`}>
      <div className="text-[13.5px] text-muted mb-3 leading-snug">
        «{from.ru}» предлагает {money(o.fee)}. По оценке штаба клуб заплатит до {money(v.ceiling)}; продавать не дешевле {money(v.min)}, хорошая цена — {money(v.good)}.
      </div>
      <div className="glass rounded-2xl p-4">
        <div className="text-center num text-[34px] leading-none" style={{ color: risky ? '#ff5a5f' : undefined }}>{money(fee)}</div>
        <div className="text-center text-[12px] text-muted mt-1">{risky ? 'выше, чем клуб, скорее всего, готов платить' : 'клуб, скорее всего, согласится'}</div>
        <input type="range" min={min} max={max} step={step} value={fee} onChange={(e) => setFee(Number(e.target.value))} className="w-full mt-4 accent-[var(--accent)]" />
        <div className="flex gap-2 mt-3">
          {[-1, 1].map((d) => <Button key={d} full size="sm" onClick={() => setFee(Math.min(max, Math.max(min, fee + d * step)))}>{d < 0 ? '−' : '+'} {money(step)}</Button>)}
        </div>
      </div>
      <div className="text-[12.5px] text-muted mt-3 leading-snug">Если «{from.ru}» согласен на сумму, сделка закрывается сразу. Если нет — клуб выходит из переговоров.</div>
      <Button variant="primary" size="lg" full className="mt-4" onClick={send}>Просить {money(fee)}</Button>
    </Sheet>
  );
}

function Shortlist({ L }: { L: League }) {
  const ps = L.scouting.shortlist.map((id) => L.players[id]).filter(Boolean);
  if (!ps.length) return <Empty icon="⭐" title="Список пуст" text="Отмечайте игроков звёздочкой в профиле, чтобы следить за ними." />;
  return <Card pad={false} className="mt-1 overflow-hidden">{ps.map((p) => <PlayerRow key={p.id} p={p} showClub right={<span className="num text-[13px] text-muted mr-1">{money(p.val)}</span>} />)}</Card>;
}

function Log({ L }: { L: League }) {
  const push = useNav((s) => s.push);
  const [mine, setMine] = useKeep('market.mine', false);
  const list = L.transfers.filter((t) => !mine || t.user).slice(0, 120);
  return (
    <>
      <div className="mt-1"><Segmented value={mine ? 'mine' : 'all'} onChange={(v) => setMine(v === 'mine')} options={[{ v: 'all', label: 'Все переходы' }, { v: 'mine', label: 'Мои сделки' }]} /></div>
      {list.length ? (
        <Card pad={false} className="mt-3 overflow-hidden">
          {list.map((t) => (
            <div key={t.id} onClick={() => push('player', { id: t.player })} className="press px-4 py-2.5 border-b border-white/5 last:border-0 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-[14.5px] font-medium truncate">{t.name}</div>
                <div className="text-[12px] text-muted truncate">{dateShort(t.date)} · {t.from ? L.teams[t.from]?.ru : 'св. агент / другая лига'} → {L.teams[t.to]?.ru}</div>
              </div>
              {t.grade && <Pill color={t.grade === 'A' ? '#3ddc97' : t.grade === 'D' ? '#ff5a5f' : undefined}>{t.grade}</Pill>}
              <div className="num text-[15px]">{t.fee ? money(t.fee) : 'бесплатно'}</div>
            </div>
          ))}
        </Card>
      ) : <Empty icon="🔁" title="Переходов пока нет" />}
    </>
  );
}

const CHANCE: Record<Chance, [string, string]> = { high: ['охотно перейдёт', '#3ddc97'], mid: ['готов обсудить', '#ffb547'], low: ['сомневается', '#ff8a5f'] };

/** Who to buy: computed by the engine from the price, the wage, the player's will and the power of the eleven. */
const ALL_ROLES: Role[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LM', 'RM', 'LW', 'RW', 'ST'];

function AdviceTab({ L }: { L: League }) {
  const ver = useGame((s) => s.ver);
  const [category,chooseCategory]=useKeep('advice.category','0');
  // A position the staff looks for (or all of them).
  const [role, setRole] = useKeep<'all' | Role>('advice.role', 'all');
  const adv = useCalm(() => transferAdvice(L, role === 'all' ? 8 : 15, role === 'all' ? {} : { role }), [L, ver], [role]);
  const sell = useCalm(() => sellAdvice(L), [L, ver]);
  const me = L.teams[L.user];
  const weak = adv.weak;
  const weakP = weak?.player != null ? L.players[weak.player] : null;
  const sections: [string, string, Pick[], 'now' | 'future'][] = [
    ['Усилят состав сейчас', 'Наибольший прирост силы одиннадцати, если игрок выйдет на своё место.', adv.now, 'now'],
    ['Выгодные варианты', 'Больше всего силы за каждый потраченный евро (трансфер и две зарплаты).', adv.value, 'now'],
    ['Таланты на вырост', 'До 21 года, потенциал выше среднего уровня вашего старта.', adv.future, 'future'],
    ['Свободные агенты', 'Без платы за трансфер — только контракт, можно подписать и вне окна.', adv.free, 'now'],
  ];
  return (
    <>
      <div className="adviceGrid"><div>
      <div className="advicePick">
        <select className="competition" aria-label="Тип совета" value={category} onChange={e=>chooseCategory(e.target.value)}>
          {sections.map(([title],index)=><option value={index} key={title}>{title}</option>)}
          <option value="sell">Кого выгодно продать</option>
        </select>
        {category!=='sell'&&<select className="competition" aria-label="Позиция" value={role} onChange={e=>setRole(e.target.value as typeof role)}>
          <option value="all">Все позиции</option>
          {ALL_ROLES.map(v=><option key={v} value={v}>{ROLE_RU[v]}</option>)}
        </select>}
      </div>
      {category!=='sell'&&role !== 'all' && <div className="text-[12.5px] text-muted mb-2 px-1">Ищем: {ROLE_RU[role]} — все, кто играет на этой позиции (основной или запасной) и кого можно взять сейчас, по пользе для состава.</div>}
      <Card className="mt-1">
        <div className="flex items-start gap-3">
          <div className="text-[26px] leading-none">🧭</div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-[15px]">{weak ? <>Слабее всего: {ROLE_RU[weak.role]} — {weakP ? dispName(weakP) : 'место пустует'} ({Math.round(weak.rating)})</> : 'Состав не выбран'}</div>
            <div className="text-[13px] text-muted mt-0.5 leading-snug">
              Бюджет {money(adv.budget)} · свободно в зарплатах {money(Math.max(0, adv.wageRoom))} в год. Сила сейчас {teamPowerText(L)}.
              {!adv.windowOpen && ' Окно закрыто: покупка у клубов — когда оно откроется, свободных агентов можно подписать сразу.'}
            </div>
            {adv.away.length > 0 && (
              <div className="mt-2 flex flex-col gap-1 text-[12.5px] leading-snug">
                {adv.away.slice(0, 4).map(({ p, days, long }) => (
                  <div key={p.id}>
                    <span className={long ? 'text-warn' : 'text-ice'}>{long ? '✚ Надолго выбыл' : '✚ Скоро вернётся'}:</span> {dispName(p)}{days ? ` (${days} дн.)` : ' (дисквалификация)'}
                    <span className="text-muted"> — {long ? 'советы учитывают замену на это время' : 'его место в расчётах сохранено, замену не ищем'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
      </div><div>
      {category==='sell'&&<>
      <SectionTitle>Кого выгодно продать</SectionTitle>
      <div className="text-[12px] text-muted -mt-1.5 mb-2 px-1">Уходящие бесплатно, лишние на позиции и возрастные из запаса. «До» — сколько готов заплатить самый щедрый из клубов, которым игрок интересен.</div>
      {sell.length ? (
        <Card pad={false} className="overflow-hidden">{sell.map((x) => <SellRow key={x.p.id} x={x} />)}</Card>
      ) : <div className="text-[13px] text-muted px-1">Продавать некого: все игроки нужны составу.</div>}
      </>}
      {sections.map(([title, hint, list, kind],index) => String(index)===category&&(
        <div key={title}>
          <SectionTitle>{title}</SectionTitle>
          <div className="text-[12px] text-muted -mt-1.5 mb-2 px-1">{hint}</div>
          {list.length ? (
            <Card pad={false} className="overflow-hidden">
              {list.map((x) => <AdviceRow key={x.p.id} L={L} x={x} kind={kind} />)}
            </Card>
          ) : <div className="text-[13px] text-muted px-1">{kind === 'future' ? 'Подходящих талантов по карману сейчас нет.' : 'Сейчас нет вариантов, которые усилят состав и подходят по деньгам.'}</div>}
        </div>
      ))}
      </div></div>
      <details className="credits"><summary>Как рассчитываются советы</summary>
        Советы считает тот же движок, что играет матчи: прирост — это изменение силы одиннадцати (как в шансах на матч), цена — сколько запросит клуб у «{me.ru}», зарплата — с чего игрок начнёт переговоры. Игроков, которые не хотят к вам переходить или не помещаются в бюджет, здесь нет.
      </details>
    </>
  );
}

const teamPowerText = (L: League) => {
  const t = L.teams[L.user];
  return teamPower(L, t).toFixed(1);
};

function AdviceRow({ L, x, kind }: { L: League; x: Pick; kind: 'now' | 'future' }) {
  const out = x.replaces != null ? L.players[x.replaces] : null;
  const [label, color] = CHANCE[x.chance];
  const sub = (
    <>
      <span className="block truncate">
        <span className="text-ink/85">{ROLE_RU[x.role]}</span>
        {kind === 'now' ? <> вместо {out ? surname(out) : 'пустого места'}</> : <> · {playerAge(L, x.p)} лет · потенциал <span className="text-gold">{x.p.pot}</span></>}
      </span>
      {kind === 'now' && <span className="block truncate text-good font-medium">+{x.gain.toFixed(1)} к силе</span>}
      {x.notes.length > 0 && <span className="block text-warn text-[11.5px] truncate">⚠ {x.notes.join(' · ')}</span>}
    </>
  );
  return (
    <PlayerRow
      p={x.p}
      sub={sub}
      right={
        <div className="text-right mr-1 shrink-0 leading-tight">
          <div className="num text-[14px]">{x.fee ? money(x.fee) : 'бесплатно'}</div>
          <div className="text-[11px] text-muted tnum">{money(x.wage)}/год</div>
          <div className="text-[11px] font-medium whitespace-nowrap" style={{ color }}>{label}</div>
        </div>
      }
    />
  );
}

const OFFER_VERDICT: Record<'accept' | 'counter' | 'reject' | 'keep', [string, string]> = {
  accept: ['выгодно — можно продавать', '#3ddc97'],
  counter: ['торгуйтесь', '#ffb547'],
  reject: ['дёшево', '#ff5a5f'],
  keep: ['не продавать', '#ff5a5f'],
};

function SellRow({ x }: { x: SellPick }) {
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const sub = (
    <>
      <span className="block truncate">{x.reason}</span>
      <span className="block truncate">мин. <span className="text-ink/90 font-medium">{money(x.view.min)}</span> · экономия {money(x.wage)}/год</span>
    </>
  );
  return (
    <PlayerRow
      p={x.p}
      sub={sub}
      right={
        <div className="text-right mr-1 shrink-0 leading-tight flex flex-col items-end gap-1" onClick={(e) => e.stopPropagation()}>
          <div className="num text-[14px] text-good">{x.best ? `до ${money(x.best)}` : '—'}</div>
          <div className={cx('text-[11px]', x.buyers ? 'text-muted' : 'text-warn')}>{x.buyers ? `${x.buyers} ${x.buyers % 10 === 1 && x.buyers % 100 !== 11 ? 'клуб' : x.buyers % 10 >= 2 && x.buyers % 10 <= 4 && (x.buyers % 100 < 12 || x.buyers % 100 > 14) ? 'клуба' : 'клубов'}` : 'нет покупателей'}</div>
          {x.p.listed
            ? <span className="text-[11px] text-ice">на трансфере</span>
            : <button className="press text-[12px] font-semibold accent-text" onClick={() => { const b = saleBlock(x.p); toast(act(() => setListed(x.p, true)), b ? 'bad' : 'good'); }}>На трансфер</button>}
        </div>
      }
    />
  );
}
