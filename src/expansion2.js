// Expansion 2: harder scenarios, Milestones (permanent perks), new Hell / Eden / Oblivion buildings,
// star and Mastery based reward scaling, and the artwork used by all of it.
// Only imports vars.js and locale.js at load time (anything else would change module start-up order).
import { global } from './vars.js';
import { skActive, skStorageMult } from './exskilled.js';
import { loc } from './locale.js';

// Late-bound helpers (set by functions.js once it has loaded) so this file never imports it.
export const exHooks = {
    obMorale(){ return 0; }, mastery(){ return 0; }, modeBonus(){ return 0; }, eventBonus(){ return 0; }, permBonus(){ return 0; }, permKnowMult(){ return 1; }, favor(){ return 0; }, plasmids(){ return [0,0,0]; }, holdBonus(){ return 0; }, masteryRecalc(){}, govBonus(){ return 0; }, petBonus(){ return 0; }, arpaBonus(){ return 0; } };

// Expansion 3.0: hooks for extower.js (kept here because this file always loads first)
export const towerHooks = { alevel(){ return 1; }, unlockAchieve(){}, pharaohReset(){}, render(){}, renderSpace(){}, oceanGone(){} };

// ---------------------------------------------------------------- scenarios
// t: what unlocks it, done: the reset that completes it, req: prestige needed for the safety nets
export const exScenarios = {
    plague:        { unlock(a){ return a['blackhole']; },            done: 'blackhole', req: 5000 },
    endless_night: { unlock(a){ return a['ascended']; },             done: 'ascend',    req: 10000 },
    iron_rule:     { unlock(a){ return a['corrupted']; },            done: 'descension', req: 15000 },
    last_light:    { unlock(a){ return a['corrupted'] && (global.stats['apotheosis'] > 0 || global.stats['extinction'] > 0); }, done: 'extinction', req: 25000 },
    // Alternative paths (like True Path and Warlord): a different route through the game with its own ending
    abyssal_path:  { unlock(a){ return a['corrupted']; }, done: 'abyssal', req: 15000, path: true },
    pilgrim_path:  { unlock(a){ return global.stats['apotheosis'] > 0 || global.stats['extinction'] > 0; }, done: 'transcend', req: 20000, path: true },
    // Expansion 3.0 skill challenge: Land Limit rules with no demolition, half storage, and no prestige bonuses
    rationed:      { unlock(a){ return a['land_limit']; }, done: 'bioseed', req: 1000 },
    // One Government: the first government you pick is yours for the whole run (a reward for each government you finish it with)
    one_gov:       { unlock(a){ return (global.stats.reset || 0) >= 3; }, done: 'bioseed', req: 500 },
    // Skilled Runs (src/exskilled.js): Human only, no perks of any kind, one very precise way to win
    sk_storage:    { unlock(a){ return (global.stats.reset || 0) >= 2; }, done: 'bioseed', req: 0 },
    sk_architect:  { unlock(a){ return (global.stats.reset || 0) >= 2; }, done: 'mad', req: 0 },
    sk_campaign:   { unlock(a){ return (global.stats.reset || 0) >= 2; }, done: 'bioseed', req: 0 }
};
export const exScenarioList = Object.keys(exScenarios);

export function exScenarioUnlocked(s){
    return global['sim'] || exScenarios[s].unlock(global.stats.achieve || {}) ? true : false;
}

// Penalties from the new scenarios (multiplied into expMod's penalty)
export function exPenalty(kind){
    return exPenaltyList(kind).reduce((p, x) => p * x[1], 1);
}
// what each active scenario multiplies this kind by: [name, multiplier]
export function exPenaltyList(kind){
    let list = {
        food: { plague: 0.8, endless_night: 0.5 },
        know: { iron_rule: 1.5, last_light: 2 },
        storage: { rationed: 0.5, endless_night: 0.8, last_light: 0.6 },
        army: { iron_rule: 0.7 },
        tax: { iron_rule: 0.5 },
        growth: { plague: 0.4, last_light: 0.6 }
    }[kind] || {};
    let r = global.race || {};
    let out = Object.keys(list).filter(k => r[k]).map(k => [k, list[k]]);
    if (kind === 'storage' && skStorageMult() !== 1){ out.push(['sk_storage', skStorageMult()]); }
    return out;
}

export function exMoralePenalty(){
    return global.race && global.race['endless_night'] ? 15 : 0;
}

// Alternative paths: the route you turned away from costs double
export function exPathCostMult(c_action){
    let r = global.race || {};
    let id = c_action && typeof c_action.id === 'string' ? c_action.id : '';
    if (r['abyssal_path'] && (id.startsWith('interstellar-') || id.startsWith('galaxy-'))){ return 2; }
    if (r['pilgrim_path'] && id.startsWith('portal-') && !exBuildings[id.slice(7)]){ return 2; }
    return 1;
}
// Alternative paths: their own region's buildings are twice as strong
function pathBoost(key){
    let b = exBuildings[key];
    let r = global.race || {};
    let t = global.tech || {};
    let per = b.per;
    if ((r['abyssal_path'] && b.s === 'portal' && !b.zone) || (r['pilgrim_path'] && b.zone === 'gardens')){
        per *= 2;
    }
    // Upgrade research: Brimstone Alloys (Abyss), Seraphic Hymns (Gardens), Void Harmonics (Oblivion)
    if ((t['abyss_up'] && b.s === 'portal' && !b.zone) || (t['garden_up'] && b.zone === 'gardens') || (t['obl_up'] && b.zone === 'oblivion')){
        per *= 1.5;
    }
    return { per: per, mult: b.per ? per / b.per : 1 };
}

