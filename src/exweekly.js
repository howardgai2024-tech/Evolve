// Weekly Challenge: every Monday (by the server's date) a new species, planet and two rules, the same for every player.
// It is started from the last step of evolution and won with the week's goal or any later reset. The prize is only for show:
// a medal next to your planet's name.
import { global } from './vars.js';
import { loc } from './locale.js';
import { eventNow, eventSyncOld } from './exevent.js';
import { races, biomes, planetTraits } from './races.js';
import { ex3 } from './experm.js';
import { messageQueue, vBind } from './functions.js';

// [name of the rule, flag in global.race]
const rules = { trade: 'no_trade', craft: 'no_craft', slow_growth: 'slow_growth', weak_army: 'weak_army', poor_taxes: 'poor_taxes', dull_minds: 'dull_minds' };
const planets = ['grassland','oceanic','forest','desert','volcanic','tundra','savanna','swamp','taiga'];
const skies = ['none','toxic','mellow','rage','stormy','ozone','magnetic','trashed','dense','permafrost'];
const ores = ['Copper','Iron','Aluminium','Coal','Oil','Titanium','Uranium'];
const oddTypes = ['hybrid','demonic','angelic','eldritch','synthetic','organism'];
const oddRaces = ['protoplasm','junker','sludge','ultra_sludge','custom','leviathan'];
// scenarios change the whole game, so the weekly run can't be combined with them
const scenarios = ['junker','sludge','ultra_sludge','cataclysm','banana','truepath','lone_survivor','fasting','warlord','plague','endless_night','iron_rule','last_light','abyssal_path','pilgrim_path','rationed','one_gov','sk_storage','sk_architect','sk_campaign','simulation','orbit_decay'];
const week = 7 * 86400000;
export const medals = [[1,'#cd7f32'],[3,'#c0c0c0'],[6,'#ffd700'],[12,'#5fd0ff'],[25,'#c77dff'],[52,'#ff6b6b']];

// 1970-01-05 was a Monday
export function weeklyId(ms){ return Math.floor((ms - 4 * 86400000) / week); }
export function weeklyMake(id){
    let seed = (id * 7919 + 12345) % 233280;
    let roll = function(list){ seed = (seed * 9301 + 49297) % 233280; return list[Math.floor(seed / 233280 * list.length)]; };
    for (let i = 0; i < 5; i++){ roll(ores); }
    let pool = Object.keys(races).filter(r => !oddRaces.includes(r) && races[r].type && !oddTypes.includes(races[r].type));
    let w = { id: id, species: roll(pool), biome: roll(planets), sky: roll(skies), geology: {}, rules: [], goal: id % 2 ? 'bioseed' : 'mad' };
    let left = ores.slice();
    for (let i = 0; i < 3; i++){ let o = roll(left); left.splice(left.indexOf(o), 1); w.geology[o] = roll([-0.1,0.05,0.1,0.15,0.2]); }
    let r1 = roll(Object.keys(rules));
    w.rules = [r1, roll(Object.keys(rules).filter(r => r !== r1))];
    return w;
}
export function weeklyNow(){
    let now = eventNow();
    if (!now){ eventSyncOld(); return null; }
    return weeklyMake(weeklyId(now.getTime()));
}
export function weeklyState(){
    let s = ex3();
    if (!s.wk || typeof s.wk !== 'object'){ s.wk = { n: 0, last: -1, days: 0, show: 1 }; }
    return s.wk;
}

export function weeklyCan(){
    return global.evolution && global.evolution.final === 100 && !global.race['evoFinalMenu'] && !global['sim'] && !scenarios.some(k => global.race[k]) && weeklyNow() ? true : false;
}
// Sets up the week's planet and rules. The caller starts the civilization
export function weeklyBegin(){
    let w = weeklyNow();
    if (!w || !weeklyCan()){ return false; }
    weeklyState().old = { biome: global.city.biome, ptrait: global.city.ptrait, geology: global.city.geology || {} };
    global.city.biome = w.biome;
    global.city.ptrait = [w.sky];
    global.city.geology = Object.assign({}, w.geology);
    w.rules.forEach(r => global.race[rules[r]] = 1);
    weeklyState().at = w.id;
    global.race['ex_weekly'] = w.id;
    global.race.species = w.species;
    return true;
}
// Back in evolution after any reset: you get your own planet back (unless the reset found a new one)
export function weeklyPlanetBack(){
    let st = global.stats && global.stats.ex3 && global.stats.ex3.wk;
    if (!st || !st.old || global.race.species !== 'protoplasm'){ return; }
    let w = weeklyMake(st.at || 0);
    if (global.city.biome === w.biome && JSON.stringify(global.city.ptrait) === JSON.stringify([w.sky])){
        global.city.biome = st.old.biome; global.city.ptrait = st.old.ptrait; global.city.geology = st.old.geology;
    }
    delete st.old;
}
// Called by every reset, with how far that reset is (1 = MAD, 2 = Bioseed...)
export function weeklyFinish(tier){
    let id = global.race['ex_weekly'];
    if (typeof id !== 'number'){ return false; }
    let w = weeklyMake(id), st = weeklyState();
    if (tier < (w.goal === 'mad' ? 1 : 2) || global.race.species !== w.species || !w.rules.every(r => global.race[rules[r]])){ return false; }
    let days = global.stats.days || 0;
    if (id > st.last){
        st.last = id; st.n++; st.days = days;
        messageQueue(loc('ex13_wk_won',[st.n]),'special',false,['progress']);
    }
    else if (id === st.last && days < st.days){ st.days = days; }
    return true;
}

