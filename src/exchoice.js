// Choice events: now and then something happens and you decide what to do about it. Nothing is lost by waiting: the
// question stays until it is answered (also after a refresh), and no other one comes in the meantime.
import { global } from './vars.js';
import { loc } from './locale.js';
import { messageQueue } from './functions.js';
import { soldierDeath } from './civics.js';
import { skActive } from './exskilled.js';
import { exBuff, exRes, exResPct } from './ex3.js';

const minDays = 150, minWait = 5 * 60 * 1000, odds = 40;
const has = r => global.resource[r] && global.resource[r].display;
const species = () => global.resource[global.race.species];
const coin = () => Math.random() < 0.5;
const fmt = n => Math.abs(n).toLocaleString();
// can you pay this share of your storage?
const affords = (r, pct) => has(r) && global.resource[r].amount >= Math.max(0, global.resource[r].max) * pct;

// ok: when it can happen. a, b: the two answers; need: what you must have for it. They return the values for the result
// text, and [1] / [2] picks which result text when luck decides.
export const exChoices = {
    refugees: { ok(){ return species().max - species().amount >= 3; },
        a(){ let n = Math.min(Math.max(2, Math.round(species().amount * 0.05)), species().max - species().amount); species().amount += n; exBuff('food', -10, 150); return [fmt(n)]; },
        b(){ exBuff('morale', 4, 150); return []; } },
    merchant: { ok(){ return has('Money') && has('Steel'); }, needA: ['Money', 0.1],
        a(){ exResPct('Money', -0.1); return [fmt(exResPct('Steel', 0.2)), global.resource.Steel.name]; },
        b(){ if (coin()){ return [[fmt(exResPct('Steel', 0.1)), global.resource.Steel.name], 1]; } exBuff('tax', -4, 100); return [[], 2]; } },
    festival: { ok(){ return has('Food') && global.resource.Food.max > 0 && !global.race['fasting']; }, needA: ['Food', 0.15],
        a(){ exResPct('Food', -0.15); exBuff('morale', 6, 200); return []; },
        b(){ exBuff('tax', 6, 200); return []; } },
    professor: { ok(){ return has('Money') && has('Knowledge'); }, needA: ['Money', 0.1],
        a(){ exResPct('Money', -0.1); exBuff('know', 6, 200); return []; },
        b(){ return [fmt(exResPct('Knowledge', 0.08))]; } },
    drill: { ok(){ return global.civic.garrison && global.civic.garrison.display && global.civic.garrison.workers >= 10; },
        a(){ let n = Math.max(1, Math.round(global.civic.garrison.workers * 0.05)); soldierDeath(n); exBuff('army', 12, 200); return [fmt(n)]; },
        b(){ exBuff('morale', 3, 200); return []; } },
    storm: { ok(){ return has('Lumber') && has('Stone'); }, needA: ['Lumber', 0.1],
        a(){ exResPct('Lumber', -0.1); exBuff('morale', 2, 150); return []; },
        b(){ if (coin()){ return [[], 1]; } return [[fmt(exResPct('Food', -0.15)), fmt(exResPct('Stone', -0.15))], 2]; } },
    mine: { ok(){ return has('Iron') && has('Copper'); },
        a(){ let n = [fmt(exResPct('Iron', 0.2)), fmt(exResPct('Copper', 0.2))]; exBuff('morale', -3, 100); return n; },
        b(){ return [fmt(exResPct('Iron', 0.07)), fmt(exResPct('Copper', 0.07))]; } },
    strike: { ok(){ return has('Money') && global.tech['currency'] >= 2; },
        a(){ exBuff('tax', -6, 150); exBuff('morale', 5, 150); return []; },
        b(){ exBuff('tax', 5, 150); exBuff('morale', -4, 150); return []; } },
    inventor: { ok(){ return has('Money') && global.tech['high_tech'] >= 1; }, needA: ['Money', 0.08],
        a(){ exResPct('Money', -0.08); if (coin()){ exBuff('storage', 12, 250); return [[], 1]; } return [[], 2]; },
        b(){ return [fmt(exResPct('Money', 0.05))]; } },
    seed: { ok(){ return has('Food') && has('Money'); },
        a(){ exBuff('food', 12, 250); return []; },
        b(){ return [fmt(exResPct('Money', 0.1))]; } },
    comet: { ok(){ return global.tech['space'] >= 2 && has('Titanium') && has('Iridium'); },
        a(){ exBuff('know', 8, 200); return []; },
        b(){ return [fmt(exResPct('Titanium', 0.15)), fmt(exResPct('Iridium', 0.15))]; } },
    whale: { ok(){ return global.tech['ocean'] >= 2 && has('Pearl') && !global.race['orbit_decayed']; },
        a(){ return [fmt(exRes('Pearl', 60))]; },
        b(){ exBuff('know', 5, 200); exBuff('morale', 3, 200); return []; } }
};