// Build costs (Last Light): +30% on everything but Knowledge and special costs
export function exBuildCostMult(){
    return global.race && global.race['last_light'] ? 1.3 : 1;
}

// Plague: citizens sometimes die (called once per long game loop)
let plagueTick = 0;
export function exDaily(messageQueue){
    if (!global.race || !global.race['plague'] || global.race.species === 'protoplasm' || !global.resource[global.race.species]){
        return;
    }
    plagueTick++;
    if (plagueTick % 3 !== 0){ return; }
    let pop = global.resource[global.race.species];
    if (pop.amount > 15 && Math.random() < 0.3){
        pop.amount--;
        if (global.civic && global.civic.d_job && global.civic[global.civic.d_job] && global.civic[global.civic.d_job].workers > 0){
            global.civic[global.civic.d_job].workers--;
        }
        global.stats['plague_dead'] = (global.stats['plague_dead'] || 0) + 1;
        if (messageQueue && Math.random() < 0.25){
            messageQueue(loc('ex_plague_death'),'danger',false,['events']);
        }
    }
}

// ---------------------------------------------------------------- achievement perks
function lvl(a){
    let l = global.stats.achieve && global.stats.achieve[a] && global.stats.achieve[a].l ? global.stats.achieve[a].l : 0;
    return Math.min(l, 5) + (l >= 10 ? 5 : 0);
}
export const exPerkData = {
    plague:           { v: 2, t: 'growth' },
    endless_night:    { v: 2, t: 'food' },
    iron_rule:        { v: 2, t: 'tax' },
    last_light:       { v: 3, t: 'storage' },
    extinction_event: { v: 2, t: 'reward' },
    abyssal_path:     { v: 3, t: 'army' },
    pilgrim_path:     { v: 3, t: 'growth' },
    tower_conqueror:  { v: 3, t: 'army' },
    rationed:         { v: 3, t: 'storage' },
    one_gov:          { v: 2, t: 'tax' },
    sk_storage:       { v: 3, t: 'storage' },
    sk_architect:     { v: 3, t: 'growth' },
    sk_campaign:      { v: 3, t: 'army' }
};

// ---------------------------------------------------------------- buildings (Hell Abyss, Celestial Gardens, Oblivion)
// kind: which bonus, per: bonus per building (every one counts)
export const exBuildings = {
    // Expansion 3.1: the other buildings give real things now, see exobuild.js
    radiant_hall:     { s: 'eden',   kind: 'house_champ', per: 20, zone: 'gardens' },
    // Tower of Hell summit: reward for beating the Tower Lord (floor bonuses come from exbattle.js)
    tower_summit:     { s: 'portal', kind: 'food',    per: 0, zone: 'tower' },
};
export function exCount(key){
    let b = exBuildings[key];
    let store = global[b.s];
    return store && store[key] && store[key].count ? store[key].count : 0;
}
function buildingBonus(kind){
    let total = 0;
    Object.keys(exBuildings).forEach(function(key){
        let b = exBuildings[key];
        let pb = pathBoost(key);
        if (b.kind === kind){ total += exCount(key) * pb.per; }
        if (b.also && b.also[kind]){ total += exCount(key) * b.also[kind] * pb.mult; }
    });
    if (kind === 'morale'){ total += exHooks.obMorale(); }
    return total;
}
export function exBuildingEffect(key, wiki){
    let b = exBuildings[key];
    let pb = wiki ? { per: b.per } : pathBoost(key);
    let text = loc(`ex_bonus_${b.kind}`,[+pb.per.toFixed(2)]);
    if (b.also){ Object.keys(b.also).forEach(function(k){ text += ` ${loc(`ex_bonus_${k}`,[+(b.also[k] * (pb.mult || 1)).toFixed(2)])}`; }); }
    if (b.morale){ text += ` ${loc('ex_bonus_morale',[b.morale])}`; }
    let have = wiki ? 0 : exCount(key);
    let now = have ? `<div class="has-text-advanced">${loc('ex_bonus_now',[+(have * pb.per).toFixed(1)])}</div>` : '';
    return `<div>${text}</div>${now}`;
}

