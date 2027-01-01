// Event tab: seasonal events that need a network connection. The real date comes from the Date header of
// this game's own web server, so changing the computer clock does not start or extend an event.
// Seasonal events: New Year Festival (January), Spring Bloom (April), Summer Festival (July), Halloween (October) and Christmas (December).
// Each has its own currency, prizes, worldwide boss and fort game; quests and the rest of the tab are shared.
import { global } from './vars.js';
import { loc } from './locale.js';
import { vBind, messageQueue, clearElement } from './functions.js';
import { unlockAchieve } from './achieve.js';
import { exHooks } from './expansion2.js';
import { armyRating } from './civics.js';
import { exFreeSoldiers } from './exbattle.js';
import { arenaCreate, arenaGet, arenaRemove, arenaAddAllies, arenaAddEnemies, arenaCrowd, arenaAlive, arenaMount, arenaTerrain, arenaBanner, W, H } from './exarena.js';
import { exPetPanel } from './ex3.js';
import { weeklyPanel } from './exweekly.js';

// ------------------------------------------------------------------ verified time
const net = { offset: null, checked: 0, error: false, busy: false };

export function eventSync(){
    if (net.busy || typeof fetch !== 'function'){ return; }
    net.busy = true;
    let url = window.location.href.split('#')[0].split('?')[0];
    fetch(`${url}?evtime=${Date.now()}`, { method: 'HEAD', cache: 'no-store' }).then(function(r){
        let d = r.headers.get('Date');
        let ms = d ? Date.parse(d) : NaN;
        if (!r.ok && r.status !== 304 || isNaN(ms)){ throw new Error('no date'); }
        net.offset = ms - Date.now();
        net.error = false;
    }).catch(function(){
        net.offset = null;
        net.error = true;
    }).finally(function(){
        net.checked = Date.now();
        net.busy = false;
    });
}

// for screens that only need the date: asks again at most once a minute while it is unknown
export function eventSyncOld(){ if (Date.now() - net.checked > 60000){ eventSync(); } }
export function eventNow(){
    return net.offset === null ? null : new Date(Date.now() + net.offset);
}

// ------------------------------------------------------------------ events
// month: 0-based UTC month the event runs in; cur: currency icon; boss: the worldwide boss (its own online counter);
// game: the fort-capture game (foe kind and arena theme); big: the day of the month with an extra big gift
function season(key, month, o){
    return Object.assign({
        key: key,
        active(now){ return now.getUTCMonth() === month; },
        id(now){ return `${key}${now.getUTCFullYear()}`; },
        end(now){ return Date.UTC(now.getUTCFullYear(), month + 1, 1); }
    }, o);
}
function newYearEarly(now){ return now.getTime() >= Date.UTC(2026, 11, 31, 22) && now.getTime() < Date.UTC(2027, 0, 1); }
export const exEvents = {
    newyear:   season('newyear', 0, { cur: 'coin', theme: 'newyear', big: 1,
        boss: { from: 10114448, keep: 101144, key: 'midnight-dragon', tok: '51588339-4965-4570-8c8a-9b778124821f', look: 'dragon', color: '#5b34c4', minion: 'elemental', minionColor: '#ffd23a' },
        // no fort game here: New Year has the Midnight Countdown and Resolutions instead (see below)
        // the first festival opened early, on December 31, 2026; it is the same event as January 2027
        active(now){ return now.getUTCMonth() === 0 || newYearEarly(now); },
        id(now){ return `newyear${now.getUTCFullYear() + (newYearEarly(now) ? 1 : 0)}`; },
        end(now){ return Date.UTC(now.getUTCFullYear() + (newYearEarly(now) ? 1 : 0), 1, 1); } }),
    spring:    season('spring', 3, { cur: 'blossom', theme: 'meadow', big: 22,
        boss: { key: 'thorn-wyrm', tok: 'c69bd32b-1b70-4803-ae2e-0abaed22bc3c', look: 'plant', color: '#3f8a3a', minion: 'scarab', minionColor: '#7a5a2a' },
        game: { foe: 'hound', color: '#c86a2a' } }),
    summer:    season('summer', 6, { cur: 'sunstone', theme: 'beach', big: 4,
        boss: { key: 'sun-leviathan', tok: 'bb6155f3-2e5b-4d29-ac92-2f1a08dca8c1', look: 'serpent', color: '#ff8a1a', minion: 'elemental', minionColor: '#ffb02e' },
        game: { foe: 'scarab', color: '#d84a2a' } }),
    halloween: season('halloween', 9, { cur: 'candycorn', theme: 'harvest', big: 31,
        boss: { key: 'pumpkin-king', tok: '93cf4f54-e9cc-4fce-83b1-83d2a850aa72', look: 'pumpkin', color: '#e07a1a', minion: 'wraith', minionColor: '#c8c8d8' },
        game: { foe: 'imp', color: '#4a7a2a' } }),
    // December 1 to December 31 (UTC)
    xmas:      season('xmas', 11, { cur: 'cane', theme: 'xmas', big: 25,
        boss: { from: 779448827732, keep: 0, key: 'frost-tyrant-2026', tok: 'e99d2f22-d639-4ac1-87f4-2b19e8d84afe', look: 'snowlord', color: '#1d4f8a', minion: 'hound', minionColor: '#8fb8de' },
        game: { foe: 'imp', snow: true } })
};
// the season the tab is showing, and its strings: a "key__season" string replaces "key" when it exists
let seasonKey = 'xmas';
function sl(k, v){
    if (seasonKey !== 'xmas'){
        let alt = `${k}__${seasonKey}`;
        let t = loc(alt, v);
        if (t !== alt){ return t; }
    }
    return loc(k, v);
}

export const xmasPrizes = {
    // Christmas
    // limited-time perks: last until the event ends
    cocoa:      { cost: 150, kind: 'food',    val: 8, limited: true, icon: 'cocoa' },
    sleigh:     { cost: 200, kind: 'storage', val: 8, limited: true, icon: 'sleigh' },
    gifts:      { cost: 200, kind: 'tax',     val: 8, limited: true, icon: 'gift' },
    nutcracker: { cost: 200, kind: 'army',    val: 8, limited: true, icon: 'nutcracker' },
    mistletoe:  { cost: 150, kind: 'growth',  val: 8, limited: true, icon: 'mistletoe' },
    cheer:      { cost: 150, kind: 'morale',  val: 2,  limited: true, icon: 'star' },
    elves:      { cost: 250, kind: 'know',    val: 5, limited: true, icon: 'elf' },
    // permanent prizes
    ornament:   { cost: 300, kind: 'reward',  val: 0.5,  max: 3, icon: 'ornament' },
    stocking:   { cost: 400, plasmid: 250,          max: 5, icon: 'stocking' },
    present:    { cost: 300, phage: 50,             max: 5, icon: 'gift' },
    // Expansion 3.0: more permanent prizes (they keep working after the event ends)
    snow_globe:  { cost: 350, kind: 'storage',   val: 1, max: 3, perm: true, icon: 'globe' },
    gingerbread: { cost: 400, kind: 'minmorale', val: 0.5, max: 3, perm: true, icon: 'ginger' },
    sleigh_bell: { cost: 350, kind: 'tax',       val: 1, max: 3, perm: true, icon: 'bell' },
    north_star:  { cost: 350, kind: 'food',      val: 1.5, max: 3, perm: true, icon: 'nstar' },
    candy_forge: { cost: 400, kind: 'army',      val: 1, max: 3, perm: true, icon: 'forge' },
    frost_crown: { cost: 600, kind: 'morale',    val: 0.5, max: 3, perm: true, icon: 'crown' },
    // New Year Festival
    ny_resolve:   { cost: 250, kind: 'know',     val: 5, limited: true, icon: 'scroll', season: 'newyear' },
    ny_toast:     { cost: 150, kind: 'morale',   val: 2,  limited: true, icon: 'toast', season: 'newyear' },
    ny_rockets:   { cost: 200, kind: 'army',     val: 8, limited: true, icon: 'rocket', season: 'newyear' },
    ny_feast:     { cost: 150, kind: 'growth',   val: 8, limited: true, icon: 'feast', season: 'newyear' },
    ny_clover:    { cost: 350, kind: 'food',     val: 1.5, max: 3, perm: true, icon: 'clover', season: 'newyear' },
    ny_calendar:  { cost: 400, kind: 'storage',  val: 1, max: 3, perm: true, icon: 'calendar', season: 'newyear' },
    ny_purse:     { cost: 450, kind: 'tax',      val: 1, max: 3, perm: true, icon: 'purse', season: 'newyear' },
    ny_clock:     { cost: 600, kind: 'morale',   val: 0.5, max: 3, perm: true, icon: 'clock', season: 'newyear' },
    // Spring Bloom
    sp_rain:      { cost: 150, kind: 'food',     val: 8, limited: true, icon: 'rain', season: 'spring' },
    sp_bees:      { cost: 150, kind: 'growth',   val: 8, limited: true, icon: 'bee', season: 'spring' },
    sp_kite:      { cost: 150, kind: 'morale',   val: 2,  limited: true, icon: 'kite', season: 'spring' },
    sp_market:    { cost: 200, kind: 'tax',      val: 8, limited: true, icon: 'basket', season: 'spring' },
    sp_seed:      { cost: 350, kind: 'food',     val: 1.5, max: 3, perm: true, icon: 'seed', season: 'spring' },
    sp_nest:      { cost: 400, kind: 'growth',   val: 1, max: 3, perm: true, icon: 'nest', season: 'spring' },
    sp_rainbow:   { cost: 600, kind: 'reward',   val: 0.5, max: 3, perm: true, icon: 'rainbow', season: 'spring' },
    // Summer Festival
    su_lemonade:  { cost: 150, kind: 'morale',   val: 2,  limited: true, icon: 'lemon', season: 'summer' },
    su_sun:       { cost: 150, kind: 'food',     val: 8, limited: true, icon: 'sun', season: 'summer' },
    su_regatta:   { cost: 200, kind: 'storage',  val: 8, limited: true, icon: 'boat', season: 'summer' },
    su_fireworks: { cost: 200, kind: 'army',     val: 8, limited: true, icon: 'firework', season: 'summer' },
    su_shell:     { cost: 350, kind: 'storage',  val: 1, max: 3, perm: true, icon: 'shell', season: 'summer' },
    su_compass:   { cost: 450, kind: 'tax',      val: 1, max: 3, perm: true, icon: 'compass', season: 'summer' },
    su_trophy:    { cost: 400, kind: 'army',     val: 1, max: 3, perm: true, icon: 'trophy', season: 'summer' },
    // Halloween
    hw_candy:     { cost: 150, kind: 'food',     val: 8, limited: true, icon: 'candy', season: 'halloween' },
    hw_cauldron:  { cost: 250, kind: 'know',     val: 5, limited: true, icon: 'cauldron', season: 'halloween' },
    hw_bats:      { cost: 200, kind: 'army',     val: 8, limited: true, icon: 'bat', season: 'halloween' },
    hw_costume:   { cost: 150, kind: 'morale',   val: 2,  limited: true, icon: 'mask', season: 'halloween' },
    hw_lantern:   { cost: 350, kind: 'storage',  val: 1, max: 3, perm: true, icon: 'lantern', season: 'halloween' },
    hw_broom:     { cost: 400, kind: 'growth',   val: 1, max: 3, perm: true, icon: 'broom', season: 'halloween' },
    hw_skull:     { cost: 600, kind: 'minmorale', val: 0.5, max: 3, perm: true, icon: 'skull', season: 'halloween' }
};

// prizes sold in a season (Plasmid and Phage items are sold in every season)
function seasonPrizes(key){
    return Object.keys(xmasPrizes).filter(function(k){
        let p = xmasPrizes[k];
        return (p.season || 'xmas') === key || k === 'stocking' || k === 'present';
    });
}
function state(){
    if (!global.stats['ex_event'] || typeof global.stats.ex_event !== 'object'){
        global.stats['ex_event'] = { id: '', canes: 0, earned: 0, spent: 0, perks: {}, bought: {}, gift: '', end: 0, ornaments: 0, frac: 0 };
    }
    let s = global.stats.ex_event;
    ['canes','earned','spent','end','ornaments','frac'].forEach(function(k){ if (typeof s[k] !== 'number'){ s[k] = 0; } });
    if (!s.perks || typeof s.perks !== 'object'){ s.perks = {}; }
    if (!s.bought || typeof s.bought !== 'object'){ s.bought = {}; }
    if (!s.keep || typeof s.keep !== 'object'){ s.keep = {}; }
    if (!s.q || typeof s.q !== 'object'){ s.q = { day: '', list: [] }; }
    if (!s.boss || typeof s.boss !== 'object'){ s.boss = { best: 0, day: '', paid: 0 }; }
    if (typeof s.boss.auto !== 'boolean'){ s.boss.auto = false; }
    if (!s.snow || typeof s.snow !== 'object'){ s.snow = { day: '', won: {} }; }
    if (!s.bell || typeof s.bell !== 'object'){ s.bell = { day: '', best: 0, top: 0 }; }
    if (!s.reso || typeof s.reso !== 'object'){ s.reso = { k: '', n: 0, day: '' }; }
    if (!s.lan || typeof s.lan !== 'object'){ s.lan = { day: '', best: 0, top: 0 }; }
    if (!s.town || typeof s.town !== 'object'){ s.town = { day: '', lit: 0, moves: 0, done: 0 }; }
    if (!s.cap || typeof s.cap !== 'object'){ s.cap = { n: 0, at: 0 }; }
    ['boss_best','realT'].forEach(function(k){ if (typeof s[k] !== 'number'){ s[k] = 0; } });
    return s;
}