function state(){
    if (!global.race['ex_choice'] || typeof global.race.ex_choice !== 'object'){ global.race['ex_choice'] = { id: '', last: '', d: 0, at: Date.now() }; }
    return global.race.ex_choice;
}
function ready(){
    return global.race && global.race.species !== 'protoplasm' && !skActive() && global.tech['primitive'] >= 3 && species();
}
const clean = () => { $('#exChoice, #exChoiceBtn').remove(); };

// runs once per game day
export function choiceTick(){
    if (!ready()){ clean(); return; }
    let s = state();
    if (s.id && !exChoices[s.id]){ s.id = ''; }
    if (s.id){ button(); return; }
    clean();
    s.d++;
    if (species().amount < 10 || s.d < minDays || Math.abs(Date.now() - s.at) < minWait || Math.floor(Math.random() * odds) !== 0){ return; }
    let pool = Object.keys(exChoices).filter(k => k !== s.last && exChoices[k].ok());
    if (!pool.length){ return; }
    s.id = pool[Math.floor(Math.random() * pool.length)];
    messageQueue(loc('ex7_choice_new',[loc(`ex7_${s.id}_title`)]),'caution',false,['events','major_events']);
    button();
}
// the small button that says a question is waiting; clicking it opens the question (it never opens by itself)
function button(){
    if (document.getElementById('exChoice') || document.getElementById('exChoiceBtn')){ return; }
    let el = $(`<button id="exChoiceBtn" class="button is-warning" style="position:fixed;left:1rem;bottom:3.5rem;z-index:50">${loc('ex7_choice_button')}</button>`);
    el.on('click', choiceOpen);
    $('body').append(el);
}
export function choiceOpen(){
    let s = state(), c = exChoices[s.id];
    if (!c){ return; }
    clean();
    let can = k => !c[`need${k}`] || affords(...c[`need${k}`]);
    let opt = k => `<div style="margin-top:.75rem"><button class="button is-fullwidth" data-pick="${k.toLowerCase()}" disabled style="height:auto;white-space:normal">${loc(`ex7_${s.id}_${k.toLowerCase()}`)}</button><div class="has-text-advanced">${loc(`ex7_${s.id}_${k.toLowerCase()}_info`)}</div><div class="has-text-danger" data-need="${k.toLowerCase()}"></div></div>`;
    // a small card in the corner, in the colours of the theme; it never opens by itself and the game stays usable
    let bg = [document.body, document.documentElement].map(e => getComputedStyle(e).backgroundColor).find(x => x && x !== 'transparent' && !/, 0\)$/.test(x)) || '#222';
    let el = $(`<div id="exChoice" role="dialog" aria-labelledby="exChoiceTitle" style="position:fixed;left:1rem;bottom:3.5rem;z-index:50;width:min(24rem,calc(100vw - 2rem));max-height:calc(100vh - 6rem);overflow-y:auto;padding:.9rem;border:.0625rem solid rgba(160,160,160,.6);border-radius:6px;background:${bg}"><p id="exChoiceTitle" class="has-text-warning" style="font-size:1.1rem">${loc(`ex7_${s.id}_title`)}</p><p>${loc(`ex7_${s.id}_text`)}</p>${opt('A')}${opt('B')}<div style="margin-top:.75rem"><button class="button is-small" data-later="1">${loc('ex7_choice_later')}</button></div></div>`);
    let refresh = function(){
        ['A','B'].forEach(function(k){
            let ok = can(k), n = c[`need${k}`], low = k.toLowerCase();
            el.find(`[data-pick="${low}"]`).prop('disabled', !ok);
            el.find(`[data-need="${low}"]`).text(ok ? '' : loc('ex7_choice_need',[Math.ceil(global.resource[n[0]].max * n[1]).toLocaleString(), global.resource[n[0]].name]));
        });
    };
    // a click meant for the game must not answer the question, so the answers wake up a moment later
    let timer = setTimeout(function(){ refresh(); timer = setInterval(refresh, 1000); }, 700);
    let close = function(){ clearTimeout(timer); clearInterval(timer); el.remove(); $(document).off('keydown.exChoice'); };
    let later = function(){ close(); if (state().id){ button(); } };
    el.find('[data-pick]').on('click', function(){
        let k = this.getAttribute('data-pick');
        if (state().id !== s.id || !can(k.toUpperCase())){ return; }
        let id = s.id, out = c[k]();
        // [values, which result] when luck decided, otherwise just the values
        let luck = Array.isArray(out[0]) ? out[1] : '';
        s.id = ''; s.last = id; s.d = 0; s.at = Date.now();
        close();
        messageQueue(loc(`ex7_${id}_${k}_done${luck}`, luck ? out[0] : out),'info',false,['events','major_events']);
    });
    el.find('[data-later]').on('click', later);
    $(document).on('keydown.exChoice', function(e){ if (e.key === 'Escape'){ later(); } });
    $('body').append(el);
}