// ---------------------------------------------------------------- milestones (permanent perks)
function aStats(){
    let stars = 0, divine = 0, exp = 0;
    let achieve = global.stats.achieve || {};
    Object.keys(achieve).forEach(function(a){
        let l = achieve[a] && achieve[a].l ? Math.min(achieve[a].l, 10) : 0;
        stars += l;
        if (l >= 10){ divine++; }
    });
    ['barren_soil','red_tape','gloom_age','cramped','gauntlet','land_limit','dark_ages','doomsday','total_collapse','hell_siege','eden_gate',
     'plague','endless_night','iron_rule','last_light','abyssal_path','pilgrim_path','rationed','one_gov','sk_storage','sk_architect','sk_campaign'].forEach(function(a){
        if (achieve[a] && achieve[a].l > 0){ exp++; }
    });
    return { stars, divine, exp };
}
// get(): current value, need: goal, b: { kind: % } bonuses
export const exMilestones = [
    { key: 'survivor',    icon: 'hourglass', get(){ return global.stats.reset || 0; }, need: 10,  b: { food: 2 } },
    { key: 'veteran',     icon: 'hourglass', get(){ return global.stats.reset || 0; }, need: 50,  b: { storage: 3 } },
    { key: 'eternal',     icon: 'hourglass', get(){ return global.stats.reset || 0; }, need: 200, b: { tax: 5, food: 3 } },
    { key: 'stargazer',   icon: 'star',  get(){ return aStats().stars; }, need: 100,  b: { know: 3 } },
    { key: 'constellation', icon: 'star', get(){ return aStats().stars; }, need: 500,  b: { storage: 5 } },
    { key: 'galaxy_brain', icon: 'star', get(){ return aStats().stars; }, need: 1500, b: { know: 5, reward: 5 } },
    { key: 'challenger',  icon: 'sword', get(){ return aStats().exp; }, need: 5,  b: { army: 3 } },
    { key: 'conqueror',   icon: 'sword', get(){ return aStats().exp; }, need: 15, b: { army: 5, tax: 3, food: 3, storage: 3 } },
    { key: 'wanderer',    icon: 'sword', get(){ return ['abyssal_path','pilgrim_path','pathfinder','what_is_best'].filter(function(a){ return global.stats.achieve && global.stats.achieve[a] && global.stats.achieve[a].l > 0; }).length; }, need: 2, b: { tax: 4, growth: 4 } },
    { key: 'divine_touch', icon: 'crown', get(){ return aStats().divine; }, need: 1,  b: { morale: 2 } },
    { key: 'pantheon',    icon: 'crown', get(){ return aStats().divine; }, need: 10, b: { growth: 5, reward: 5 } },
    { key: 'adept',       icon: 'book',  get(){ return Math.floor(exHooks.mastery()); }, need: 25,  b: { reward: 5 } },
    { key: 'master',      icon: 'book',  get(){ return Math.floor(exHooks.mastery()); }, need: 100, b: { reward: 10 } },
    { key: 'grand_master', icon: 'book', get(){ return Math.floor(exHooks.mastery()); }, need: 250, b: { reward: 15, know: 3 } },
    { key: 'tower_climber', icon: 'sword', get(){ return global.stats.ex_tower || 0; }, need: 1, b: { army: 5, storage: 5 } },
    { key: 'tower_master', icon: 'sword', get(){ return global.stats.ex_tower || 0; }, need: 5, b: { reward: 10, army: 5 } },
    { key: 'eden_warlord', icon: 'crown', get(){ return global.stats.ex_best_conquest || 0; }, need: 50,  b: { tax: 5, army: 5 } },
    { key: 'eden_emperor', icon: 'crown', get(){ return global.stats.ex_best_conquest || 0; }, need: 150, b: { tax: 10, reward: 5 } },
    { key: 'ascendant',   icon: 'star', get(){ return global.stats.ex_best_ascent || 0; }, need: 50,  b: { food: 5, growth: 5 } },
    { key: 'seraph',      icon: 'star', get(){ return global.stats.ex_best_ascent || 0; }, need: 150, b: { food: 10, reward: 5 } },
    { key: 'void_diver',  icon: 'skull', get(){ return global.stats.ex_best_void || 0; }, need: 50,  b: { storage: 5, tax: 5 } },
    { key: 'abyss_gazer', icon: 'skull', get(){ return global.stats.ex_best_void || 0; }, need: 150, b: { tax: 10, reward: 5 } },
    { key: 'last_of_kind', icon: 'skull', get(){ return global.stats.extinction || 0; }, need: 1, b: { growth: 5, morale: 2 } },
    { key: 'oblivion_walker', icon: 'skull', get(){ return global.stats.extinction || 0; }, need: 5, b: { reward: 10, storage: 5 } }
];
export function exMilestoneDone(m){
    return m.get() >= m.need;
}
// Milestone perks are permanent, but like every other perk they are switched off during Trial of the Gods (except for the
// share bought with Divine Favor)
function milestoneBonus(kind){
    let share = global.race && global.race['divine_trial'] ? exHooks.favor('gods_perm') / 100 : 1;
    if (share <= 0){ return 0; }
    let total = 0;
    exMilestones.forEach(function(m){
        if (m.b[kind] && exMilestoneDone(m)){ total += m.b[kind]; }
    });
    return total * share;
}

