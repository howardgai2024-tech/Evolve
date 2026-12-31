// Expansion: Oblivion's own mechanic. Buildings in Oblivion slowly collect Void Essence. Essence is spent on Rites:
// ten-level boons that only exist inside this run (they reset with everything else). Each rite costs more per level.
import { global } from './vars.js';
import { loc } from './locale.js';
import { vBind, messageQueue } from './functions.js';
import { exHooks } from './expansion2.js';

export const rites = {
    rite_silence: { kind: 'know',    val: 2, base: 40 },
    rite_hunger:  { kind: 'food',    val: 3, base: 40 },
    rite_echoes:  { kind: 'reward',  val: 1, base: 80 },
    rite_bones:   { kind: 'army',    val: 3, base: 50 },
    rite_vacancy: { kind: 'storage', val: 3, base: 50 },
    rite_names:   { kind: 'tax',     val: 3, base: 45 }
};
const maxLevel = 10;
const makers = { void_lantern: 0.5, memory_well: 0.7, echo_vault: 1.5, void_anchor: 0.3, entropy_siphon: 0.4, bone_cathedral: 0.6, null_garden: 0.5, hollow_forge: 0.4,
    lantern_camp: 0.3, ash_watch: 0.3, dream_nets: 0.5, glass_library: 0.6, bone_dig: 0.7, dream_hostel: 0.8, soul_well: 1, still_spring: 1.2, heart_tap: 2 };

function st(){
    if (!global.eden){ return null; }
    if (!global.eden['ex_rites'] || typeof global.eden.ex_rites !== 'object'){ global.eden['ex_rites'] = { essence: 0, up: {}, total: 0 }; }
    let s = global.eden.ex_rites;
    if (typeof s.essence !== 'number' || !isFinite(s.essence)){ s.essence = 0; }
    if (!s.up || typeof s.up !== 'object'){ s.up = {}; }
    return s;
}
export function essenceRate(){
    let r = 0;
    Object.keys(makers).forEach(function(k){ r += (global.eden[k] && global.eden[k].count ? global.eden[k].count : 0) * makers[k]; });
    return r;
}
export function riteCost(k){ return Math.round(rites[k].base * (1.5 ** (st().up[k] || 0))); }
export function riteBuy(k){
    let s = st();
    if (!s || !rites[k] || (s.up[k] || 0) >= maxLevel || s.essence < riteCost(k)){ return false; }
    s.essence -= riteCost(k);
    s.up[k] = (s.up[k] || 0) + 1;
    s.total = (s.total || 0) + 1;
    if (s.total === 1){ messageQueue(loc('ex4_rite_first'),'info',false,['progress']); }
    if (s.total === 15){ messageQueue(loc('ex4_rite_fifteen'),'info',false,['progress']); }
    if (s.total === 40){ messageQueue(loc('ex4_rite_forty'),'danger',false,['progress']); }
    return true;
}
// Restart the Rites: refunds all Void Essence spent on them
export function ritesRestart(){
    let s = st();
    if (!s){ return 0; }
    let back = 0;
    Object.keys(s.up).forEach(function(k){ for (let i = 0; i < s.up[k]; i++){ back += Math.round(rites[k].base * (1.5 ** i)); } });
    s.essence += back;
    s.up = {};
    s.total = 0;
    return back;
}
export function riteBonus(kind){
    if (!global.eden || !global.eden['ex_rites'] || (global.race && (global.race['divine_trial'] || global.race['sk_storage'] || global.race['sk_architect'] || global.race['sk_campaign']))){ return 0; }
    let s = global.eden.ex_rites, t = 0;
    Object.keys(rites).forEach(function(k){ if (rites[k].kind === kind){ t += (s.up[k] || 0) * rites[k].val; } });
    return t;
}
let hooked = false;
function ensureHook(){
    if (hooked){ return; }
    hooked = true;
    let old = exHooks.modeBonus;
    exHooks.modeBonus = function(kind){ return (old ? old(kind) : 0) + riteBonus(kind); };
}
export function exOblivionDaily(){
    if (!global.tech || !(global.tech['oblivion'] >= 1)){ return; }
    ensureHook();
    let s = st();
    if (s){ s.essence += essenceRate(); }
}
let uid = 0;
export function oblivionPanel(){
    ensureHook();
    let id = `exRites${++uid}`;
    setTimeout(function(){
        let el = $(`#${id}`);
        if (!el.length || el.data('bound')){ return; }
        el.data('bound', true);
        el.html(`<h3 class="has-text-warning">${loc('ex4_rites_title')}</h3>
            <div class="has-text-advanced">${loc('ex4_rites_desc')}</div>
            <div class="has-text-success">{{ head() }}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.4rem;margin-top:.3rem">
                <div v-for="r in list()" :key="r.k" :class="['ex-card', r.maxed ? 'ex-maxed' : (r.can ? 'ex-can' : 'ex-cant')]" style="border:.0625rem solid rgba(128,128,128,.5);padding:.3rem .5rem">
                    <div class="has-text-warning">{{ r.name }} <span class="has-text-advanced">{{ r.lvl }}</span></div>
                    <div>{{ r.desc }}</div>
                    <button class="button is-small" :disabled="!r.can" @click="buy(r.k)">{{ r.cost }}</button>
                </div>
            </div>
            <button class="button is-small" style="margin-top:.4rem" @click="restart()">{{ restartText() }}</button>`);
        let tick = { n: 0 };
        vBind({
            el: `#${id}`,
            data: { t: tick },
            methods: {
                head(){ this.t.n; return loc('ex4_rites_have',[Math.floor(st().essence).toLocaleString(), +essenceRate().toFixed(1)]); },
                list(){
                    this.t.n;
                    return Object.keys(rites).map(function(k){
                        let lvl = st().up[k] || 0, maxed = lvl >= maxLevel;
                        return { k: k, name: loc(`ex4_${k}`), lvl: loc('ex3_lvl_max',[lvl, maxLevel]), desc: loc(`ex3_kind_${rites[k].kind}`,[rites[k].val]), maxed: maxed,
                            can: !maxed && st().essence >= riteCost(k), cost: maxed ? loc('ex3_maxed') : loc('ex3_buy',[`${riteCost(k)} ${loc('ex4_essence')}`]) };
                    });
                },
                buy(k){ riteBuy(k); this.t.n++; },
                restartText(){ return loc('ex4_rites_restart'); },
                restart(){ let b = ritesRestart(); messageQueue(loc('ex4_rites_refund',[b.toLocaleString()]),'info',false,['progress']); this.t.n++; }
            }
        });
        let timer = setInterval(function(){
            if (!document.getElementById(id)){ clearInterval(timer); return; }
            if (document.getElementById(id).offsetParent !== null){ tick.n++; }
        }, 1000);
    }, 0);
    return `<div id="${id}" style="max-width:min(760px,100%);margin:.5rem 0"></div>`;
}