function medal(n){ return medals.filter(m => n >= m[0]).pop(); }
export function medalIcon(n, size){
    let m = medal(n);
    return m ? `<svg viewBox="0 0 32 32" width="${size}" height="${size}" style="vertical-align:middle" aria-hidden="true"><path d="M9 2h6l3 10h-5zM23 2h-6l-3 10h5z" fill="#4a7fd0"/><circle cx="16" cy="20" r="9" fill="${m[1]}" stroke="#222"/><path d="M16 14l1.8 3.8 4.2.5-3.1 2.8.8 4.1-3.7-2-3.7 2 .8-4.1-3.1-2.8 4.2-.5z" fill="#fff" opacity=".85"/></svg>` : '';
}
export function weeklyBadge(){
    let st = weeklyState(), el = document.getElementById('exMedal');
    if (!el){ return; }
    let key = st.show ? `${st.n}` : '';
    if (el.dataset.k === key){ return; }
    el.dataset.k = key;
    el.innerHTML = st.show ? medalIcon(st.n, 16) : '';
    el.title = st.show && st.n ? loc('ex13_wk_medal',[st.n]) : '';
}

export function weeklyText(w){
    let ore = Object.keys(w.geology).map(o => `${global.resource[o] && global.resource[o].name || o} ${w.geology[o] > 0 ? '+' : ''}${Math.round(w.geology[o] * 100)}%`).join(', ');
    return {
        species: typeof races[w.species].name === 'string' ? races[w.species].name : races[w.species].name(),
        planet: `${w.sky === 'none' ? '' : planetTraits[w.sky].label + ' '}${biomes[w.biome].label} (${ore})`,
        rules: w.rules.map(r => loc(`evo_challenge_${r}`)).join(', '),
        goal: loc(`ex13_wk_goal_${w.goal}`)
    };
}
export function weeklyDesc(w){
    let t = weeklyText(w);
    return ['species','planet','rules','goal'].map(k => `<div><span class="has-text-warning">${loc(`ex13_wk_${k}`)}</span> ${t[k]}</div>`).join('');
}
export function weeklyPanel(parent){
    parent.append(`<div id="exWeekly" style="margin-top:1rem;max-width:820px">
        <h3 class="has-text-warning">${loc('ex13_wk_title')}</h3>
        <div class="has-text-advanced">${loc('ex13_wk_info')}</div>
        <div v-html="week()" style="margin:.3rem 0"></div>
        <div :class="s.last === id() ? 'has-text-success' : 'has-text-caution'">{{ status() }}</div>
        <div v-if="s.n"><span v-html="icon()"></span> {{ count() }} <label class="checkbox" style="margin-left:.6rem"><input type="checkbox" v-model="s.show" @change="badge()"> ${loc('ex13_wk_show')}</label></div>
    </div>`);
    let tick = { n: 0 };
    vBind({
        el: '#exWeekly',
        data: { s: weeklyState(), t: tick },
        methods: {
            id(){ this.t.n; let w = weeklyNow(); return w ? w.id : -2; },
            week(){ this.t.n; let w = weeklyNow(); return w ? weeklyDesc(w) : loc('ex_event_offline'); },
            status(){
                this.t.n;
                let id = this.id(), run = global.race['ex_weekly'];
                if (id < 0){ return ''; }
                if (this.s.last === id){ return loc('ex13_wk_done',[this.s.days.toLocaleString()]); }
                if (typeof run === 'number'){ return loc(run === id ? 'ex13_wk_running' : 'ex13_wk_running_old',[loc(`ex13_wk_goal_${weeklyMake(run).goal}`)]); }
                return loc('ex13_wk_start');
            },
            icon(){ return medalIcon(this.s.n, 24); },
            count(){
                let next = medals.find(m => m[0] > this.s.n);
                return loc('ex13_wk_medal',[this.s.n]) + (next ? ' ' + loc('ex13_wk_next',[next[0]]) : '');
            },
            badge(){ weeklyBadge(); }
        }
    });
    let timer = setInterval(function(){
        if (!document.getElementById('exWeekly')){ clearInterval(timer); return; }
        tick.n++;
    }, 3000);
}