// ---------------------------------------------------------------- Trial of the Gods resources
// What each reset gives when it ends a Trial. Every God Stone earned in the run adds 5% to all of it.
export const trialResets = {
    'mad':           { favor: 1 },
    'bioseed':       { favor: 3 },
    'cataclysm':     { favor: 4 },
    'blackhole':     { favor: 6 },
    'vacuum':        { favor: 7 },
    'terraform':     { favor: 8 },
    'ai apocalypse': { favor: 9, spark: 2 },
    'matrix':        { favor: 10, spark: 2 },
    'retired':       { favor: 10, spark: 3 },
    'ascend':        { favor: 10, spark: 8, ichor: 2 },
    'descension':    { favor: 12, curse: 8 },
    'eden':          { favor: 14, ichor: 3 },
    'abyssal':       { favor: 16, curse: 4 },
    'pharaoh':       { favor: 16, curse: 3, spark: 2 },
    'apotheosis':    { favor: 20, ichor: 8, spark: 3 },
    'transcend':     { favor: 20, ichor: 4, spark: 4 },
    'leviathan':     { favor: 20, spark: 3, ichor: 3, curse: 3 },
    'extinction':    { favor: 40, spark: 14, ichor: 14, curse: 14, echo: 5 }
};
// A relic only that reset gives, raised by ending Trials with it. They are kept, never spent, and work during a Trial too.
// There is no highest level, but every level adds less than the one before and needs more Trials. Level 10 gives val x 10
export function relicWorth(type, lvl){ return lvl > 0 ? +(trialRelics[type].val * 10 * Math.log(1 + lvl / 5) / Math.log(3)).toFixed(2) : 0; }
// Trials needed to go from this level to the next: 1, 1, 2, 2, 3, 3...
export function relicNeed(lvl){ return 1 + Math.floor(lvl / 2); }
// Trials already done toward the next level
export function relicDone(type){
    let d = global.stats && global.stats['ex3'] && global.stats.ex3['relic_p'];
    return d && d[type] > 0 ? Math.floor(d[type]) : 0;
}
// one more Trial ended with this reset; true if the relic went up a level
export function relicGain(type){
    let s = global.stats.ex3, lvl = relicLevel(type);
    if (!s['relic_p'] || typeof s.relic_p !== 'object'){ s['relic_p'] = {}; }
    s.relic_p[type] = relicDone(type) + 1;
    if (s.relic_p[type] < relicNeed(lvl)){ return false; }
    s.relic_p[type] = 0;
    s.relic[type] = lvl + 1;
    return true;
}
export const trialRelics = {
    'mad':           { kind: 'army',         val: 1 },
    'bioseed':       { kind: 'growth',       val: 2 },
    'cataclysm':     { kind: 'minmorale',    val: 0.5 },
    'blackhole':     { kind: 'know',         val: 1 },
    'vacuum':        { kind: 'storage',      val: 2 },
    'terraform':     { kind: 'food',         val: 2 },
    'ai apocalypse': { kind: 'gods_quest',   val: 1 },
    'matrix':        { kind: 'gods_mastery', val: 1 },
    'retired':       { kind: 'morale',       val: 1 },
    'ascend':        { kind: 'gods_perk',    val: 1 },
    'descension':    { kind: 'tower_dmg',    val: 3 },
    'eden':          { kind: 'gods_plasmid', val: 1 },
    'abyssal':       { kind: 'abyss_dmg',    val: 3 },
    'pharaoh':       { kind: 'tax',          val: 2 },
    'apotheosis':    { kind: 'gods_mercy',   val: 1 },
    'transcend':     { kind: 'gods_verse',   val: 1 },
    'leviathan':     { kind: 'ocean',        val: 3 },
    'extinction':    { kind: 'gods_every',   val: 1 }
};
export function relicKey(type){ return type.replace(' ', '_'); }
export function relicLevel(type){
    let r = global.stats && global.stats['ex3'] && global.stats.ex3['relic'];
    return r && r[type] > 0 ? Math.floor(r[type]) : 0;
}
// {resource: amount} for ending the current run with this reset; empty outside a Trial and for saves changed outside the game
export function trialGains(type){
    let out = {};
    if (!global.race['divine_trial'] || global.race['ex_tainted']){ return out; }
    let base = trialResets[type] || { favor: 1 };
    let stones = global.race['godstones'] && typeof global.race.godstones === 'object' ? global.race.godstones.earned || 0 : 0;
    Object.keys(base).forEach(function(c){
        out[c] = Math.max(1, Math.round(base[c] * (1 + stones * 0.05) * (global.race.universe === 'micro' ? 0.25 : 1)));
    });
    return out;
}