function current(){
    let now = eventNow();
    if (!now){ return null; }
    let s = state();
    let sea = Object.values(exEvents).find(e => e.active(now));
    if (sea){
        seasonKey = sea.key;
        let id = sea.id(now);
        if (s.id !== id){
            // a new Christmas: fresh canes and shop (permanent prizes you already have stay)
            if (s.boss && s.boss.sent > 0 && global.civic && global.civic.garrison){ global.civic.garrison.workers += s.boss.sent; }
            s.id = id; s.canes = 50; s.earned = 50; s.spent = 0; s.perks = {}; s.bought = {}; s.gift = ''; s.frac = 0;
            s.q = { day: '', list: [] }; s.boss = { best: 0, day: '', paid: 0 }; s.snow = { day: '', won: {} };
            s.bell = { day: '', best: 0, top: s.bell.top || 0 }; s.reso = { k: '', n: 0, day: '' };
            s.lan = { day: '', best: 0, top: s.lan.top || 0 }; s.town = { day: '', lit: 0, moves: 0, done: 0 }; s.cap = { n: 0, at: 0 };
            s.end = sea.end(now);
            messageQueue(sl('ex_xmas_start'),'special',false,['events']);
        }
        return { key: sea.key, sea: sea, now: now, s: s };
    }
    return null;
}

// Limited perks count only while the verified date is before the event's end
function perkActive(key){
    let s = global.stats['ex_event'];
    if (!s || !s.perks || !s.perks[key]){ return false; }
    let now = eventNow();
    return now !== null && now.getTime() < s.end;
}

// Permanent world perks: every tier the world has beaten gives everyone one tiny bonus (+0.05%), rotating through six kinds
const worldKinds = ['know','food','storage','tax','army','growth'];
export function worldPerk(kind){
    let i = worldKinds.indexOf(kind);
    let t = global.stats && global.stats['ex_wb_tier'] ? Number(global.stats.ex_wb_tier) : 0;
    if (i < 0 || !(t > 0)){ return 0; }
    return t > i ? (Math.floor((t - i - 1) / 6) + 1) * 0.05 : 0;
}
export function eventBonus(kind){
    let total = 0;
    Object.keys(xmasPrizes).forEach(function(k){
        let p = xmasPrizes[k];
        if (p.kind === kind && p.limited && perkActive(k)){ total += p.val; }
    });
    total += worldPerk(kind) + resoBonus(kind);
    let s = global.stats['ex_event'];
    if (kind === 'reward'){
        total += s && s.ornaments ? s.ornaments * xmasPrizes.ornament.val : 0;
    }
    // permanent prizes (kept forever in s.keep)
    if (s && s.keep){
        Object.keys(s.keep).forEach(function(k){
            let p = xmasPrizes[k];
            if (p && p.perm && p.kind === kind){ total += s.keep[k] * p.val; }
        });
    }
    return total;
}
exHooks.eventBonus = function(kind){
    return eventBonus(kind) * (global.race && global.race['divine_trial'] ? exHooks.favor('gods_perm') / 100 : 1);
};

// Once per long game loop: earn Candy Canes and resync the clock.
// Expansion 3.0: passive Candy Canes come from real time played (1 per real minute), not game days or population,
// so Time Speed and huge populations don't make them too easy. Daily quests, the boss and snowball fights give the rest.
let lastWorld = 0;
let lastEventTick = 0;
export function eventTick(){
    // Time Speed runs the long loop many times a second: the event only needs real-time updates
    let nowT = Date.now();
    if (nowT - lastEventTick < 700){ return; }
    lastEventTick = nowT;
    if (!net.checked || Date.now() - net.checked > 600000){ eventSync(); }
    let ev = current();
    // the event ended (or the game went offline for good): troops at the Frost Tyrant come home
    if (!ev && net.offset !== null && global.stats.ex_event && global.stats.ex_event.boss && global.stats.ex_event.boss.sent > 0){
        // they fought until the event's last second
        let eb = bossState(global.stats.ex_event);
        worldFight(eb, Math.max(eb.at, Math.min(eventNow().getTime(), global.stats.ex_event.end || 0)));
        bossRecall(true);
    }
    if (!ev || !global.race || global.race.species === 'protoplasm'){ return; }
    let tnow = Date.now();
    let secs = lastWorld ? Math.min(5, (tnow - lastWorld) / 1000) : 0;
    lastWorld = tnow;
    worldTick(ev, secs);
    if (document.getElementById('exEvent')){ worldArena(ev, secs); }
    let now = Date.now();
    if (!ev.s.realT || now - ev.s.realT > 600000){ ev.s.realT = now; }
    let mins = (now - ev.s.realT) / 60000;
    if (mins >= 1){
        let n = Math.floor(mins);
        ev.s.realT += n * 60000;
        ev.s.canes += n;
        ev.s.earned += n;
    }
    questTick(ev);
}

// ------------------------------------------------------------------ daily quests (3 new ones every real day)
const questPool = ['build','citizens','research','knowledge','days','snowball','boss','spend','soldiers'];
const questExtra = { newyear: ['lantern','town'] };     // quests only one season has
function cityCount(){
    let n = 0;
    Object.keys(global.city || {}).forEach(function(k){ if (global.city[k] && typeof global.city[k].count === 'number'){ n += global.city[k].count; } });
    return n;
}
function techCount(){ let n = 0; Object.keys(global.tech || {}).forEach(k => n += Number(global.tech[k]) || 0); return n; }
function questValue(type, s){
    switch (type){
        case 'build': return cityCount();
        case 'citizens': return global.resource[global.race.species] ? global.resource[global.race.species].amount : 0;
        case 'research': return techCount();
        case 'knowledge': return global.stats.know || 0;
        case 'days': return global.stats.days || 0;
        case 'snowball':
            if (seasonKey === 'newyear'){ return s.bell.day === s.q.day && s.bell.best >= 5 ? 1 : 0; }
            return Object.keys(s.snow.won || {}).length && s.snow.day === s.q.day ? 1 : 0;
        case 'boss': return s.boss.day === s.q.day ? 1 : 0;   // sent troops to the Frost Tyrant today
        case 'spend': return s.spent;
        case 'lantern': return s.lan.day === s.q.day ? s.lan.best : 0;
        case 'town': return s.town.day === s.q.day && s.town.done ? 1 : 0;
        case 'soldiers': return global.civic && global.civic.garrison ? global.civic.garrison.workers : 0;
    }
    return 0;
}
function questMake(type, s){
    let base = questValue(type, s);
    switch (type){
        // kept small so a brand new civilization can finish them too
        case 'build': return { type, base, need: 10, reward: 50 };
        case 'citizens': return { type, base: 0, need: Math.max(10, Math.round(base * 1.03) + 3), reward: 40 };
        case 'research': return { type, base, need: 3, reward: 60 };
        case 'knowledge': return { type, base, need: Math.max(500, Math.round(global.resource.Knowledge ? global.resource.Knowledge.max : 500)), reward: 50 };
        case 'days': return { type, base, need: 45, reward: 40 };
        case 'snowball': return { type, base: 0, need: 1, reward: 60 };
        case 'boss': return { type, base: 0, need: 1, reward: 50 };
        case 'spend': return { type, base, need: 100, reward: 40 };
        case 'lantern': return { type, base: 0, need: 5, reward: 50 };
        case 'town': return { type, base: 0, need: 1, reward: 50 };
        case 'soldiers': return { type, base: 0, need: Math.max(5, Math.round(base * 1.05) + 2), reward: 40 };
    }
}
function questTick(ev){
    let s = ev.s;
    let day = ev.now.toISOString().slice(0, 10);
    // v2 quests are easier: re-roll today's list once if none of it is finished yet
    if (s.q.day !== day || (s.q.v !== 2 && !s.q.list.some(q => q.done))){
        // the same three quests for everyone that day (picked from the date)
        let seed = Number(day.replace(/-/g, '')) % 233280;
        // quests that need an army are swapped out for players who don't have one yet
        let army = global.civic && global.civic.garrison && global.civic.garrison.display && global.civic.garrison.max >= 5;
        let pool = questPool.concat(questExtra[ev.key] || []).filter(k => army || !['boss','soldiers'].concat(ev.sea.game ? ['snowball'] : []).includes(k));
        let list = [];
        for (let i = 0; i < 3; i++){
            seed = (seed * 9301 + 49297) % 233280;
            let k = pool.splice(Math.floor(seed / 233280 * pool.length), 1)[0];
            list.push(questMake(k, s));
        }
        s.q = { day: day, list: list, v: 2 };
    }
    s.q.list.forEach(function(q){
        if (q.done){ return; }
        let have = questValue(q.type, s) - q.base;
        q.have = Math.max(0, have);
        if (have >= q.need){
            q.done = true;
            s.canes += q.reward; s.earned += q.reward;
            messageQueue(sl('ex3_quest_done',[sl(`ex3_quest_${q.type}`,[q.need.toLocaleString()]), q.reward]),'success',false,['events']);
        }
    });
}

