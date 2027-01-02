// Trial progress (Trial tab): every achievement, whether it is Divine yet, and whether this run is set up for it
import { global } from './vars.js';
import { loc } from './locale.js';
import { achievements, universeAffix, alevel } from './achieve.js';
import { races, biomes, planetTraits, genus_def } from './races.js';
import { exScenarioList } from './expansion2.js';

const uni = { vigilante: 'evil', squished: 'micro', double_density: 'heavy', cross: 'antimatter', macro: 'micro', marble: 'micro', heavyweight: 'heavy', heavy: 'heavy', canceled: 'antimatter',
    eviltwin: 'evil', microbang: 'micro', whitehole: 'standard', pw_apocalypse: 'magic', fullmetal: 'magic', pass: 'magic', soul_sponge: 'magic', nightmare: 'magic', escape_velocity: 'heavy', what_is_best: 'evil' };
// achievement: the challenge or scenario it needs
const mode = { joyless: 'joyless', steelen: 'steelen', dissipated: 'decay', technophobe: 'emfield', wheelbarrow: 'inflation', iron_will: 'cataclysm', failed_history: 'cataclysm', banana: 'banana',
    ashanddust: 'truepath', exodus: 'truepath', obsolete: 'truepath', bluepill: 'truepath', retired: 'truepath', lamentis: 'orbit_decay', adam_eve: 'lone_survivor', endless_hunger: 'fasting',
    escape_velocity: 'gravity_well', soul_sponge: 'witch_hunter', nightmare: 'witch_hunter', what_is_best: 'warlord' };
['barren_soil','red_tape','gloom_age','cramped','land_limit','dark_ages','doomsday','total_collapse','hell_siege','eden_gate'].concat(exScenarioList).forEach(k => mode[k] = k);
// and the species it needs
const who = { infested: ['human'], madagascar_tree: ['entish'], godwin: ['troll'], laser_shark: ['sharkin'], traitor: ['unicorn','seraph'], pass: ['balorg'] };
const goalRun = ['barren_soil','red_tape','gloom_age','cramped'];
function on(k){ return global.race[k] || global.race[`exp_done_${k}`] || (k === 'orbit_decay' && global.race['orbit_decayed']) ? true : false; }
function raceName(r){ return ['custom','hybrid'].includes(r) ? loc(`ex13_${r}`) : races[r] && races[r].name ? (typeof races[r].name === 'string' ? races[r].name : races[r].name()) : r; }

export function progDivine(a){
    let e = global.stats.achieve[a];
    return e && (e.l >= 10 || (global.race.universe === 'micro' && e[universeAffix()] >= 10)) ? true : false;
}
// why this run can't give the achievement, or '' when nothing about the run rules it out
export function progNeed(a){
    let r = global.race, need = k => loc('ex13_need',[k]);
    let m = /^(extinct|genus|biome|atmo)_(.+)$/.exec(a);
    if (m){
        let k = m[2];
        if (m[1] === 'extinct'){ return r.species === k ? '' : need(raceName(k)); }
        if (m[1] === 'biome'){ return global.city.biome === k ? '' : need(loc('ex13_planet',[biomes[k] ? biomes[k].label : k])); }
        if (m[1] === 'atmo'){ return (global.city.ptrait || []).includes(k) ? '' : need(loc('ex13_planet',[planetTraits[k] ? planetTraits[k].label : k])); }
        let type = races[r.species].type === 'hybrid' ? r.maintype : races[r.species].type;
        return type === k ? '' : need(loc(`genelab_genus_${k}`));
    }
    if (['rationed','sk_storage','sk_architect','sk_campaign'].includes(a)){ return loc('ex13_never'); }
    if (uni[a] && uni[a] !== r.universe){ return need(loc(`universe_${uni[a]}`)); }
    if (mode[a] && !on(mode[a])){ return need(loc(`evo_challenge_${mode[a]}`)); }
    if (a === 'gauntlet'){ let miss = goalRun.filter(k => !on(k)); return miss.length ? need(miss.map(k => loc(`evo_challenge_${k}`)).join(', ')) : ''; }
    if (a === 'double_density' && !(global.city.ptrait || []).includes('dense')){ return need(loc('ex13_planet',[planetTraits.dense.label])); }
    if (who[a] && !who[a].includes(r.species)){ return need(who[a].map(raceName).join(' / ')); }
    if (a === 'gross' && !r['ooze']){ return need(loc('trait_ooze_name')); }
    if (a === 'macro' && !r['small'] && !r['compact']){ return loc('ex13_small'); }
    if (a === 'marble' && (r['small'] || r['compact'])){ return loc('ex13_big'); }
    if (a === 'xmas_spirit' && new Date().getMonth() !== 11){ return loc('ex13_xmas'); }
    return '';
}
export function progList(){
    let won = Array.isArray(global.race['ex_div']) ? global.race.ex_div : [];
    return Object.keys(achievements).map(function(a){
        let divine = progDivine(a), need = divine ? '' : progNeed(a);
        return { key: a, name: achievements[a].name, desc: achievements[a].desc + (a === 'mass_starvation' && !divine ? ` ${loc('ex14_starved',[Math.min(100, global.stats.starved || 0)])}` : ''), type: achievements[a].type, divine: divine, run: won.includes(a), need: need };
    });
}
const filters = {
    now(x){ return !x.divine && !x.need; },
    run(x){ return x.run; },
    divine(x){ return x.divine; },
    other(x){ return !x.divine && x.need; }
};
export function progressPanel(parent){
    let box = $(`<div id="exTrialProg" style="padding:.5rem 1rem"><h2 class="has-text-warning" style="font-size:1.25rem">${loc('ex13_prog_title')}</h2><div class="ex-prog"></div></div>`);
    parent.append(box);
    let view = '';
    let draw = function(){
        let list = progList(), el = box.find('.ex-prog'), done = list.filter(filters.divine).length;
        let ok = !global.race['ex_tainted'] && alevel() >= 10;
        el.empty();
        el.append(`<div class="has-text-${ok ? 'success' : 'danger'}">${loc(ok ? 'ex13_prog_ok' : 'ex13_prog_bad')}</div>
            <div>${loc('ex13_prog_total',[done, list.length])}</div><div class="ex-ach-bar" style="max-width:30rem"><span style="width:${done / list.length * 100}%"></span></div>`);
        let row = $(`<div style="display:flex;flex-wrap:wrap;gap:.3rem;margin:.4rem 0"></div>`);
        Object.keys(filters).forEach(function(f){
            let b = $(`<button class="button is-small${view === f ? ' is-success' : ''}">${loc(`ex13_f_${f}`)} (${list.filter(filters[f]).length})</button>`);
            b.on('click', function(){ view = view === f ? '' : f; draw(); });
            row.append(b);
        });
        el.append(row);
        if (!view){ return; }
        if (view === 'now'){ el.append(`<div class="has-text-advanced">${loc('ex13_prog_note')}</div>`); }
        let show = list.filter(filters[view]);
        if (!show.length){ el.append(`<div class="has-text-advanced">${loc('ex13_none')}</div>`); }
        el.append(show.map(x => `<div style="margin:.15rem 0"><span class="has-text-${x.divine ? 'success' : 'warning'}">${x.divine ? '★ ' : ''}${x.name}</span>: ${x.desc}${x.need ? ` <span class="has-text-caution">${x.need}</span>` : ''}</div>`).join(''));
    };
    draw();
}