// ---------------------------------------------------------------- totals used by the game
// perks from scenario achievements: off in Rationed Stars, Skilled Runs and the Trial (except for the share from Ascendant Sparks)
function achievePerk(kind){
    if (global.race && (global.race['rationed'] || skActive())){ return 0; }
    let share = global.race && global.race['divine_trial'] ? exHooks.favor('gods_perk') / 100 : 1;
    let total = 0;
    if (share > 0){ Object.keys(exPerkData).forEach(function(a){ if (exPerkData[a].t === kind){ total += perkStars(a) * exPerkData[a].v; } }); }
    return total * share;
}
// the Trial puts achievements away (stats.achieve_sealed), so look there too
function perkStars(a){
    let away = global.stats['achieve_sealed'] && global.stats.achieve_sealed[a] ? global.stats.achieve_sealed[a].l || 0 : 0;
    return Math.max(lvl(a), Math.min(away, 5) + (away >= 10 ? 5 : 0));
}
// Bonus multiplier for food / storage / army / tax / growth, and Knowledge cost multiplier for 'know'
export function exBonus(kind){
    // Trial of the Gods and Rationed Stars turn prestige bonuses off
    let trial = global.race && (global.race['divine_trial'] || global.race['rationed'] || skActive());
    let perk = achievePerk(kind);
    let arpa = exHooks.arpaBonus(kind);
    let pct = perk + (trial && !global.race['divine_trial'] ? 0 : milestoneBonus(kind)) + buildingBonus(kind) + exHooks.modeBonus(kind) + exHooks.eventBonus(kind) + exHooks.permBonus(kind) + exHooks.holdBonus(kind) + exHooks.petBonus(kind) + exHooks.govBonus(kind);
    if (kind === 'know'){
        // the -1% Permanent Upgrades compound on top, past the usual 50% floor, and so does the Grand Observatory once
        // the floor is reached (it used to do nothing for anyone already at 50%)
        return Math.min(Math.max(0.5, 1 - (pct + arpa) / 100), Math.max(0.5, 1 - pct / 100) * (1 - arpa / 100)) * exHooks.permKnowMult();
    }
    return 1 + (pct + arpa) / 100;
}
// the same bonuses one by one, for the tooltips: [[name, percent]]
export function exBonusParts(kind){
    let trial = global.race && (global.race['divine_trial'] || global.race['rationed'] || skActive());
    let perk = achievePerk(kind), project = { army: 'ex_colosseum', tax: 'ex_skyscraper', storage: 'ex_skyscraper', know: 'ex_observatory' }[kind];
    return [
        [loc('tab_perks'), perk],
        [loc('ex_milestones_title'), trial && !global.race['divine_trial'] ? 0 : milestoneBonus(kind)],
        [loc('ex6_mod_buildings'), buildingBonus(kind)],
        [loc('ex6_mod_modes'), exHooks.modeBonus(kind)],
        [loc('ex6_mod_event'), exHooks.eventBonus(kind)],
        [loc('ex6_mod_perm'), exHooks.permBonus(kind) + (kind === 'know' ? (1 - exHooks.permKnowMult()) * 100 : 0)],
        [loc('ex9_hold_head'), exHooks.holdBonus(kind)],
        [loc('ex6_mod_pets'), exHooks.petBonus(kind)],
        [global.civic && global.civic.govern ? loc(`govern_${global.civic.govern.type}`) : '', exHooks.govBonus(kind)],
        [project ? loc(`arpa_projects_${project}_title`) : '', exHooks.arpaBonus(kind)]
    ].filter(x => x[1]);
}
// Perks tab: every modifier of this run with the name of what causes it
function exModifierHTML(){
    if (!exHooks.modParts || !global.race || global.race.species === 'protoplasm'){ return ''; }
    let pc = v => `<span class="has-text-${v > 0 ? 'success' : 'danger'}">${v > 0 ? '+' : ''}${+(v * 100).toFixed(1)}%</span>`;
    let rows = ['food','tax','storage','army','growth','know'].map(function(kind){
        let m = exHooks.modParts(kind);
        if (!m.parts.length){ return ''; }
        // lower Knowledge costs are good, so the colors are the other way round
        let show = kind === 'know' ? v => pc(-v).replace(/>.*%/, `>${v > 0 ? '+' : ''}${+(v * 100).toFixed(1)}%`) : pc;
        return `<div><span class="has-text-warning">${loc(`ex6_mod_${kind}`)}</span> ${show(m.total)}: ${m.parts.map(p => `${p.n} ${show(p.v)}`).join(', ')}</div>`;
    }).join('');
    return rows ? `<div class="ex-modifiers"><h3 class="has-text-warning" style="margin-top:1rem">${loc('ex6_mod_title')}</h3><div class="has-text-advanced">${loc('ex6_mod_desc')}</div>${rows}</div>` : '';
}
export function exMoraleBonus(){
    return milestoneBonus('morale') + buildingBonus('morale') + exHooks.eventBonus('morale') + exHooks.permBonus('morale') + exHooks.petBonus('morale') + exHooks.arpaBonus('morale');
}
// Expansion 3.0: perks that raise the lowest your morale can fall
export function exMinMorale(){
    return exHooks.permBonus('minmorale') + exHooks.eventBonus('minmorale') + exHooks.petBonus('minmorale') + exHooks.arpaBonus('minmorale');
}
// Reset rewards (Plasmids, Phage, Dark Energy...): milestones and the Extinction perk
export function exRewardMult(){
    let pct = milestoneBonus('reward') + buildingBonus('reward') + exHooks.modeBonus('reward') + exHooks.eventBonus('reward') + exHooks.permBonus('reward');
    if (!(global.race && global.race['divine_trial'])){
        pct += lvl('extinction_event') * exPerkData.extinction_event.v;
    }
    return 1 + pct / 100;
}

// Stars above 5 keep raising Harmony, Artifact and Supercoiled rewards (each extra star counts 0.4)
export function exStarGain(level){
    return Math.min(level, 5) + Math.max(0, level - 5) * 0.4;
}
// Reset Plasmid cap keeps growing a little past 5 stars
export function exCapStars(level){
    return Math.min(level, 5) + Math.max(0, level - 5) * 0.5;
}

// ---------------------------------------------------------------- artwork
const iconPaths = {
    hourglass: '<path d="M20 12h24M20 52h24M23 12c0 12 18 14 18 20s-18 8-18 20M41 12c0 12-18 14-18 20s18 8 18 20" stroke="#ffd66b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M27 46c2-4 8-4 10 0z" fill="#ffd66b"/>',
    star: '<path d="M32 10l6.5 14 15 1.6-11.2 10 3.2 14.9L32 43l-13.5 7.5 3.2-14.9-11.2-10 15-1.6z" fill="#ffd66b" stroke="#fff3c4" stroke-width="1.5"/>',
    sword: '<path d="M44 12l8 0 0 8-22 22-6-6zM18 40l6 6M14 44l6 6M20 50l-6-6" stroke="#ffd66b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 12l8 0 0 8-22 22-6-6z" fill="#c9a43b"/>',
    crown: '<path d="M12 46l4-24 10 12 6-16 6 16 10-12 4 24z" fill="#ffd66b" stroke="#fff3c4" stroke-width="1.5"/><rect x="12" y="46" width="40" height="6" rx="2" fill="#c9a43b"/>',
    book: '<path d="M14 16c8-2 14 0 18 4 4-4 10-6 18-4v32c-8-2-14 0-18 4-4-4-10-6-18-4z" fill="#3e5a8a" stroke="#ffd66b" stroke-width="2"/><path d="M32 20v32" stroke="#ffd66b" stroke-width="2"/>',
    skull: '<path d="M32 12c-11 0-18 8-18 18 0 6 3 10 6 12v8h24v-8c3-2 6-6 6-12 0-10-7-18-18-18z" fill="#e8e2d0"/><circle cx="25" cy="31" r="5" fill="#222"/><circle cx="39" cy="31" r="5" fill="#222"/><path d="M28 44v6M32 44v6M36 44v6" stroke="#222" stroke-width="2"/>'
};
export function exIcon(icon, done, size){
    size = size || 40;
    let bg = done ? '#5b4413' : '#2b2b2b';
    let ring = done ? '#ffd66b' : '#555';
    return `<svg class="ex-icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="vertical-align:middle;${done ? '' : 'filter:grayscale(1);opacity:.55;'}"><circle cx="32" cy="32" r="30" fill="${bg}" stroke="${ring}" stroke-width="3"/>${iconPaths[icon] || iconPaths.star}</svg>`;
}