// ------------------------------------------------------------------ the Frost Tyrant (worldwide boss)
// One Frost Tyrant for every player: its health is shared online, so everyone's damage adds up. Deploy as many soldiers
// as you want; while they fight each one deals 1 damage every second, whatever your army is worth, so new players count
// just as much. The damage is sent to the shared counter every 15 seconds. See tyrantTierHp for the health of each tier. The event tab needs a connection,
// so nothing is dealt (or lost) while you are offline.
const worldUrl = 'https://abacus.jasoncameron.dev';
const worldNs = 'evolve-fanfork-v3';
function worldKey(){ return exEvents[seasonKey].boss.key; }
// this counter's own key (anyone can read it in the game files; it only lets the game add damage)
function worldTok(){ return exEvents[seasonKey].boss.tok; }
const world = { total: null, err: false, busy: false, last: 0, synced: 0, key: '', others: 0, seen: [] };
// share of the soldiers in the fight that fall every second: 1% at tier 1, a quarter of a percent more each tier, 5% at most
export function bossLossAt(tier){ return Math.min(0.05, 0.01 + 0.0025 * (Math.max(1, tier) - 1)); }
function bossLoss(){ return bossLossAt(world.total !== null ? tyrantTier(world.total).tier : bossState(state()).lastTier); }
// The shared counter only knows damage, so the other players' soldiers are worked out from it: the damage that wasn't yours
// over the last minute, divided by what one of your soldiers deals.
function worldOthers(dmg, secs){
    world.seen.push({ dmg: Math.max(0, dmg), secs: secs });
    let d = 0, t = 0;
    for (let i = world.seen.length - 1; i >= 0; i--){
        if (t >= 60){ world.seen.splice(0, i + 1); break; }
        d += world.seen[i].dmg; t += world.seen[i].secs;
    }
    world.others = t > 0 ? d / t / soldierPower() : 0;
}
function othersNow(){ return Date.now() - world.synced > 90000 ? 0 : Math.round(world.others); }
// the same for everyone: soldier rating and army bonuses don't matter here (since 3.5.1)
function soldierPower(){ return 1; }
// Before 3.5.1 damage used the soldier rating and bosses had 100x the health. `from` is what the counter said at the
// change and `keep` what that is worth on the new scale, so the world stayed on the same tier.
export function bossTotal(v){
    let bo = exEvents[seasonKey].boss;
    return Math.max(0, v - (bo.from || 0) + (bo.keep || 0));
}
// health of a tier; a boss can have its own first tier (hp) and growth (grow)
export function tyrantTierHp(t){
    let bo = (exEvents[seasonKey] && exEvents[seasonKey].boss) || {};
    return (bo.hp || 25000) * ((bo.grow || 1.8) ** (t - 1)) * (1 + (t - 1) * 0.05);
}
// which tier the world is on, and how much of it is left
export function tyrantTier(total){
    let t = 1, left = total || 0;
    while (left >= tyrantTierHp(t) && t < 500){ left -= tyrantTierHp(t); t++; }
    return { tier: t, done: left, hp: tyrantTierHp(t) };
}
function bossState(s){
    let b = s.boss;
    ['best','sent','pending','dealt','lastTier','share','shareTier','at'].forEach(function(k){ if (typeof b[k] !== 'number' || !isFinite(b[k])){ b[k] = 0; } });
    if (typeof b.day !== 'string'){ b.day = ''; }
    // damage from before 3.5.1 moves to the new scale once
    if (!b.flat){ b.flat = 1; b.pending /= 100; b.share /= 100; }
    return b;
}
function worldSync(ev){
    if (world.busy || typeof fetch !== 'function'){ return; }
    let b = bossState(ev.s);
    let send = Math.floor(b.pending), key = worldKey();
    world.busy = true;
    // give up after 10 seconds, so a request that never answers can't block the boss
    let ctl = typeof AbortController === 'function' ? new AbortController() : null;
    let stop = ctl ? setTimeout(function(){ ctl.abort(); }, 10000) : null;
    let sig = ctl ? { signal: ctl.signal } : {};
    let req = send >= 1
        ? fetch(`${worldUrl}/update/${worldNs}/${worldKey()}?value=${send}`, Object.assign({ method: 'POST', headers: { Authorization: `Bearer ${worldTok()}` }, cache: 'no-store' }, sig))
        : fetch(`${worldUrl}/get/${worldNs}/${worldKey()}`, Object.assign({ cache: 'no-store' }, sig));
    req.then(r => r.json()).then(function(j){
        if (typeof j.value !== 'number'){ throw new Error('bad'); }
        if (send >= 1){ b.pending = Math.max(0, b.pending - send); b.dealt += send; }
        if (key !== worldKey()){ return; }   // the season changed while this was on its way
        let at = Date.now();
        let total = bossTotal(j.value);
        if (world.total !== null && world.synced){ worldOthers(total - world.total - send, Math.max(1, (at - world.synced) / 1000)); }
        world.total = total; world.err = false; world.synced = at;
        let beaten = tyrantTier(world.total).tier - 1;
        if (beaten > (global.stats['ex_wb_tier'] || 0)){ global.stats['ex_wb_tier'] = beaten; }
        worldRewards(ev);
    }).catch(function(){ world.err = true; }).finally(function(){ if (stop){ clearTimeout(stop); } world.busy = false; world.last = Date.now(); });
}
// everyone who fought the fallen tier gets plasmids, phage and a random prize
function bossLoot(tier){
    let pl = Math.max(1, Math.floor(Math.sqrt(tier) * 3));
    let parts = [];
    if (global.prestige && global.prestige.Plasmid){ global.prestige.Plasmid.count += pl; global.stats.plasmid = (global.stats.plasmid || 0) + pl; parts.push(`${pl} ${loc('resource_Plasmid_name')}`); }
    if (global.prestige && global.prestige.Phage){ let ph = Math.max(1, Math.floor(tier / 2)); global.prestige.Phage.count += ph; global.stats.phage = (global.stats.phage || 0) + ph; parts.push(`${ph} ${loc('resource_Phage_name')}`); }
    let pick = ['Money','Knowledge','Food','Stone','Iron','Copper'][Math.floor(Math.random() * 6)];
    let r = global.resource[pick];
    if (r && r.display && r.max > 0){ let add = Math.round(r.max * 0.25); r.amount = Math.min(r.max, r.amount + add); parts.push(`${fmtBig(add)} ${r.name}`); }
    if (parts.length){ messageQueue(loc('ex4_wboss_loot',[tier, parts.join(', ')]),'success',false,['events']); }
}
function reward(ev, n, msg){
    ev.s.canes += n; ev.s.earned += n;
    messageQueue(`${msg} ${sl('ex3_canes_won',[n])}`,'success',false,['events']);
}
// tiers the world beat while your troops were out, and your own share of the current tier
function worldRewards(ev){
    let b = bossState(ev.s);
    let w = tyrantTier(world.total);
    if (!b.lastTier){ b.lastTier = w.tier; }
    if (w.tier > b.lastTier){
        if (b.sent > 0 || b.share > 0){
            let n = Math.min(5, w.tier - b.lastTier);
            reward(ev, 40 * n, sl('ex3_wboss_fell',[w.tier - 1]));
            bossLoot(w.tier - 1);
            b.best = Math.max(b.best, w.tier - 1);
            ev.s.boss_best = Math.max(ev.s.boss_best, w.tier - 1);
        }
        b.lastTier = w.tier;
    }
    if (b.shareTier !== w.tier){ b.shareTier = w.tier; b.share = 0; }
}
// The fight goes on in real time, even while the game is closed: b.at is the (verified) time it was last worked out, and
// everything since then is settled in one go. Soldiers fall at a steady rate, so one long wait or many short ticks
// give the same result.
function worldFight(b, until){
    let secs = b.at > 0 ? Math.max(0, (until - b.at) / 1000) : 0;
    b.at = until;
    if (!(b.sent > 0) || secs <= 0){ return { dmg: 0, dead: 0, secs: 0 }; }
    let rate = bossLoss();
    let f = 1 - Math.exp(-rate * secs);
    let dmg = b.sent * soldierPower() * f / rate;
    b.lossAcc = (b.lossAcc || 0) + b.sent * f;
    let dead = Math.min(b.sent, Math.floor(b.lossAcc));
    b.lossAcc -= dead; b.sent -= dead; b.fallen = (b.fallen || 0) + dead;
    if (b.sent === 0){ b.lossAcc = 0; }
    return { dmg: dmg, dead: dead, secs: secs };
}
// your damage this tick (called from eventTick with real seconds)
function worldTick(ev, secs){
    // a new season's boss: start from its own counter, and look it up right away
    if (world.key !== worldKey()){ world.key = worldKey(); world.total = null; world.last = 0; world.synced = 0; world.others = 0; world.seen = []; }
    let b = bossState(ev.s);
    let loss = 1 - Math.exp(-bossLoss() * secs);
    world.others *= 1 - loss;
    if (world.total !== null){
        // the fight is hard: soldiers fall in battle however strong the army is
        let r = worldFight(b, ev.now.getTime()), dmg = r.dmg;
        if (r.secs > 120 && dmg > 0){ messageQueue(loc('ex6_wboss_away',[fmtBig(dmg), r.dead.toLocaleString()]),'info',false,['events']); }
        b.pending += dmg;
        // every 10% of the tier you deal yourself gives 10 Candy Canes (up to 10 times per tier)
        let w = tyrantTier(world.total);
        if (dmg > 0 && b.shareTier === w.tier){
            let before = Math.floor(b.share / (w.hp * 0.1));
            b.share += dmg;
            let after = Math.min(10, Math.floor(b.share / (w.hp * 0.1)));
            if (after > before){ reward(ev, 10 * (after - before), sl('ex3_wboss_share',[after * 10])); }
        }
    }
    let wait = world.err ? 8000 : (b.sent > 0 || b.pending >= 1 ? 15000 : 30000);
    if (Date.now() - world.last > wait){ worldSync(ev); }
}
export function bossDeploy(n){
    let ev = current();
    if (!ev || world.err || world.total === null){ return false; }
    n = Math.min(Math.floor(n), exFreeSoldiers());
    if (!(n > 0)){ return false; }
    let b = bossState(ev.s);
    global.civic.garrison.workers -= n;
    b.sent += n;
    joinedToday(ev, b);
    worldArena(ev);
    return true;
}
// 15 coins the first time each day that soldiers join the fight
function joinedToday(ev, b){
    let day = ev.now.toISOString().slice(0, 10);
    if (b.day !== day){ b.day = day; reward(ev, 15, sl('ex3_wboss_daily')); }
}
// Auto-send: while it is on, training goes on after the barracks are full and every extra soldier joins the boss fight
// (the army at home stays full). Called from the training code in main.js.
export function bossAuto(){
    let s = global.stats['ex_event'];
    if (!s || !s.boss || s.boss.auto !== true || !(global.civic.garrison.max > 0)){ return false; }
    // not while the boss can't be reached (like the Send button)
    if (world.err || world.total === null){ return false; }
    let now = eventNow();
    return now !== null && now.getTime() < s.end;
}
export function bossDraft(){
    let ev = current();
    if (!ev){ return; }
    let b = bossState(ev.s);
    b.sent++;
    joinedToday(ev, b);
}
// Soldiers come home as far as there is room in the barracks. The others keep fighting, unless the event is over (all).
export function bossRecall(all){
    let s = state();
    let b = bossState(s);
    let g = global.civic && global.civic.garrison;
    let home = g ? Math.max(0, Math.min(b.sent, g.max - g.workers)) : 0;
    if (home > 0){ g.workers += home; }
    b.sent = all ? 0 : b.sent - home;
    if (b.sent > 0){ messageQueue(loc('ex9_wboss_full',[home.toLocaleString(), b.sent.toLocaleString()]),'info',false,['events']); }
    let ev = current();
    if (ev){ worldArena(ev, 0, b.sent === 0); } else { arenaRemove('xmasboss'); }
}
// the battle picture: your troops and everyone else's against the shared Tyrant, whose health bar is the world's.
// It is one long fight: soldiers join, fall and go home, and a new tier only refills the boss.
function worldArena(ev, secs, leave){
    let b = bossState(ev.s);
    let a = arenaGet('xmasboss');
    let others = othersNow();
    if (world.total === null || b.sent + others <= 0){ if (a){ arenaRemove('xmasboss'); } return; }
    let w = tyrantTier(world.total);
    if (!a || a.season !== ev.sea.key){
        let bo = ev.sea.boss;
        a = arenaCreate('xmasboss', { theme: ev.sea.theme, indestructible: true, terrain: arenaTerrain(ev.sea.theme, 777, { n: 6 }) });
        a.season = ev.sea.key; a.tier = w.tier;
        arenaAddEnemies(a, { n: 1, boss: true, kind: bo.look === 'snowlord' ? 'snowlord' : 'demon', look: bo.look, label: sl('ex3_boss_name',[w.tier]), ai: 'ranged', range: 60, rate: 1.1, speed: 10,
            hp: 1e15, power: 1, special: [bo.look === 'snowlord' ? 'frost' : 'volley','volley','dash'], r: 8, spawn: 'right', color: bo.color, immortal: true });
        arenaAddEnemies(a, { n: 4, kind: bo.minion, ai: 'melee', speed: 24, rate: 1.4, hp: 1e15, power: 1, color: bo.minionColor, immortal: true });
        a.bossBar = true;
    }
    arenaCrowd(a, { mine: { n: b.sent, leave: !!leave }, others: { n: others } }, 1 - Math.exp(-bossLoss() * (secs || 0)));
    let boss = a.units.find(u => u.boss);
    if (a.tier !== w.tier){
        a.tier = w.tier;
        if (boss){ boss.label = sl('ex3_boss_name',[w.tier]); }
        arenaBanner(a, sl('ex3_boss_title',[w.tier]), 3);
    }
    if (boss){ boss.hp = boss.max * Math.max(0.01, 1 - (w.done + b.pending) / w.hp); }
    a.bossReal = { hp: Math.max(0, w.hp - w.done - b.pending), max: w.hp };
    a.title = sl('ex3_boss_title',[w.tier]);
    a.sub = loc('ex3_wboss_sub',[b.sent.toLocaleString(), others.toLocaleString()]);
}
export function bossInfoText(){
    let ev = current();
    if (!ev){ return ''; }
    let b = bossState(ev.s);
    if (world.err){ return sl('ex3_wboss_offline'); }
    if (world.total === null){ return sl('ex3_wboss_loading'); }
    let w = tyrantTier(world.total);
    let left = Math.max(0, w.hp - w.done - b.pending);
    return loc('ex3_wboss_info',[w.tier, fmtBig(left), fmtBig(w.hp), Math.max(0, (1 - left / w.hp) * 100).toFixed(2), b.sent.toLocaleString(), fmtBig(b.dealt + b.pending), fmtBig(b.sent * soldierPower())]) + ' · ' + loc('ex9_wboss_loss',[+(bossLossAt(w.tier) * 100).toFixed(2)]);
}
function fmtBig(v){
    if (v < 1e4){ return Math.floor(v).toLocaleString(); }
    let u = ['K','M','B','T','Qa','Qi'], i = -1;
    while (v >= 1000 && i < u.length - 1){ v /= 1000; i++; }
    return `${v.toFixed(2)}${u[i]}`;
}

// ------------------------------------------------------------------ snowball fight (capture every snow fort)
const snowDiff = { easy: { elves: 8, reward: 20 }, normal: { elves: 14, reward: 40 }, hard: { elves: 22, reward: 70 } };
const snowFight = { sent: 0, diff: '' };
export function snowStart(diff){
    let ev = current();
    if (!ev || !ev.sea.game || arenaGet('snowball') || !snowDiff[diff]){ return false; }
    let n = Math.min(exFreeSoldiers(), 40);
    if (n < 5){ return false; }
    global.civic.garrison.workers -= n;
    snowFight.sent = n; snowFight.diff = diff;
    let bases = [{ x: 60, y: 22, r: 9, owner: 'enemy' }, { x: 95, y: 66, r: 9, owner: 'enemy' }, { x: 132, y: 30, r: 9, owner: 'enemy' }];
    let g = ev.sea.game, th = ev.sea.key === 'xmas' ? 'snow' : ev.sea.theme;
    let a = arenaCreate('snowball', {
        theme: th, title: sl('ex3_snow_title',[loc(`ex3_snow_${diff}`)]), timer: 120, bases: bases,
        terrain: arenaTerrain(th, 31, { n: 6 }),
        onStep(ar){
            let held = ar.bases.filter(b => b.owner === 'ally').length;
            ar.sub = loc('ex3_snow_sub',[held, ar.bases.length]);
            if (held === ar.bases.length && ar.state === 'fight'){ ar.state = 'won'; snowEnd(ar, true); }
            else if (arenaAlive(ar, 'ally') === 0 && ar.state === 'fight'){ ar.state = 'lost'; snowEnd(ar, false); }
        },
        onEnd(why, ar){ snowEnd(ar, false); }
    });
    // snowballs don't hurt for real: knocked-out soldiers just walk home
    arenaAddAllies(a, { n: n, power: 1, hp: 3, rate: 0.9, range: 28, speed: 16, snow: !!g.snow });
    let elves = snowDiff[diff].elves;
    let made = arenaAddEnemies(a, { n: elves, kind: g.foe, color: g.color, ai: 'ranged', range: 26, rate: 0.8, speed: 13, hp: 3, power: 1, snow: !!g.snow, spawn: 'any' });
    made.forEach(function(u, i){ u.home = bases[i % bases.length]; u.x = u.home.x + (Math.random() - 0.5) * 10; u.y = u.home.y + (Math.random() - 0.5) * 10; u.px = u.x; u.py = u.y; });
    arenaBanner(a, sl('ex3_snow_go'), 2);
    return true;
}
function snowEnd(a, won){
    if (a._ended){ return; }
    a._ended = true;
    if (global.civic && global.civic.garrison){ global.civic.garrison.workers += snowFight.sent; }
    snowFight.sent = 0;
    let ev = current();
    let msg = sl(won ? 'ex3_snow_won' : 'ex3_snow_lost');
    if (won && ev){
        let day = ev.now.toISOString().slice(0, 10);
        if (ev.s.snow.day !== day){ ev.s.snow = { day: day, won: {} }; }
        if (!ev.s.snow.won[snowFight.diff]){
            ev.s.snow.won[snowFight.diff] = 1;
            let r = snowDiff[snowFight.diff].reward;
            ev.s.canes += r; ev.s.earned += r;
            msg += ' ' + sl('ex3_canes_won',[r]);
        }
        else { msg += ' ' + loc('ex3_snow_again'); }
    }
    arenaBanner(a, msg, 4);
    messageQueue(msg, won ? 'success' : 'warning', false, ['events']);
    setTimeout(function(){ arenaRemove('snowball'); }, 4000);
}

// ------------------------------------------------------------------ New Year: the Midnight Countdown
// A clock hand goes round, faster every time: ring the bell while it is in the green part at 12. One miss ends the round.
// Each bell above your best of the day pays coins, so you can try as often as you like.
const bellMax = 10, bellPay = 10;
export function bellPeriod(n){ return 3000 * 0.88 ** n; }      // ms for one trip around the clock
export function bellZone(n){ return 25 - n; }                  // degrees on each side of 12 that count
const bell = { on: false, n: 0, t0: 0, msg: '' };
function today(now){ return now.toISOString().slice(0, 10); }
// how far the hand is past its starting point (the far edge of the green part), in degrees
function bellAngle(t){ return (t - bell.t0) / bellPeriod(bell.n) * 360; }
export function bellStart(t){
    let ev = current();
    if (!ev || ev.key !== 'newyear' || bell.on){ return false; }
    bell.on = true; bell.n = 0; bell.t0 = t; bell.msg = '';
    return true;
}
export function bellRing(t){
    if (!bell.on){ return false; }
    let a = bellAngle(t), z = bellZone(bell.n);
    if (Math.abs(a - 360) > z){ bellOver(loc(a < 360 ? 'ex9_bell_early' : 'ex9_bell_late')); return false; }
    bell.n++;
    if (bell.n >= bellMax){ bellOver(loc('ex9_bell_all')); return true; }
    bell.t0 = t - (a - 360) / 360 * bellPeriod(bell.n);     // the hand goes on from where it is
    return true;
}
// the hand went past the green part without a ring
export function bellCheck(t){
    if (bell.on && bellAngle(t) - 360 > bellZone(bell.n)){ bellOver(loc('ex9_bell_late')); }
}
function bellOver(why){
    bell.on = false;
    bell.msg = `${why} ${loc('ex9_bell_score',[bell.n])}`;
    let ev = current();
    if (!ev){ return; }
    let b = ev.s.bell, day = today(ev.now);
    if (b.day !== day){ b.day = day; b.best = 0; }
    b.top = Math.max(b.top || 0, bell.n);
    if (bell.n > b.best){
        let n = (bell.n - b.best) * bellPay;
        b.best = bell.n;
        reward(ev, n, loc('ex9_bell_best',[bell.n]));
        bell.msg += ` ${sl('ex3_canes_won',[n])}`;
    }
}
function bellMount(el){
    let ticks = '';
    for (let i = 0; i < 12; i++){ ticks += `<path d="M100 14 V${i % 3 ? 20 : 26}" stroke="#ffd66b" stroke-width="${i % 3 ? 2 : 4}" transform="rotate(${i * 30} 100 100)"/>`; }
    el.innerHTML = `<div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap">
        <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="${loc('ex9_bell_head')}">
            <circle cx="100" cy="100" r="96" fill="#141a3c" stroke="#ffd66b" stroke-width="4"/>
            <path class="zone" fill="#3fae5a" opacity=".75"/>${ticks}
            <g class="hand"><path d="M100 108 L96 100 L100 20 L104 100 z" fill="#fff"/></g><circle cx="100" cy="100" r="6" fill="#ffd66b"/>
        </svg>
        <div style="flex:1;min-width:14rem"><button class="button is-warning" style="min-width:11rem;height:3.5rem;touch-action:manipulation"></button>
        <div class="has-text-warning count" style="margin-top:.4rem"></div><div class="has-text-advanced msg" role="status"></div></div></div>`;
    let zone = el.querySelector('.zone'), hand = el.querySelector('.hand'), btn = el.querySelector('button'), count = el.querySelector('.count'), msg = el.querySelector('.msg');
    let drawn = '';
    function draw(t){
        let n = bell.on ? bell.n : 0, z = bellZone(n) * Math.PI / 180;
        hand.setAttribute('transform', `rotate(${bell.on ? bellAngle(t) % 360 : 0} 100 100)`);
        let key = `${bell.on}|${n}|${bell.msg}|${state().bell.best}|${state().bell.day}`;
        if (key === drawn){ return; }
        drawn = key;
        let x = 92 * Math.sin(z), y = 92 * Math.cos(z);
        zone.setAttribute('d', `M100 100 L${100 - x} ${100 - y} A92 92 0 0 1 ${100 + x} ${100 - y} z`);
        btn.textContent = loc(bell.on ? 'ex9_bell_ring' : 'ex9_bell_start');
        let now = eventNow(), b = state().bell;
        count.textContent = bell.on ? loc('ex9_bell_now',[bell.n, bellMax]) : loc('ex9_bell_today',[now && b.day === today(now) ? b.best : 0, bellMax]);
        msg.textContent = bell.msg;
    }
    function frame(t){
        if (!document.body.contains(el)){ bell.on = false; return; }
        bellCheck(t);
        draw(t);
        if (bell.on){ requestAnimationFrame(frame); }
    }
    function press(){
        let t = performance.now();
        if (bell.on){ bellRing(t); draw(t); }
        else if (bellStart(t)){ requestAnimationFrame(frame); }
    }
    // on press, not on release, so the timing is right; keyboard presses arrive as a click with no pointer
    btn.addEventListener('pointerdown', function(e){ if (e.button === 0){ press(); } });
    btn.addEventListener('click', function(e){ if (e.detail === 0){ press(); } });
    bell.on = false;
    draw(performance.now());
}

// ------------------------------------------------------------------ New Year: Resolutions
// Promise one thing a day: it gives a bonus and costs a little of something else. Keeping the same promise every day makes
// the bonus grow; picking another one or missing a day starts it over. It works until the end of the next day.
export const resolutions = {
    thrift: { kind: 'tax',     step: 2, bad: 'food' },
    garden: { kind: 'food',    step: 2, bad: 'army' },
    train:  { kind: 'army',    step: 2, bad: 'growth' },
    tidy:   { kind: 'storage', step: 2, bad: 'tax' },
    study:  { kind: 'know',    step: 1, bad: 'storage' }
};
const resoMax = 6, resoBad = 2;
function resoDays(r, now){ return r.day ? Math.round((Date.parse(today(now)) - Date.parse(r.day)) / 86400000) : 99; }
function resoBonus(kind){
    let s = global.stats['ex_event'], r = s && s.reso, p = r && resolutions[r.k];
    if (!p || (p.kind !== kind && p.bad !== kind)){ return 0; }
    let now = eventNow();
    if (!now || now.getTime() >= s.end || resoDays(r, now) > 1){ return 0; }
    return p.kind === kind ? p.step * r.n : -resoBad;
}
export function resoPick(k){
    let ev = current();
    if (!ev || ev.key !== 'newyear' || !resolutions[k]){ return false; }
    let r = ev.s.reso, d = resoDays(r, ev.now);
    if (d <= 0){ return false; }
    r.n = r.k === k && d === 1 ? Math.min(resoMax, r.n + 1) : 1;
    r.k = k; r.day = today(ev.now);
    reward(ev, 5 * r.n, loc('ex9_reso_done',[loc(`ex9_reso_${k}`), r.n]));
    return true;
}
function resoList(){
    let now = eventNow(), r = state().reso;
    if (!now){ return []; }
    let d = resoDays(r, now);
    return Object.keys(resolutions).map(function(k){
        let p = resolutions[k], mine = r.k === k && d <= 1;
        let n = mine ? (d === 1 ? Math.min(resoMax, r.n + 1) : r.n) : 1;
        return {
            key: k, name: loc(`ex9_reso_${k}`), mine: mine, can: d > 0,
            desc: `${loc(`ex_bonus_${p.kind}`,[p.step * n]).replace(/\.$/, '')}, ${loc(`ex9_bad_${p.bad}`,[resoBad])}`,
            day: mine ? loc('ex9_reso_day',[r.n, resoMax]) : '',
            label: d <= 0 ? loc(mine ? 'ex9_reso_kept' : 'ex9_reso_wait') : loc(mine ? 'ex9_reso_keep' : 'ex9_reso_pick',[5 * n])
        };
    });
}

// ------------------------------------------------------------------ New Year: Lantern Wishes (a memory game)
// The lanterns light up in an order, one more every round: repeat it. One mistake ends the game. Every round above your best
// of the day pays coins.
export const lanMax = 10, lanPay = 6;
const lan = { on: false, seq: [], at: 0, show: false, msg: '' };
export function lanState(){ return lan; }
export function lanStart(){
    let ev = current();
    if (!ev || ev.key !== 'newyear' || lan.on){ return false; }
    lan.on = true; lan.seq = []; lan.msg = '';
    lanNext();
    return true;
}
function lanNext(){ lan.seq.push(Math.floor(Math.random() * 5)); lan.at = 0; lan.show = true; }
export function lanPress(i){
    if (!lan.on || lan.show){ return false; }
    if (lan.seq[lan.at] !== i){ lanOver(loc('ex11_lan_wrong'), lan.seq.length - 1); return false; }
    lan.at++;
    if (lan.at >= lan.seq.length){
        if (lan.seq.length >= lanMax){ lanOver(loc('ex11_lan_all'), lanMax); }
        else { lanNext(); }
    }
    return true;
}
function lanOver(why, n){
    lan.on = false; lan.show = false;
    lan.msg = `${why} ${loc('ex11_lan_score',[n])}`;
    let ev = current();
    if (!ev || ev.key !== 'newyear'){ return; }
    let l = ev.s.lan, day = today(ev.now);
    if (l.day !== day){ l.day = day; l.best = 0; }
    l.top = Math.max(l.top || 0, n);
    if (n > l.best){
        let coins = (n - l.best) * lanPay;
        l.best = n;
        reward(ev, coins, loc('ex11_lan_best',[n]));
        lan.msg += ` ${sl('ex3_canes_won',[coins])}`;
    }
}
const lanColors = ['#ff5a5a','#ffb02e','#5fd068','#4aa8ff','#c77dff'];
function lanMount(el){
    el.innerHTML = `<div style="display:flex;gap:.5rem;flex-wrap:wrap">${lanColors.map((c, i) => `<button class="exLan" data-i="${i}" aria-label="${loc('ex11_lan_one',[i + 1])}" style="width:3.6rem;height:5rem;padding:0;border:.125rem solid rgba(128,128,128,.6);border-radius:.5rem;background:#141a3c;cursor:pointer;touch-action:manipulation">
            <svg viewBox="0 0 40 56" width="44" height="62" aria-hidden="true"><path d="M20 2 v8" stroke="#ffd66b" stroke-width="2"/><rect x="12" y="9" width="16" height="4" fill="#c9a43b"/><ellipse class="glow" cx="20" cy="28" rx="15" ry="15" fill="${c}"/><rect x="12" y="43" width="16" height="4" fill="#c9a43b"/><text x="20" y="33" text-anchor="middle" font-size="14" fill="#fff">${i + 1}</text></svg></button>`).join('')}</div>
        <div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-top:.4rem"><button class="button is-warning exLanGo">${loc('ex11_lan_start')}</button><span class="has-text-warning count"></span><span class="has-text-advanced msg" role="status"></span></div>`;
    let lamps = [...el.querySelectorAll('.exLan')], go = el.querySelector('.exLanGo'), count = el.querySelector('.count'), msg = el.querySelector('.msg');
    let glow = function(i, on){ lamps[i].querySelector('.glow').setAttribute('opacity', on ? 1 : .28); lamps[i].style.borderColor = on ? '#fff' : 'rgba(128,128,128,.6)'; };
    let draw = function(){
        go.disabled = lan.on;
        let now = eventNow(), l = state().lan;
        count.textContent = lan.on ? loc('ex11_lan_round',[lan.seq.length, lanMax]) : loc('ex11_lan_today',[now && l.day === today(now) ? l.best : 0, lanMax]);
        msg.textContent = lan.on ? loc(lan.show ? 'ex11_lan_watch' : 'ex11_lan_turn') : lan.msg;
    };
    // show the order, a little faster every round
    let play = function(){
        let step = Math.max(260, 620 - lan.seq.length * 36), i = 0;
        draw();
        let next = function(){
            if (!document.body.contains(el)){ lan.on = false; lan.show = false; return; }
            if (!lan.on){ draw(); return; }
            if (i >= lan.seq.length){ lan.show = false; draw(); return; }
            let n = lan.seq[i++];
            glow(n, true);
            setTimeout(function(){ glow(n, false); setTimeout(next, step * 0.35); }, step);
        };
        setTimeout(next, 500);
    };
    go.addEventListener('click', function(){ if (lanStart()){ play(); } });
    lamps.forEach(function(b, i){
        glow(i, false);
        b.addEventListener('click', function(){
            if (!lan.on || lan.show){ return; }
            glow(i, true); setTimeout(function(){ glow(i, false); }, 180);
            lanPress(i);
            if (lan.on && lan.show){ play(); } else { draw(); }
        });
    });
    lan.on = false; lan.show = false;
    draw();
}