const scenarioArt = {
    plague: '<rect width="64" height="64" rx="10" fill="#1c2b1a"/><circle cx="32" cy="32" r="11" fill="#7cc06a"/><g stroke="#7cc06a" stroke-width="3" stroke-linecap="round"><path d="M32 21v-9M32 43v9M21 32h-9M43 32h9M24 24l-6-6M40 40l6 6M40 24l6-6M24 40l-6 6"/></g><circle cx="32" cy="32" r="4" fill="#1c2b1a"/>',
    endless_night: '<rect width="64" height="64" rx="10" fill="#0b1030"/><circle cx="12" cy="14" r="1.5" fill="#fff"/><circle cx="50" cy="10" r="1.2" fill="#fff"/><circle cx="54" cy="40" r="1.5" fill="#fff"/><circle cx="20" cy="50" r="1" fill="#fff"/><path d="M40 16a18 18 0 1 0 8 30 14 14 0 1 1-8-30z" fill="#dfe6ff"/>',
    iron_rule: '<rect width="64" height="64" rx="10" fill="#2a2a2e"/><path d="M14 40l4-20 8 10 6-14 6 14 8-10 4 20z" fill="#9aa3ad" stroke="#d9dee3" stroke-width="1.5"/><rect x="14" y="40" width="36" height="6" fill="#6c757d"/><g fill="none" stroke="#c0c6cc" stroke-width="2.5"><ellipse cx="20" cy="53" rx="4" ry="3"/><ellipse cx="28" cy="53" rx="4" ry="3"/><ellipse cx="36" cy="53" rx="4" ry="3"/><ellipse cx="44" cy="53" rx="4" ry="3"/></g>',
    abyssal_path: '<rect width="64" height="64" rx="10" fill="#2a0505"/><path d="M8 58 L22 30 L30 44 L40 22 L56 58z" fill="#140202"/><path d="M26 58 Q32 40 38 58z" fill="#ff6a2b"/><path d="M20 14 l6 6 6-8 6 8 6-6 -2 12 h-20z" fill="#ffb347" stroke="#ffdf9a" stroke-width="1"/>',
    pilgrim_path: '<rect width="64" height="64" rx="10" fill="#e9f3ff"/><g fill="#fff"><ellipse cx="18" cy="48" rx="14" ry="5"/><ellipse cx="46" cy="52" rx="16" ry="5"/></g><path d="M20 50 L28 42 L34 36 L40 28 L46 20" stroke="#c9a43b" stroke-width="3" fill="none" stroke-dasharray="3 2"/><circle cx="48" cy="14" r="7" fill="#ffd66b"/><ellipse cx="48" cy="14" rx="11" ry="3" fill="none" stroke="#ffd66b" stroke-width="1.5"/>',
    rationed: '<rect width="64" height="64" rx="10" fill="#0d1526"/><circle cx="12" cy="12" r="1.3" fill="#fff"/><circle cx="52" cy="18" r="1" fill="#fff"/><circle cx="44" cy="8" r="1.2" fill="#fff"/><path d="M32 8 l7 16 -7 -4 -7 4z" fill="#d9dee3"/><rect x="29" y="20" width="6" height="14" fill="#b0bec5"/><path d="M32 34 l-4 8 h8z" fill="#ff7043"/><rect x="12" y="44" width="40" height="12" rx="2" fill="#5d4037"/><path d="M12 50 H52 M24 44 V56 M40 44 V56" stroke="#3e2723" stroke-width="1.5"/><text x="32" y="53" fill="#ffd54f" font-size="7" text-anchor="middle" font-family="sans-serif">1/2</text>',
    last_light: '<rect width="64" height="64" rx="10" fill="#120d08"/><circle cx="32" cy="22" r="14" fill="#ffb347" opacity=".18"/><path d="M32 8c5 7 7 11 7 15a7 7 0 0 1-14 0c0-4 2-8 7-15z" fill="#ffcf5c"/><path d="M32 15c2 4 3 6 3 8a3 3 0 0 1-6 0c0-2 1-4 3-8z" fill="#fff4c2"/><rect x="26" y="30" width="12" height="24" rx="2" fill="#efe6d2"/><path d="M20 56h24" stroke="#8a7a5c" stroke-width="3" stroke-linecap="round"/>'
};
scenarioArt.sk_storage = '<rect width="64" height="64" rx="10" fill="#1d2a2f"/><rect x="18" y="26" width="28" height="22" fill="#8a6d3b"/><path d="M18 26 L32 14 L46 26z" fill="#c9a43b"/>';
scenarioArt.sk_architect = '<rect width="64" height="64" rx="10" fill="#1d2230"/><path d="M14 50 V28 L32 14 L50 28 V50z" fill="none" stroke="#9ec1ff" stroke-width="3"/><path d="M24 50 V36 h16 v14" fill="#9ec1ff"/>';
scenarioArt.sk_campaign = '<rect width="64" height="64" rx="10" fill="#301d1d"/><path d="M18 46 L40 18 l5 4 -22 28z" fill="#cfd8dc"/><path d="M44 46 L22 18 l-5 4 22 28z" fill="#e57373"/>';
scenarioArt.one_gov = '<rect width="64" height="64" rx="10" fill="#3a1f0f"/><path d="M32 8 L52 20 H12z" fill="#d4af37"/><rect x="14" y="22" width="36" height="4" fill="#d4af37"/><g fill="#e8e2d0"><rect x="16" y="28" width="5" height="18"/><rect x="26" y="28" width="5" height="18"/><rect x="35" y="28" width="5" height="18"/><rect x="44" y="28" width="5" height="18"/></g><rect x="12" y="46" width="40" height="5" fill="#d4af37"/><circle cx="32" cy="57" r="4" fill="#c0392b"/><path d="M30 57h4M32 55v4" stroke="#fff" stroke-width="1"/>';
export function exScenarioArt(s, size){
    size = size || 56;
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="vertical-align:middle;border-radius:10px">${scenarioArt[s] || ''}</svg>`;
}

const banners = {
    ocean: `<defs><linearGradient id="exOc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa4c7"/><stop offset=".5" stop-color="#0b4a73"/><stop offset="1" stop-color="#03101f"/></linearGradient></defs>
        <rect width="600" height="90" fill="url(#exOc)"/>
        <path d="M60 0 L20 90 L70 90 L90 0z M240 0 L215 90 L255 90 L262 0z M430 0 L440 90 L490 90 L455 0z" fill="#fff" opacity=".08"/>
        <path d="M0 90 L0 74 Q60 62 120 76 T260 74 T420 78 T600 68 V90z" fill="#020a14"/>
        <g fill="#0a2233"><rect x="330" y="46" width="12" height="34"/><rect x="348" y="36" width="16" height="44"/><path d="M344 36 l12 -12 12 12z"/><rect x="370" y="52" width="12" height="28"/></g>
        <g fill="#7ff0e0"><rect x="353" y="44" width="3" height="5"/><rect x="334" y="54" width="3" height="4"/><rect x="374" y="60" width="3" height="4"/></g>
        <path d="M470 42 q28 -20 62 -4 l18 -10 -5 14 7 12 -20 -8 q-34 14 -62 -4z" fill="#06182a"/><circle cx="484" cy="40" r="1.8" fill="#ffe27a"/>
        <g fill="none" stroke="#e77a8d" stroke-width="3" stroke-linecap="round"><path d="M110 78 v-18 M110 68 l-9 -9 M110 64 l9 -8"/><path d="M150 78 v-12 M150 72 l7 -7"/></g>
        <g fill="#fff" opacity=".5"><circle cx="200" cy="50" r="2"/><circle cx="206" cy="36" r="1.5"/><circle cx="198" cy="22" r="2.5"/></g>`,
    abyss: `<defs><linearGradient id="exAb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0505"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient></defs>
        <rect width="600" height="90" fill="url(#exAb)"/>
        <path d="M0 90 L60 40 L110 70 L170 25 L230 65 L300 30 L360 70 L420 20 L480 60 L540 35 L600 70 L600 90z" fill="#140202"/>
        <path d="M250 90 Q300 50 350 90z" fill="#ffb347" opacity=".75"/>
        <g fill="#ffcf5c"><circle cx="120" cy="20" r="2"/><circle cx="330" cy="15" r="1.6"/><circle cx="470" cy="25" r="2.2"/><circle cx="560" cy="12" r="1.4"/></g>`,
    gardens: `<defs><linearGradient id="exGd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d5"/><stop offset="1" stop-color="#9fd8a0"/></linearGradient></defs>
        <rect width="600" height="90" fill="url(#exGd)"/>
        <circle cx="300" cy="18" r="40" fill="#fff" opacity=".55"/>
        <g fill="#fff"><ellipse cx="80" cy="30" rx="50" ry="12"/><ellipse cx="500" cy="24" rx="60" ry="13"/><ellipse cx="300" cy="48" rx="70" ry="10" opacity=".7"/></g>
        <g fill="#3f8f4a"><circle cx="60" cy="74" r="18"/><circle cx="160" cy="70" r="22"/><circle cx="440" cy="72" r="20"/><circle cx="540" cy="76" r="16"/></g>
        <rect x="0" y="80" width="600" height="10" fill="#5aa760"/>
        <path d="M292 80 v-28 a8 8 0 0 1 16 0 v28z" fill="#f3e7b5" stroke="#c9a43b"/>`,
    oblivion: `<defs><radialGradient id="exOb" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#3b0a52"/><stop offset=".55" stop-color="#0d0216"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
        <rect width="600" height="90" fill="url(#exOb)"/>
        <g fill="#fff" opacity=".7"><circle cx="40" cy="15" r="1"/><circle cx="130" cy="60" r="1.2"/><circle cx="210" cy="20" r=".8"/><circle cx="420" cy="70" r="1"/><circle cx="520" cy="18" r="1.3"/><circle cx="575" cy="55" r=".9"/></g>
        <circle cx="300" cy="45" r="26" fill="#000" stroke="#a24bd6" stroke-width="2"/>
        <ellipse cx="300" cy="45" rx="60" ry="9" fill="none" stroke="#e07bff" stroke-width="1.5" opacity=".7"/>
        <path d="M290 30 l8 10 -6 8 10 10" stroke="#e07bff" stroke-width="1.5" fill="none"/>
        <circle cx="160" cy="45" r="10" fill="#4a3b55"/><path d="M152 40 l6 4 -3 6 8 3" stroke="#000" stroke-width="1.5" fill="none"/>`,
    tower: `<defs><linearGradient id="exTw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0000"/><stop offset="1" stop-color="#7a1a00"/></linearGradient></defs>
        <rect width="600" height="90" fill="url(#exTw)"/>
        <path d="M0 90 Q150 70 300 84 T600 80 V90z" fill="#2a0303"/>
        <path d="M270 90 L278 22 L290 22 L292 8 L308 8 L310 22 L322 22 L330 90z" fill="#120202" stroke="#ff6a2b" stroke-width="1.5"/>
        <g fill="#ffb347"><rect x="294" y="30" width="4" height="6"/><rect x="302" y="44" width="4" height="6"/><rect x="292" y="58" width="4" height="6"/><rect x="304" y="70" width="4" height="6"/></g>
        <path d="M292 8 l4 -6 4 6 4 -6 4 6" stroke="#ffcf5c" stroke-width="1.5" fill="none"/>
        <g fill="#ff6a2b" opacity=".7"><circle cx="120" cy="40" r="2"/><circle cx="470" cy="30" r="2.5"/><circle cx="520" cy="60" r="1.5"/></g>`,
    extinction: `<rect width="600" height="90" fill="#0a0000"/>
        <circle cx="300" cy="120" r="90" fill="#3a0d0d"/><circle cx="300" cy="120" r="90" fill="none" stroke="#ff5a1f" stroke-width="2" opacity=".6"/>
        <path d="M240 50 l20 -12 M330 40 l25 8 M290 34 l4 -20" stroke="#ff8a50" stroke-width="2"/>
        <g fill="#ffcf5c"><circle cx="220" cy="30" r="3"/><circle cx="380" cy="24" r="2.5"/></g>`
};
export function exBanner(key){
    return `<div class="ex-banner" style="margin:0.4rem 0;max-width:600px"><svg viewBox="0 0 600 90" width="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${loc(`ex_banner_${key}`)}" style="display:block;border-radius:6px;max-height:90px">${banners[key] || ''}</svg></div>`;
}

// Progress bar used by perk and milestone cards (same look as the locked achievements)
export function exProgressBar(cur, need, unit){
    cur = Math.max(0, Math.min(Number(cur) || 0, need));
    let pct = need > 0 ? Math.floor(cur / need * 100) : 0;
    return `<span class="ex-ach-bar"><span style="width:${pct}%"></span></span><span class="ex-ach-pct">${cur.toLocaleString()} / ${need.toLocaleString()}${unit ? ` ${unit}` : ''} - ${pct}%</span>`;
}

// ---------------------------------------------------------------- Auto Research (perk from an Ascension, src/exautores.js)
export function autoResUnlocked(){
    return !!global.stats && (global.stats.ascend > 0 || !!(global.stats.achieve && global.stats.achieve['ascended']));
}
export function autoResOn(){
    return !!global.settings['autoRes'] && autoResUnlocked();
}

// ---------------------------------------------------------------- Milestones panel (Perks tab and wiki)
export function exMilestoneHTML(wiki){
    let html = (wiki ? '' : exModifierHTML()) + `<div class="ex-milestones"><h3 class="has-text-warning" style="margin-top:1rem">${loc('ex_milestones_title')}</h3><div class="has-text-advanced" style="margin-bottom:.5rem">${loc('ex_milestones_desc')}</div>`;
    if (!wiki && global.race && global.race['divine_trial']){
        html += `<div class="has-text-danger">${loc('ex_milestones_trial')}</div>`;
    }
    let pending = '';
    exMilestones.forEach(function(m){
        let done = !wiki && exMilestoneDone(m);
        let bonus = Object.keys(m.b).map(function(k){ return loc(`ex_bonus_${k}`,[m.b[k]]); }).join(' ');
        if (wiki){
            html += `<div class="ex-ms" style="display:flex;align-items:center;gap:.7rem;margin:.35rem 0;padding:.35rem .6rem;text-align:left;border:.0625rem solid rgba(128,128,128,.5)">${exIcon(m.icon, true, 36)}<div><span class="has-text-warning">${loc(`ex_ms_${m.key}`)}</span> <span class="has-text-advanced">${loc(`ex_ms_${m.key}_goal`,[m.need.toLocaleString()])}</span><div>${bonus}</div></div></div>`;
        }
        else if (done){
            // same layout as the original perk cards
            html += `<div class="achievement"><span class="has-text-warning">${loc(`ex_ms_${m.key}`)}</span><span>${bonus}</span></div>`;
        }
        else {
            pending += `<div class="achievement"><span class="has-text-warning">${loc(`ex_ms_${m.key}`)}</span><span>${bonus}</span><div class="perk has-text-advanced">${loc(`ex_ms_${m.key}_goal`,[m.need.toLocaleString()])}</div>${exProgressBar(m.get(), m.need)}</div>`;
        }
    });
    if (pending){
        html += `<h3 class="has-text-warning" style="margin-top:1rem">${loc('ex4_ms_pending')}</h3>${pending}`;
    }
    html += `</div>`;
    return html;
}