// ------------------------------------------------------------------ New Year: Light the Town (a puzzle a day)
// 16 windows; clicking one switches it and its neighbors. Everyone gets the same town each day. It is made by clicking a lit
// town a few times, so it can always be solved in that many moves.
export const townPay = 30, townBonus = 20;
function townFlip(lit, i){
    let x = i % 4, y = Math.floor(i / 4);
    [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
        let a = x + d[0], b = y + d[1];
        if (a >= 0 && a < 4 && b >= 0 && b < 4){ lit ^= 1 << (b * 4 + a); }
    });
    return lit;
}
export function townMake(day){
    let seed = Number(day.replace(/-/g, '')) % 233280, lit = 65535, clicks = [];
    let rnd = function(n){ seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
    let count = 4 + rnd(3);
    while (clicks.length < count){
        let i = rnd(16);
        if (!clicks.includes(i)){ clicks.push(i); lit = townFlip(lit, i); }
        // (a few sets of clicks cancel out: add one more then)
        if (clicks.length === count && lit === 65535){ count++; }
    }
    return { lit: lit, par: count, clicks: clicks };
}
function town(ev){
    let t = ev.s.town, day = today(ev.now);
    if (t.day !== day){ t.day = day; t.lit = townMake(day).lit; t.moves = 0; t.done = 0; }
    return t;
}
export function townPress(i){
    let ev = current();
    if (!ev || ev.key !== 'newyear' || !(i >= 0 && i < 16)){ return false; }
    let t = town(ev);
    if (t.done){ return false; }
    t.lit = townFlip(t.lit, i);
    t.moves++;
    if (t.lit === 65535){
        t.done = 1;
        let good = t.moves <= townMake(t.day).par;
        reward(ev, townPay + (good ? townBonus : 0), loc(good ? 'ex11_town_best' : 'ex11_town_won',[t.moves]));
    }
    return true;
}
export function townRestart(){
    let ev = current();
    if (!ev || ev.key !== 'newyear'){ return; }
    let t = town(ev);
    if (!t.done){ t.lit = townMake(t.day).lit; t.moves = 0; }
}

// ------------------------------------------------------------------ New Year: Time Capsule
// Bury coins and leave them alone: they grow for every full day they stay buried. Uses the verified date.
export const capLimit = 300, capRate = 5, capDays = 10;
function capAge(c, now){ return c.n > 0 && now ? Math.max(0, Math.min(capDays, Math.floor((now.getTime() - c.at) / 86400000))) : 0; }
export function capWorth(c, now){ return Math.floor(c.n * (1 + capAge(c, now) * capRate / 100)); }
export function capBury(n){
    let ev = current();
    n = Math.floor(Math.min(Number(n) || 0, capLimit));
    if (!ev || ev.key !== 'newyear' || ev.s.cap.n > 0 || n < 1 || ev.s.canes < n){ return false; }
    ev.s.canes -= n;
    ev.s.cap = { n: n, at: ev.now.getTime() };
    return true;
}
export function capOpen(){
    let ev = current();
    if (!ev || ev.key !== 'newyear' || !(ev.s.cap.n > 0)){ return 0; }
    let n = capWorth(ev.s.cap, ev.now), won = n - ev.s.cap.n;
    ev.s.cap = { n: 0, at: 0 };
    ev.s.canes += n; ev.s.earned += won;
    messageQueue(loc('ex11_cap_got',[n, won]),'success',false,['events']);
    return n;
}

function buy(key){
    let ev = current();
    if (!ev){ return false; }
    let s = ev.s, p = xmasPrizes[key];
    let owned = p.limited ? (s.perks[key] ? 1 : 0) : (key === 'ornament' ? s.ornaments : (p.perm ? (s.keep[key] || 0) : (s.bought[key] || 0)));
    if (owned >= (p.max || 1) || s.canes < p.cost){ return false; }
    s.canes -= p.cost;
    s.spent += p.cost;
    if (p.limited){ s.perks[key] = 1; }
    else if (key === 'ornament'){ s.ornaments++; }
    else if (p.perm){ s.keep[key] = (s.keep[key] || 0) + 1; }
    else {
        s.bought[key] = (s.bought[key] || 0) + 1;
        if (p.plasmid){
            let res = global.race.universe === 'antimatter' ? 'AntiPlasmid' : 'Plasmid';
            global.prestige[res].count += p.plasmid;
        }
        if (p.phage){ global.prestige.Phage.count += p.phage; }
    }
    messageQueue(loc('ex_xmas_bought',[sl(`ex_xmas_${key}`)]),'success',false,['events']);
    if (s.spent >= 1000 && ev.key === 'xmas'){ unlockAchieve('xmas_spirit'); }
    return true;
}

function openGift(){
    let ev = current();
    if (!ev){ return 0; }
    let day = ev.now.toISOString().slice(0, 10);
    if (ev.s.gift === day){ return 0; }
    ev.s.gift = day;
    let n = 25 + Math.floor(Math.random() * 51);
    if (ev.now.getUTCDate() === ev.sea.big){ n += 200; }
    ev.s.canes += n;
    ev.s.earned += n;
    messageQueue(sl('ex_xmas_gift_got',[n]),'success',false,['events']);
    return n;
}

// ------------------------------------------------------------------ art
const art = {
    cane: '<path d="M22 54 V22 a10 10 0 0 1 20 0 v4" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M22 54 V22 a10 10 0 0 1 20 0 v4" stroke="#e53935" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="5 5"/>',
    cocoa: '<rect x="16" y="26" width="26" height="26" rx="4" fill="#c0392b"/><path d="M42 32 h6 a5 5 0 0 1 0 10 h-6" stroke="#c0392b" stroke-width="4" fill="none"/><ellipse cx="29" cy="27" rx="12" ry="3" fill="#6d3b1f"/><path d="M24 20 q3-5 0-10 M32 20 q3-5 0-10" stroke="#ddd" stroke-width="2" fill="none"/>',
    sleigh: '<path d="M10 40 h34 l8-12 h4 l-8 16 h-38z" fill="#c0392b"/><path d="M8 50 h46" stroke="#ffd66b" stroke-width="3"/><path d="M14 44 v6 M44 44 v6" stroke="#ffd66b" stroke-width="2"/><rect x="18" y="26" width="12" height="12" fill="#2e7d32"/><rect x="31" y="30" width="9" height="8" fill="#1565c0"/>',
    gift: '<rect x="14" y="26" width="36" height="26" fill="#2e7d32"/><rect x="12" y="20" width="40" height="8" fill="#388e3c"/><rect x="29" y="20" width="6" height="32" fill="#e53935"/><path d="M32 20 c-8-10 -16-4 -10 0 M32 20 c8-10 16-4 10 0" stroke="#e53935" stroke-width="3" fill="none"/>',
    nutcracker: '<rect x="24" y="8" width="16" height="10" fill="#222"/><rect x="24" y="18" width="16" height="12" fill="#f1c27d"/><rect x="24" y="24" width="16" height="4" fill="#fff"/><rect x="22" y="30" width="20" height="16" fill="#c0392b"/><rect x="24" y="46" width="6" height="10" fill="#1565c0"/><rect x="34" y="46" width="6" height="10" fill="#1565c0"/><circle cx="32" cy="36" r="1.5" fill="#ffd66b"/>',
    mistletoe: '<path d="M32 10 v12" stroke="#7a5230" stroke-width="2"/><ellipse cx="24" cy="30" rx="9" ry="5" fill="#2e7d32" transform="rotate(-30 24 30)"/><ellipse cx="40" cy="30" rx="9" ry="5" fill="#2e7d32" transform="rotate(30 40 30)"/><circle cx="30" cy="34" r="3" fill="#fff"/><circle cx="35" cy="35" r="3" fill="#fff"/><circle cx="32" cy="39" r="3" fill="#fff"/>',
    star: '<path d="M32 8l6.5 14 15 1.6-11.2 10 3.2 14.9L32 41l-13.5 7.5 3.2-14.9-11.2-10 15-1.6z" fill="#ffd66b"/>',
    elf: '<path d="M20 26 L32 4 L44 26z" fill="#2e7d32"/><circle cx="32" cy="5" r="3" fill="#fff"/><circle cx="32" cy="34" r="10" fill="#f1c27d"/><path d="M22 32 l-6 -4 M42 32 l6 -4" stroke="#f1c27d" stroke-width="3"/><rect x="24" y="44" width="16" height="12" fill="#c0392b"/><circle cx="28" cy="33" r="1.5" fill="#222"/><circle cx="36" cy="33" r="1.5" fill="#222"/>',
    ornament: '<rect x="28" y="10" width="8" height="6" fill="#ffd66b"/><circle cx="32" cy="34" r="18" fill="#1565c0"/><path d="M16 32 q16 8 32 0" stroke="#ffd66b" stroke-width="3" fill="none"/><circle cx="26" cy="28" r="3" fill="#fff" opacity=".6"/>',
    stocking: '<path d="M22 10 h18 v26 l10 8 a6 6 0 0 1 -6 10 l-16 -6 a8 8 0 0 1 -6 -8z" fill="#c0392b"/><rect x="20" y="8" width="22" height="8" fill="#fff"/>',
    globe: '<rect x="18" y="48" width="28" height="8" rx="2" fill="#6d4c41"/><circle cx="32" cy="30" r="18" fill="#cfe8ff" stroke="#fff" stroke-width="2"/><path d="M20 40 h24" stroke="#fff" stroke-width="4"/><path d="M32 20 l6 14 h-12z" fill="#1b5e20"/><circle cx="24" cy="24" r="1.5" fill="#fff"/><circle cx="40" cy="22" r="1.2" fill="#fff"/><circle cx="36" cy="30" r="1" fill="#fff"/>',
    ginger: '<path d="M16 56 V34 L32 18 L48 34 V56z" fill="#a0522d"/><path d="M14 36 L32 16 L50 36" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="3 2"/><rect x="28" y="42" width="8" height="14" fill="#5d2f12"/><rect x="20" y="38" width="6" height="6" fill="#ffd66b"/><rect x="38" y="38" width="6" height="6" fill="#ffd66b"/><circle cx="24" cy="30" r="2" fill="#e53935"/><circle cx="40" cy="30" r="2" fill="#43a047"/>',
    bell: '<path d="M32 12 c-10 0 -14 10 -14 22 l-4 8 h36 l-4 -8 c0 -12 -4 -22 -14 -22z" fill="#ffd66b" stroke="#c9a43b" stroke-width="2"/><circle cx="32" cy="46" r="4" fill="#c9a43b"/><path d="M24 10 q8 -6 16 0" stroke="#c0392b" stroke-width="3" fill="none"/>',
    nstar: '<path d="M32 4 L36 28 L60 32 L36 36 L32 60 L28 36 L4 32 L28 28z" fill="#fff8c4" stroke="#ffd66b" stroke-width="1.5"/><circle cx="32" cy="32" r="5" fill="#ffd66b"/>',
    forge: '<rect x="12" y="34" width="40" height="18" rx="2" fill="#5d4037"/><path d="M16 34 l6 -16 h20 l6 16" fill="#8d6e63"/><path d="M26 30 q6 -14 12 0" fill="#ff7043"/><path d="M22 46 l6 -10 m4 10 l6 -10" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M22 46 l6 -10" stroke="#e53935" stroke-width="3" stroke-dasharray="2 2"/>',
    crown: '<path d="M12 44 l4 -22 10 10 6 -16 6 16 10 -10 4 22z" fill="#bfe9ff" stroke="#fff" stroke-width="1.5"/><rect x="12" y="44" width="40" height="6" rx="2" fill="#7fb3d5"/><circle cx="32" cy="34" r="3" fill="#4fc3f7"/>',
    // currencies
    blossom: '<g fill="#f8a5c2">' + [0,72,144,216,288].map(a => `<ellipse cx="32" cy="18" rx="9" ry="13" transform="rotate(${a} 32 32)"/>`).join('') + '</g><circle cx="32" cy="32" r="7" fill="#ffd66b"/>',
    sunstone: '<path d="M32 6 L48 24 L32 58 L16 24z" fill="#ffb02e" stroke="#ffe27a" stroke-width="2"/><path d="M16 24 H48 M32 6 L26 24 L32 58 L38 24z" stroke="#ffe27a" stroke-width="1.5" fill="none"/>',
    candycorn: '<path d="M32 6 C44 20 50 40 48 56 H16 C14 40 20 20 32 6z" fill="#fff8e0"/><path d="M19 32 H45 C47 40 48 48 48 56 H16 C16 48 17 40 19 32z" fill="#ff9a1a"/><path d="M17 46 H47 C48 50 48 53 48 56 H16 C16 53 16 50 17 46z" fill="#ffd23a"/>',
    coin: '<circle cx="32" cy="32" r="24" fill="#ffc83a" stroke="#c98a12" stroke-width="3"/><circle cx="32" cy="32" r="18" fill="none" stroke="#c98a12" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M32 18l4.2 8.8 9.6 1.2-7 6.7 1.8 9.6L32 39.6l-8.6 4.7 1.8-9.6-7-6.7 9.6-1.2z" fill="#fff3c0"/>',
    // new year
    scroll: '<rect x="16" y="10" width="32" height="44" rx="3" fill="#fff3d6"/><rect x="12" y="8" width="40" height="7" rx="3.5" fill="#d9b382"/><rect x="12" y="49" width="40" height="7" rx="3.5" fill="#d9b382"/><path d="M21 23 l2.5 3 4-5 M21 33 l2.5 3 4-5" stroke="#2e7d32" stroke-width="2.5" fill="none"/><path d="M31 24 h12 M31 34 h12 M22 43 h21" stroke="#8a6d3b" stroke-width="2"/>',
    toast: '<g transform="rotate(-14 22 34)"><path d="M15 12 h12 l-2 20 a4 4 0 0 1 -8 0z" fill="#ffe27a" stroke="#fff" stroke-width="1.5"/><path d="M21 36 V52 M15 53 h12" stroke="#fff" stroke-width="2.5"/></g><g transform="rotate(14 42 34)"><path d="M37 12 h12 l-2 20 a4 4 0 0 1 -8 0z" fill="#ffe27a" stroke="#fff" stroke-width="1.5"/><path d="M43 36 V52 M37 53 h12" stroke="#fff" stroke-width="2.5"/></g><path d="M32 4 v6 M24 5 l3 5 M40 5 l-3 5" stroke="#ffd23a" stroke-width="2" stroke-linecap="round"/>',
    rocket: '<path d="M32 4 L42 18 H22z" fill="#ffd23a"/><rect x="24" y="18" width="16" height="24" fill="#e53935"/><path d="M24 26 l16 -6 M24 36 l16 -6" stroke="#fff" stroke-width="3"/><path d="M27 42 h10 l-5 12z" fill="#ff9a1a"/><path d="M40 40 V60" stroke="#a0784a" stroke-width="2.5"/>',
    feast: '<ellipse cx="32" cy="48" rx="26" ry="7" fill="#eceff1"/><path d="M14 46 a18 16 0 0 1 36 0z" fill="#b5651d"/><path d="M20 38 q12 -10 24 0" stroke="#d98a3d" stroke-width="3" fill="none"/><circle cx="14" cy="47" r="3" fill="#43a047"/><circle cx="50" cy="47" r="3" fill="#e53935"/><path d="M26 24 q3-5 0-10 M38 24 q3-5 0-10" stroke="#ddd" stroke-width="2" fill="none"/>',
    clover: '<path d="M32 34 q2 14 10 24" stroke="#2e7d32" stroke-width="3.5" fill="none"/><g fill="#43a047" stroke="#2e7d32" stroke-width="1.5">' + [45,135,225,315].map(a => `<path d="M32 32 C22 24 22 10 28 10 Q32 10 32 15 Q32 10 36 10 C42 10 42 24 32 32z" transform="rotate(${a} 32 32)"/>`).join('') + '</g>',
    calendar: '<rect x="10" y="14" width="44" height="42" rx="4" fill="#fff"/><path d="M10 26 V18 a4 4 0 0 1 4 -4 H50 a4 4 0 0 1 4 4 V26z" fill="#e53935"/><path d="M20 8 v10 M44 8 v10" stroke="#90a4ae" stroke-width="4" stroke-linecap="round"/><path d="M27 36 l6 -4 V50 M27 50 h12" stroke="#263238" stroke-width="3.5" fill="none"/>',
    purse: '<path d="M22 20 Q32 26 42 20 C56 32 56 56 32 56 C8 56 8 32 22 20z" fill="#c62828"/><path d="M22 20 L18 10 Q32 16 46 10 L42 20 Q32 26 22 20z" fill="#e53935"/><path d="M21 21 Q32 27 43 21" stroke="#ffd23a" stroke-width="3" fill="none"/><circle cx="32" cy="41" r="8" fill="#ffc83a" stroke="#c98a12" stroke-width="2"/>',
    clock: '<circle cx="32" cy="32" r="25" fill="#5b34c4" stroke="#ffd23a" stroke-width="3"/><circle cx="32" cy="32" r="19" fill="#f5f0ff"/>' + [0,30,60,90,120,150,180,210,240,270,300,330].map(a => `<path d="M32 15 v3" stroke="#5b34c4" stroke-width="2" transform="rotate(${a} 32 32)"/>`).join('') + '<path d="M32 32 V18 M32 32 L28.5 21" stroke="#263238" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="2.5" fill="#e53935"/>',
    // spring
    rain: '<path d="M14 30 a10 10 0 0 1 10 -12 a12 12 0 0 1 22 2 a8 8 0 0 1 4 16 H18 a8 8 0 0 1 -4 -6z" fill="#cfd8dc"/><path d="M20 44 l-3 8 M32 44 l-3 8 M44 44 l-3 8" stroke="#4fc3f7" stroke-width="3" stroke-linecap="round"/>',
    bee: '<ellipse cx="32" cy="36" rx="14" ry="10" fill="#ffd23a"/><path d="M26 27 v18 M34 26 v20" stroke="#222" stroke-width="4"/><ellipse cx="26" cy="22" rx="7" ry="5" fill="#e3f2fd" opacity=".9"/><ellipse cx="38" cy="22" rx="7" ry="5" fill="#e3f2fd" opacity=".9"/><circle cx="46" cy="36" r="2" fill="#222"/>',
    kite: '<path d="M32 6 L50 26 L32 46 L14 26z" fill="#e53935"/><path d="M32 6 V46 M14 26 H50" stroke="#ffd66b" stroke-width="2"/><path d="M32 46 q-6 6 0 10 q6 4 0 8" stroke="#555" stroke-width="1.5" fill="none"/>',
    basket: '<path d="M10 30 H54 L48 54 H16z" fill="#a0522d"/><path d="M14 38 H50 M15 46 H49" stroke="#6d3b1f" stroke-width="2"/><path d="M18 30 q14 -22 28 0" stroke="#a0522d" stroke-width="3" fill="none"/><circle cx="24" cy="28" r="5" fill="#e53935"/><circle cx="34" cy="26" r="5" fill="#ffd23a"/><circle cx="42" cy="28" r="5" fill="#66bb6a"/>',
    seed: '<path d="M32 56 V30" stroke="#5d4037" stroke-width="3"/><path d="M32 34 q-16 -4 -16 -18 q14 0 16 18z" fill="#66bb6a"/><path d="M32 30 q14 -4 14 -16 q-12 0 -14 16z" fill="#81c784"/><ellipse cx="32" cy="56" rx="14" ry="4" fill="#795548"/>',
    nest: '<ellipse cx="32" cy="40" rx="22" ry="12" fill="#8d6e63"/><path d="M12 38 q20 8 40 0 M14 44 q18 6 36 0" stroke="#5d4037" stroke-width="2" fill="none"/><ellipse cx="26" cy="32" rx="5" ry="7" fill="#b3e5fc"/><ellipse cx="34" cy="31" rx="5" ry="7" fill="#fff"/><ellipse cx="41" cy="33" rx="5" ry="7" fill="#f8bbd0"/>',
    rainbow: '<g fill="none" stroke-width="5">' + ['#e53935','#fb8c00','#fdd835','#43a047','#1e88e5','#8e24aa'].map((c, i) => `<path d="M${8 + i * 4} 50 a${24 - i * 4} ${24 - i * 4} 0 0 1 ${48 - i * 8} 0" stroke="${c}"/>`).join('') + '</g>',
    // summer
    lemon: '<path d="M18 16 H46 L42 56 H22z" fill="#fff59d" stroke="#fff" stroke-width="2"/><circle cx="44" cy="18" r="8" fill="#ffeb3b" stroke="#fbc02d" stroke-width="2"/><path d="M36 10 L28 40" stroke="#e53935" stroke-width="2.5"/>',
    sun: '<circle cx="32" cy="32" r="12" fill="#ffca28"/><g stroke="#ffb300" stroke-width="3" stroke-linecap="round">' + [0,45,90,135,180,225,270,315].map(a => `<path d="M32 12 V6" transform="rotate(${a} 32 32)"/>`).join('') + '</g>',
    boat: '<path d="M8 42 H56 L48 54 H16z" fill="#8d6e63"/><path d="M32 8 V42" stroke="#5d4037" stroke-width="2"/><path d="M33 10 L52 38 H33z" fill="#fff"/><path d="M31 14 L16 38 H31z" fill="#e53935"/>',
    firework: '<g stroke-width="3" stroke-linecap="round">' + [0,40,80,120,160,200,240,280,320].map((a, i) => `<path d="M32 26 L32 8" stroke="${['#e53935','#fdd835','#42a5f5'][i % 3]}" transform="rotate(${a} 32 26)"/>`).join('') + '</g><path d="M32 58 V36" stroke="#888" stroke-width="2"/>',
    shell: '<path d="M32 54 L10 26 Q32 2 54 26z" fill="#ffccbc" stroke="#ff8a65" stroke-width="2"/><path d="M32 54 L20 18 M32 54 L32 12 M32 54 L44 18 M32 54 L14 24 M32 54 L50 24" stroke="#ff8a65" stroke-width="1.5"/>',
    compass: '<circle cx="32" cy="32" r="22" fill="#fff8e1" stroke="#c9a43b" stroke-width="4"/><path d="M32 14 L38 32 L32 50 L26 32z" fill="#e53935"/><path d="M26 32 L32 50 L38 32z" fill="#455a64"/><circle cx="32" cy="32" r="3" fill="#c9a43b"/>',
    trophy: '<path d="M20 10 H44 V24 a12 12 0 0 1 -24 0z" fill="#ffd66b"/><path d="M20 14 h-8 a8 8 0 0 0 8 12 M44 14 h8 a8 8 0 0 1 -8 12" stroke="#ffd66b" stroke-width="3" fill="none"/><rect x="29" y="36" width="6" height="10" fill="#c9a43b"/><rect x="20" y="46" width="24" height="8" rx="2" fill="#8d6e63"/>',
    // halloween
    pumpkin: '<ellipse cx="32" cy="38" rx="22" ry="18" fill="#fb8c00"/><path d="M32 20 C24 28 24 48 32 56 M32 20 C40 28 40 48 32 56" stroke="#e65100" stroke-width="2" fill="none"/><path d="M32 20 q2 -8 8 -10" stroke="#4e7a2a" stroke-width="4" fill="none"/><path d="M22 34 l5 -5 5 5z M36 34 l5 -5 5 5z" fill="#3e2700"/><path d="M22 44 q10 8 20 0 l-3 3 -3 -3 -4 3 -4 -3 -3 3z" fill="#3e2700"/>',
    candy: '<path d="M8 32 L18 24 L18 40z M56 32 L46 24 L46 40z" fill="#ab47bc"/><ellipse cx="32" cy="32" rx="16" ry="10" fill="#ff7043"/><path d="M24 24 L28 40 M32 22 L36 42 M40 24 L42 38" stroke="#fff" stroke-width="2.5"/>',
    cauldron: '<path d="M12 28 H52 L48 50 a16 6 0 0 1 -32 0z" fill="#37474f"/><ellipse cx="32" cy="28" rx="20" ry="5" fill="#76ff03"/><circle cx="26" cy="20" r="3" fill="#b2ff59"/><circle cx="36" cy="14" r="2.5" fill="#b2ff59"/><path d="M18 52 l-4 6 M46 52 l4 6" stroke="#37474f" stroke-width="3"/>',
    bat: '<path d="M32 26 q-6 -10 -12 -4 q-6 -6 -14 4 q6 0 8 6 q4 -4 8 2 q4 -4 10 -8 q6 4 10 8 q4 -6 8 -2 q2 -6 8 -6 q-8 -10 -14 -4 q-6 -6 -12 4z" fill="#311b92"/><circle cx="29" cy="28" r="1.5" fill="#ffeb3b"/><circle cx="35" cy="28" r="1.5" fill="#ffeb3b"/>',
    mask: '<path d="M8 24 Q32 14 56 24 Q54 44 40 44 Q32 36 24 44 Q10 44 8 24z" fill="#7e57c2"/><ellipse cx="22" cy="30" rx="6" ry="4" fill="#1a1a1a"/><ellipse cx="42" cy="30" rx="6" ry="4" fill="#1a1a1a"/><path d="M8 24 L2 18 M56 24 L62 18" stroke="#ffd66b" stroke-width="2"/>',
    lantern: '<rect x="20" y="14" width="24" height="36" rx="4" fill="#3e2723"/><rect x="24" y="18" width="16" height="28" rx="3" fill="#ffb300"/><path d="M26 8 h12 v6 h-12z" fill="#3e2723"/><path d="M32 2 v6" stroke="#3e2723" stroke-width="2"/><rect x="18" y="50" width="28" height="6" fill="#3e2723"/>',
    broom: '<path d="M44 6 L24 40" stroke="#8d6e63" stroke-width="4" stroke-linecap="round"/><path d="M24 40 L10 58 L22 54 L20 60 L30 52 L32 58 L34 46z" fill="#d4a24c"/><path d="M22 38 L32 46" stroke="#5d4037" stroke-width="3"/>',
    skull: '<path d="M14 30 a18 18 0 0 1 36 0 v10 l-6 4 v8 H20 v-8 l-6 -4z" fill="#eceff1"/><circle cx="25" cy="32" r="5" fill="#263238"/><circle cx="39" cy="32" r="5" fill="#263238"/><path d="M32 38 l-3 6 h6z" fill="#263238"/><path d="M26 52 v-6 M32 52 v-6 M38 52 v-6" stroke="#263238" stroke-width="1.5"/>'
};
export function xmasIcon(k, size){
    size = size || 40;
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="vertical-align:middle">${art[k] || art.star}</svg>`;
}
function banner(){
    if (seasonKey !== 'xmas'){ return seasonBanner(); }
    let flakes = '';
    for (let i = 0; i < 28; i++){
        let x = (i * 53) % 600, d = 4 + (i % 5), r = 1 + (i % 3) * 0.6;
        flakes += `<circle cx="${x}" cy="-5" r="${r}" fill="#fff" opacity=".85"><animate attributeName="cy" from="-5" to="125" dur="${d}s" begin="-${(i * 0.37) % d}s" repeatCount="indefinite"/><animate attributeName="cx" values="${x};${x + 8};${x}" dur="${d}s" repeatCount="indefinite"/></circle>`;
    }
    return `<svg viewBox="0 0 600 120" width="100%" role="img" aria-label="${sl('ex_xmas_title')}" style="display:block;border-radius:8px;max-height:120px">
        <defs><linearGradient id="xmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a3a"/><stop offset="1" stop-color="#23406e"/></linearGradient></defs>
        <rect width="600" height="120" fill="url(#xmSky)"/>
        <path d="M0 100 Q150 86 300 98 T600 94 V120 H0z" fill="#f4f8ff"/>
        <g transform="translate(470 18)"><path d="M30 0 L60 40 H44 L68 72 H-8 L16 40 H0z" fill="#1b5e20"/><rect x="24" y="72" width="12" height="12" fill="#6d4c41"/>
        <path d="M30 -10 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill="#ffd66b"/>
        <circle cx="20" cy="50" r="3" fill="#e53935"/><circle cx="40" cy="58" r="3" fill="#1e88e5"/><circle cx="32" cy="30" r="3" fill="#fdd835"/><circle cx="14" cy="64" r="3" fill="#fdd835"/><circle cx="50" cy="66" r="3" fill="#e53935"/></g>
        <g transform="translate(40 40) scale(.9)">${art.cane}</g>
        <g transform="translate(90 50) scale(.7)">${art.gift}</g>
        <text x="300" y="52" text-anchor="middle" font-family="Lato, sans-serif" font-size="26" fill="#fff">${sl('ex_xmas_title')}</text>
        ${flakes}
    </svg>`;
}

function snowPanel(){
    return `<h3 class="has-text-warning" style="margin-top:.8rem">${sl('ex3_snow_head')}</h3>
            <div class="has-text-advanced">${sl('ex3_snow_desc')}</div>
            <div class="ex-snow-arena" v-pre style="margin:.3rem 0"></div>
            <div style="display:flex;gap:.4rem;align-items:center;flex-wrap:wrap">
                <button v-for="d in ['easy','normal','hard']" :key="d" class="button is-small is-info" :disabled="fighting('snowball')" @click="snow(d)">{{ snowLabel(d) }}</button>
            </div>`;
}
function newYearPanel(){
    return `<h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex9_bell_head')}</h3>
            <div class="has-text-advanced">${loc('ex9_bell_desc',[bellPay, bellMax])}</div>
            <div class="ex-bell" v-pre style="margin:.4rem 0"></div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex9_reso_head')}</h3>
            <div class="has-text-advanced">${loc('ex9_reso_desc',[resoMax])}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.5rem;margin:.4rem 0">
                <div v-for="r in resos()" :key="r.key" :class="['ex-card', r.mine ? 'ex-can' : '']" style="border:.0625rem solid rgba(128,128,128,.5);padding:.4rem">
                    <div class="has-text-warning">{{ r.name }} <span class="has-text-success">{{ r.day }}</span></div><div>{{ r.desc }}</div>
                    <button class="button is-small" style="margin-top:.2rem" :disabled="!r.can" @click="reso(r.key)">{{ r.label }}</button>
                </div>
            </div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex11_lan_head')}</h3>
            <div class="has-text-advanced">${loc('ex11_lan_desc',[lanPay, lanMax])}</div>
            <div class="ex-lan" v-pre style="margin:.4rem 0"></div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex11_town_head')}</h3>
            <div class="has-text-advanced">{{ townText() }}</div>
            <div class="exTown" style="display:grid;grid-template-columns:repeat(4,3rem);gap:.25rem;margin:.4rem 0;padding:.5rem;background:#141233;border-radius:.4rem;width:max-content">
                <button v-for="w in windows()" :key="w.i" :aria-label="w.name" :aria-pressed="String(w.lit)" :disabled="w.done" @click="townGo(w.i)" :style="{ width: '3rem', height: '3rem', border: '.125rem solid #4a4580', borderRadius: '.2rem', cursor: 'pointer', touchAction: 'manipulation', background: w.lit ? '#ffd66b' : '#25214d' }"></button>
            </div>
            <div><button class="button is-small" :disabled="townDone()" @click="townAgain()">${loc('ex11_town_again')}</button> <span class="has-text-warning" role="status">{{ townInfo() }}</span></div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex11_cap_head')}</h3>
            <div class="has-text-advanced">${loc('ex11_cap_desc',[capRate, capDays, capLimit])}</div>
            <div class="exCap" style="display:flex;gap:.4rem;align-items:center;flex-wrap:wrap;margin:.4rem 0">
                <template v-if="!(s.cap.n > 0)"><input class="input is-small" type="number" min="1" max="${capLimit}" style="width:7rem" aria-label="${loc('ex11_cap_amount')}" v-model.number="bury">
                <button class="button is-small" :disabled="!(bury >= 1) || s.canes < Math.min(bury, ${capLimit})" @click="capIn()">${loc('ex11_cap_bury')}</button></template>
                <template v-else><span class="has-text-success">{{ capInfo() }}</span> <button class="button is-small" @click="capOut()">${loc('ex11_cap_open')}</button></template>
            </div>`;
}

function seasonBanner(){
    let k = seasonKey, extra = '';
    let sky = { spring: ['#7ec8f0','#d8f3ff'], summer: ['#2196f3','#bde8ff'], halloween: ['#120a2a','#3a1d4a'], newyear: ['#0a0f2e','#2b2260'] }[k];
    let ground = { spring: '#6fbf4a', summer: '#f3d58a', halloween: '#2e2410', newyear: '#dfe8fb' }[k];
    if (k === 'spring'){
        for (let i = 0; i < 16; i++){ let x = 20 + i * 37, c = ['#f8a5c2','#ffd23a','#fff','#ce93d8'][i % 4]; extra += `<circle cx="${x}" cy="${104 + (i % 3) * 4}" r="4" fill="${c}"/><path d="M${x} 108 v8" stroke="#2e7d32" stroke-width="1.5"/>`; }
        for (let i = 0; i < 10; i++){ let x = (i * 61) % 600, d = 6 + i % 4; extra += `<ellipse cx="${x}" cy="0" rx="3" ry="2" fill="#f8bbd0"><animate attributeName="cy" from="-5" to="120" dur="${d}s" begin="-${i * 0.7}s" repeatCount="indefinite"/><animate attributeName="cx" values="${x};${x + 30};${x}" dur="${d}s" repeatCount="indefinite"/></ellipse>`; }
        extra += `<circle cx="520" cy="28" r="16" fill="#fff59d"/><g transform="translate(40 40) scale(.9)">${art.blossom}</g><g transform="translate(96 48) scale(.7)">${art.bee}</g>`;
    }
    else if (k === 'summer'){
        extra += `<circle cx="520" cy="30" r="20" fill="#ffca28"/><path d="M0 92 Q75 84 150 92 T300 92 T450 92 T600 92 V102 H0z" fill="#29b6f6"><animate attributeName="d" values="M0 92 Q75 84 150 92 T300 92 T450 92 T600 92 V102 H0z;M0 92 Q75 100 150 92 T300 92 T450 92 T600 92 V102 H0z;M0 92 Q75 84 150 92 T300 92 T450 92 T600 92 V102 H0z" dur="3s" repeatCount="indefinite"/></path>
            <g transform="translate(40 40) scale(.9)">${art.sunstone}</g><g transform="translate(96 46) scale(.7)">${art.shell}</g><g transform="translate(440 40) scale(.8)">${art.boat}</g>`;
    }
    else if (k === 'newyear'){
        // a snowy town at midnight under fireworks
        for (let i = 0; i < 24; i++){ extra += `<circle cx="${(i * 97) % 600}" cy="${4 + (i * 31) % 60}" r="${0.6 + (i % 3) * 0.3}" fill="#fff" opacity=".7"/>`; }
        for (let i = 0; i < 18; i++){
            let x = i * 34, h = 16 + (i * 13) % 26;
            extra += `<rect x="${x}" y="${100 - h}" width="26" height="${h}" fill="#141233"/><rect x="${x + 5}" y="${105 - h}" width="4" height="4" fill="#ffd66b"/><rect x="${x + 16}" y="${105 - h}" width="4" height="4" fill="${i % 3 ? '#ffd66b' : '#3a3568'}"/>`;
        }
        [[150,30,'#ff5a7a'],[235,18,'#ffd23a'],[390,24,'#5ad1ff'],[455,40,'#9cff7a'],[570,26,'#ff9df0']].forEach(function(f, i){
            let rays = [0,45,90,135,180,225,270,315].map(a => `<path d="M0 -4 V-15" transform="rotate(${a})"/>`).join('');
            extra += `<g transform="translate(${f[0]} ${f[1]})"><g stroke="${f[2]}" stroke-width="2" stroke-linecap="round">${rays}<animateTransform attributeName="transform" type="scale" values="0.1;1.2;1.4" dur="2.4s" begin="-${i * 0.5}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;1;0" dur="2.4s" begin="-${i * 0.5}s" repeatCount="indefinite"/></g></g>`;
        });
        extra += `<path d="M0 100 Q150 90 300 100 T600 96 V120 H0z" fill="${ground}"/><g transform="translate(36 44) scale(.9)">${art.coin}</g><g transform="translate(96 54) scale(.7)">${art.rocket}</g><g transform="translate(490 42) scale(1)">${art.clock}</g>`;
    }
    else {
        extra += `<circle cx="510" cy="32" r="18" fill="#fff8e1"/><circle cx="502" cy="28" r="18" fill="#120a2a"/>`;
        for (let i = 0; i < 6; i++){ let x = 120 + i * 80, y = 20 + (i % 3) * 12; extra += `<g transform="translate(${x} ${y}) scale(.35)">${art.bat}<animateTransform attributeName="transform" type="translate" values="${x} ${y};${x + 20} ${y - 8};${x} ${y}" dur="${3 + i % 3}s" repeatCount="indefinite"/></g>`; }
        extra += `<g transform="translate(40 52) scale(.9)">${art.pumpkin}</g><g transform="translate(96 60) scale(.6)">${art.candycorn}</g><g transform="translate(470 62) scale(.8)">${art.pumpkin}</g>`;
    }
    return `<svg viewBox="0 0 600 120" width="100%" role="img" aria-label="${sl('ex_xmas_title')}" style="display:block;border-radius:8px;max-height:120px">
        <defs><linearGradient id="seSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
        <rect width="600" height="120" fill="url(#seSky)"/><path d="M0 100 Q150 90 300 100 T600 96 V120 H0z" fill="${ground}"/>
        ${extra}
        <text x="300" y="52" text-anchor="middle" font-family="Lato, sans-serif" font-size="26" fill="${k === 'halloween' ? '#ffb74d' : '#fff'}" stroke="rgba(0,0,0,.25)" stroke-width="1">${sl('ex_xmas_title')}</text>
    </svg>`;
}

// ------------------------------------------------------------------ tab
let drawnSeason = null;
export function drawEventTab(){
    let tab = $('#mTabEvent');
    if (!tab.length){ return; }
    clearElement(tab);
    if (net.offset === null && !net.busy){ eventSync(); }
    let evNow = net.offset !== null ? current() : null;
    drawnSeason = evNow ? evNow.key : '';
    let curIcon = evNow ? evNow.sea.cur : 'cane';
    tab.append(`<div id="exEvent" style="max-width:820px">
        <div v-if="mode() === 'checking'" class="has-text-advanced">${loc('ex_event_checking')}</div>
        <div v-if="mode() === 'offline'">
            <h2 class="has-text-warning">${loc('ex_event_tab')}</h2>
            <p class="has-text-danger">${loc('ex_event_offline')}</p>
            <button class="button" @click="retry()">${loc('ex_event_retry')}</button>
        </div>
        <div v-if="mode() === 'none'">
            <h2 class="has-text-warning">${loc('ex_event_tab')}</h2>
            <p>${loc('ex_event_none')}</p>
            <p class="has-text-advanced">${loc('ex_event_upcoming')}</p>
            <p v-if="ornaments()" class="has-text-success">${loc('ex_event_keep')} {{ ornaments() }}</p>
        </div>
        <div v-if="mode() === 'event'">
            ${evNow ? banner() : ''}
            <div style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin:.6rem 0">
                ${xmasIcon(curIcon, 36)}
                <span class="has-text-warning" style="font-size:1.2rem">{{ fmt(s.canes) }} ${sl('ex_xmas_canes')}</span>
                <span class="has-text-advanced">${loc('ex_xmas_ends')} {{ left() }}</span>
            </div>
            <div class="has-text-advanced">${sl('ex_xmas_earn')}</div>
            <div style="margin:.5rem 0">
                <button class="button is-success" :disabled="giftDone()" @click="gift()">${xmasIcon(curIcon === 'cane' ? 'gift' : curIcon, 22)} {{ giftLabel() }}</button>
            </div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex3_quests')}</h3>
            <div class="has-text-advanced">${sl('ex3_quests_desc')}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.5rem;margin:.4rem 0">
                <div v-for="q in quests()" :key="q.type" style="border:.0625rem solid rgba(128,128,128,.5);padding:.4rem">
                    <div :class="q.done ? 'has-text-success' : 'has-text-warning'">{{ q.name }}</div>
                    <div class="ex-ach-bar"><span :style="{ width: q.pct + '%' }"></span></div>
                    <div class="has-text-advanced">{{ q.prog }} · ${loc('ex3_quest_reward')} {{ q.reward }}</div>
                </div>
            </div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${sl('ex3_boss_head')}</h3>
            <div class="has-text-advanced">${sl('ex3_boss_desc')}</div>
            <div class="ex-boss-arena" v-pre style="margin:.3rem 0"></div>
            <div style="display:flex;gap:.4rem;align-items:center;flex-wrap:wrap">
                <span>${loc('ex3_free_soldiers')} {{ free() }}</span>
                <input class="input is-small" type="number" min="1" style="width:7rem" v-model.number="send">
                <button class="button is-small is-danger" @click="boss(send)">${loc('ex3_wboss_send')}</button>
                <button class="button is-small is-danger is-outlined" @click="boss(1e15)">${loc('ex3_wboss_send_all')}</button>
                <button class="button is-small" @click="recall()">${loc('ex3_wboss_recall')}</button>
                <label class="checkbox"><input type="checkbox" v-model="s.boss.auto"> ${loc('ex9_wboss_auto')}</label>
            </div>
            <div class="has-text-advanced">{{ bossInfo() }}</div>
            <div>
            </div>
            ${drawnSeason === 'newyear' ? newYearPanel() : snowPanel()}
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex_xmas_limited')}</h3>
            <div class="has-text-advanced">${sl('ex_xmas_limited_desc')}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.5rem;margin:.4rem 0">
                <div v-for="p in prizes(true)" :key="p.key" :class="['ex-card', p.maxed ? 'ex-maxed' : (p.can ? 'ex-can' : 'ex-cant')]" style="display:flex;gap:.5rem;align-items:center;border:.0625rem solid rgba(128,128,128,.5);padding:.4rem">
                    <span v-html="p.icon"></span>
                    <div style="flex:1"><div class="has-text-warning">{{ p.name }}</div><div>{{ p.desc }}</div>
                        <button class="button is-small" style="margin-top:.2rem" :disabled="!p.can" @click="buy(p.key)">{{ p.label }}</button></div>
                </div>
            </div>
            <h3 class="has-text-warning" style="margin-top:.8rem">${loc('ex_xmas_permanent')}</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.5rem;margin:.4rem 0">
                <div v-for="p in prizes(false)" :key="p.key" :class="['ex-card', p.maxed ? 'ex-maxed' : (p.can ? 'ex-can' : 'ex-cant')]" style="display:flex;gap:.5rem;align-items:center;border:.0625rem solid rgba(128,128,128,.5);padding:.4rem">
                    <span v-html="p.icon"></span>
                    <div style="flex:1"><div class="has-text-warning">{{ p.name }}</div><div>{{ p.desc }}</div>
                        <button class="button is-small" style="margin-top:.2rem" :disabled="!p.can" @click="buy(p.key)">{{ p.label }}</button></div>
                </div>
            </div>
            ${drawnSeason === 'xmas' ? `<div class="has-text-advanced">${loc('ex_xmas_spirit_note')} ({{ fmt(s.spent) }}/1,000)</div>` : ''}
        </div>
        <div v-if="mode() !== 'event' && keeps()" class="has-text-success" style="margin-top:.5rem">{{ keeps() }}</div>
    </div>`);
    let tick = { n: 0 };
    vBind({
        el: '#exEvent',
        data: { s: state(), t: tick, send: 100, bury: 100 },
        methods: {
            fmt(v){ return Math.floor(v || 0).toLocaleString(); },
            mode(){
                this.t.n;
                if (net.offset === null){ return net.error ? 'offline' : 'checking'; }
                let ev = current();
                // the season changed (or the date check finished): draw the tab for it
                if ((ev ? ev.key : '') !== drawnSeason){ setTimeout(drawEventTab, 0); }
                return ev ? 'event' : 'none';
            },
            retry(){ eventSync(); },
            ornaments(){ let s = global.stats['ex_event']; return s && s.ornaments ? loc('ex_xmas_ornament_have',[s.ornaments]) : ''; },
            keeps(){
                let s = global.stats['ex_event'];
                if (!s || !s.keep){ return ''; }
                let list = Object.keys(s.keep).filter(k => s.keep[k] > 0 && xmasPrizes[k]).map(k => `${loc(`ex_xmas_${k}`)} x${s.keep[k]}`);
                return list.length ? loc('ex3_xmas_keeps',[list.join(', ')]) : '';
            },
            left(){
                this.t.n;
                let now = eventNow();
                if (!now){ return ''; }
                let ms = Math.max(0, this.s.end - now.getTime());
                let d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000);
                return loc('ex_xmas_left',[d, h]);
            },
            giftDone(){
                this.t.n;
                let now = eventNow();
                return !now || this.s.gift === now.toISOString().slice(0, 10);
            },
            giftLabel(){ return this.giftDone() ? sl('ex_xmas_gift_done') : sl('ex_xmas_gift'); },
            gift(){ openGift(); this.t.n++; },
            quests(){
                this.t.n;
                return (this.s.q && this.s.q.list ? this.s.q.list : []).map(function(q){
                    let have = q.done ? q.need : Math.min(q.need, q.have || 0);
                    return { type: q.type, done: q.done, reward: q.reward, name: sl(`ex3_quest_${q.type}`,[q.need.toLocaleString()]),
                        pct: Math.round(have / q.need * 100), prog: q.done ? loc('ex3_quest_complete') : `${Math.floor(have).toLocaleString()} / ${q.need.toLocaleString()}` };
                });
            },
            fighting(id){ this.t.n; return !!arenaGet(id); },
            boss(n){ if (!bossDeploy(n || 0)){ messageQueue(loc(world.err || world.total === null ? 'ex3_wboss_offline' : 'ex3_need_soldiers',[1]),'warning',false,['events']); } this.t.n++; },
            recall(){ bossRecall(); this.t.n++; },
            free(){ this.t.n; return exFreeSoldiers().toLocaleString(); },
            bossInfo(){ this.t.n; return bossInfoText(); },
            resos(){ this.t.n; return resoList(); },
            reso(k){ resoPick(k); this.t.n++; },
            windows(){
                this.t.n;
                let ev = current();
                if (!ev || ev.key !== 'newyear'){ return []; }
                let t = town(ev), out = [];
                for (let i = 0; i < 16; i++){ let lit = (t.lit >> i & 1) === 1; out.push({ i: i, lit: lit, done: !!t.done, name: loc(lit ? 'ex11_town_lit' : 'ex11_town_dark',[i + 1]) }); }
                return out;
            },
            townGo(i){ townPress(i); this.t.n++; },
            townAgain(){ townRestart(); this.t.n++; },
            townDone(){ this.t.n; return !!this.s.town.done; },
            townText(){ this.t.n; let ev = current(); return ev && ev.key === 'newyear' ? loc('ex11_town_desc',[townPay, townBonus, townMake(town(ev).day).par]) : ''; },
            townInfo(){ this.t.n; return loc(this.s.town.done ? 'ex11_town_done' : 'ex11_town_moves',[this.s.town.moves]); },
            capIn(){ capBury(this.bury); this.t.n++; },
            capOut(){ capOpen(); this.t.n++; },
            capInfo(){ this.t.n; let now = eventNow(), c = this.s.cap; return loc('ex11_cap_now',[c.n, capAge(c, now), capDays, capWorth(c, now)]); },
            snow(d){ if (!snowStart(d)){ messageQueue(loc('ex3_need_soldiers',[5]),'warning',false,['events']); } this.t.n++; },
            snowLabel(d){
                this.t.n;
                let won = this.s.snow && this.s.snow.won && this.s.snow.won[d] && eventNow() && this.s.snow.day === eventNow().toISOString().slice(0, 10);
                return sl('ex3_snow_btn',[loc(`ex3_snow_${d}`), snowDiff[d].reward]) + (won ? ' ✓' : '');
            },
            buy(k){ buy(k); this.t.n++; },
            prizes(limited){
                this.t.n; this.s.canes;
                let s = this.s;
                return seasonPrizes(seasonKey).filter(function(k){ return !!xmasPrizes[k].limited === limited; }).map(function(k){
                    let p = xmasPrizes[k];
                    let owned = p.limited ? (s.perks[k] ? 1 : 0) : (k === 'ornament' ? s.ornaments : (p.perm ? (s.keep[k] || 0) : (s.bought[k] || 0)));
                    let max = p.max || 1;
                    let desc = p.kind ? loc(`ex_bonus_${p.kind}`,[p.val]) + (p.perm ? ` ${loc('ex3_xmas_forever')}` : '') : (p.plasmid ? loc('ex_xmas_plasmid',[p.plasmid]) : loc('ex_xmas_phage',[p.phage]));
                    return {
                        key: k, name: sl(`ex_xmas_${k}`), desc: desc, icon: xmasIcon(k === 'stocking' && seasonKey !== 'xmas' ? exEvents[seasonKey].cur : p.icon, 40),
                        can: owned < max && s.canes >= p.cost, maxed: owned >= max,
                        label: owned >= max ? loc('ex_xmas_owned') : loc('ex_xmas_buy',[p.cost]) + (max > 1 ? ` (${owned}/${max})` : '')
                    };
                });
            }
        }
    });
    // refresh the clock-based parts every few seconds
    let timer = setInterval(function(){
        if (!document.getElementById('exEvent')){ clearInterval(timer); return; }
        if (document.getElementById('exEvent').offsetParent !== null){ tick.n++; }
    }, 2000);
    let mountArenas = function(){
        let b = $('#exEvent .ex-boss-arena')[0], sn = $('#exEvent .ex-snow-arena')[0];
        if (b && !b.dataset.bound){ b.dataset.bound = 1; arenaMount('xmasboss', b, { theme: evNow ? evNow.sea.theme : 'xmas', idle: sl('ex3_boss_idle'), maxHeight: '260px' }); }
        let be = $('#exEvent .ex-bell')[0];
        if (be && !be.dataset.bound){ be.dataset.bound = 1; bellMount(be); }
        let la = $('#exEvent .ex-lan')[0];
        if (la && !la.dataset.bound){ la.dataset.bound = 1; lanMount(la); }
        if (sn && !sn.dataset.bound){ sn.dataset.bound = 1; arenaMount('snowball', sn, { theme: evNow && evNow.key !== 'xmas' ? evNow.sea.theme : 'snow', idle: sl('ex3_snow_idle'), maxHeight: '260px' }); }
    };
    setTimeout(mountArenas, 50);
    let mt = setInterval(function(){ if (!document.getElementById('exEvent')){ clearInterval(mt); return; } mountArenas(); }, 3000);
    weeklyPanel(tab);
    exPetPanel(tab);
}
