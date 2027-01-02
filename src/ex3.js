// Expansion 3.0 core: superusers, the Trial of the Gods seal, low-FPS lite mode, offline play (service worker),
// the movable changelog, new random events (with temporary buffs) and pets.
import { global, sizeApproximation, exTrialSeal, exIsSuper, webWorker, exTabClaim } from './vars.js';
import { loc } from './locale.js';
import { exHooks } from './expansion2.js';
import { messageQueue, vBind, drawPet, popover } from './functions.js';
import { arenaOpts } from './exarena.js';
import { skStatusText } from './exskilled.js';
import { obSum, obOceanDaily } from './exobuild.js';
import { weeklyBadge, weeklyPlanetBack } from './exweekly.js';
import { ex3, trialHold, holdValue, emberBonus } from './experm.js';

// ------------------------------------------------------------------ save hook (called right before every save)
export function exSaveHook(){
    exTrialSeal(global);
}

// ------------------------------------------------------------------ superusers
// Superusers are only added by hand: they paste a superuser code into the import box once (see importGame). The token is kept
// in their browser and added to the end of exported save codes, never inside the save data. No reset gives it.
exHooks.exportSuffix = function(){
    if (!exIsSuper()){ return ''; }
    try { return '!EVSU.' + localStorage.getItem('evolve-su'); } catch (e){ return ''; }
};
exHooks.obMorale = function(){ return obSum('morale'); };
export function exSuper(){ return exIsSuper(); }

// ------------------------------------------------------------------ lite mode (pictures off when the game is slow)
let fps = { frames: 0, start: 0, slow: 0 };
function applyLite(on){
    arenaOpts.lite = on;
    $('body').toggleClass('ex-lite', on);
    $('body').toggleClass('ex-noanim', !!global.settings['exAnimOff']);
}
export function exLiteSet(mode){
    global.settings['exLite'] = mode;
    applyLite(mode === 'on' || (mode === 'auto' && fps.auto));
}
exHooks.liteApply = function(){ exLiteSet(global.settings['exLite'] || 'auto'); };
function fpsWatch(now){
    requestAnimationFrame(fpsWatch);
    if (document.hidden){ fps.start = 0; return; }
    if (!fps.start){ fps.start = now; fps.frames = 0; return; }
    fps.frames++;
    if (now - fps.start >= 2000){
        let rate = fps.frames * 1000 / (now - fps.start);
        fps.start = now; fps.frames = 0;
        if (global.settings['exLite'] !== 'auto' || fps.auto){ return; }
        fps.slow = rate < 40 ? fps.slow + 1 : 0;
        if (fps.slow >= 2){
            fps.auto = true;
            applyLite(true);
            messageQueue(loc('ex3_lite_on'),'warning',false,['events']);
        }
    }
}

// ------------------------------------------------------------------ styles
const css = `
#mainTabs > nav li.ex-hidden-tab { display: none !important; }
#mainTabs .tabs ul { display: flex; flex-wrap: wrap; flex-shrink: 1; min-width: 0; }
#mainTabs > nav.tabs li > a { padding-left: .75em; padding-right: .75em; }
#mTabTrial, #mTabMap, #mTabEvent { height: calc(100vh - 7.5rem); overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: rgba(128,128,128,.6) transparent; padding-right: .5rem; padding-bottom: 3rem; }
#exEclipse, #arpaExVoid, #arpaExAltar { padding-bottom: 3rem; }
.ex-card.ex-cant .button, .ex-card.ex-cant .button[disabled] { color: #d05555 !important; }
.ex-card.ex-maxed .button { color: #d4af37 !important; }
.ex-card .ex-need { color: #e05555; }
.arpaProject .buy .button.ex-arpa-can { background: #3a3a3a !important; color: #fff !important; }
.arpaProject .buy .button.ex-arpa-cant { background: #141414 !important; color: #d05555 !important; }
.main .content .resTabs > section { padding-bottom: 6rem; }
.main .content .resTabs > section.ex-outer { padding-bottom: 0; }
#popper.ex-sticky { pointer-events: auto; max-height: 70vh; overflow-y: auto; }
body.ex-lite .ex-art, body.ex-lite .ex-banner, body.ex-lite svg.ex-icon, body.ex-lite .ex-pic, body.ex-lite img:not(.ex-keep), body.ex-lite canvas.ex-arena, body.ex-noanim canvas.ex-arena { display: none !important; }
.ex-lite-line { display: none; padding: .3rem .5rem; border: 1px solid rgba(160,160,160,.4); border-radius: 6px; margin: .2rem 0; }
body.ex-lite .ex-lite-line, body.ex-noanim .ex-lite-line { display: block; }
.ex-ach-locked { opacity: .45; filter: grayscale(1); }
.achievement .ex-ach-pct { display: block; width: auto; font-size: .75rem; }
.achievement .ex-ach-bar { display: block; width: 100%; max-width: 20rem; }
.ex-ach-bar { display: block; height: .35rem; background: rgba(128,128,128,.35); border-radius: 3px; overflow: hidden; margin-top: .15rem; }
.ex-ach-bar > span { display: block !important; margin: 0 !important; height: 100%; background: #c9a43b; }
#perksPanel .achievement .ex-ach-bar { margin-left: .5rem; max-width: min(20rem, calc(100% - 1rem)); }
#perksPanel .achievement .ex-ach-pct { margin-left: .5rem; }
#resQueue.ex-autores-hide { display: none !important; }
.ex-autores { margin: 0 0 .5rem 1rem; }
`;
function injectCss(){
    if (document.getElementById('ex3css')){ return; }
    let st = document.createElement('style');
    st.id = 'ex3css';
    st.textContent = css;
    document.head.appendChild(st);
}

// ------------------------------------------------------------------ tab heights
// The stylesheet guesses the height of a scrolling tab (100vh - 10rem), which is too tall once the tab bars wrap onto
// extra lines: the end of the page is then below the window. Measure where each open tab starts and end it at the window's edge.
function fitTabs(){
    if (document.hidden){ return; }
    // leave room for the bar at the bottom, or the whole page becomes taller than the window and slides under the top bar
    let bar = document.querySelector('.promoBar');
    let below = (bar ? bar.offsetHeight : 20) + 4;
    // the page itself has no scrollbar here, so if something scrolled it the player could never scroll it back
    let page = document.scrollingElement;
    if (page && page.scrollTop > 0 && window.innerWidth > 768 && getComputedStyle(document.documentElement).overflowY === 'hidden'){ page.scrollTop = 0; }
    let all = Array.from(document.querySelectorAll('.main .resTabs > section, #mTabTrial, #mTabMap, #mTabEvent')).filter(e => e.offsetParent !== null);
    all.forEach(function(el){
        // a tab that holds another row of tabs: the inner one gets the bottom padding
        el.classList.toggle('ex-outer', all.some(o => o !== el && el.contains(o)));
        let top = el.getBoundingClientRect().top + window.scrollY;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement){ top += p.scrollTop; }
        let room = Math.floor(window.innerHeight - top - below);
        // very small or stacked (phone) layouts keep the stylesheet's height
        let h = room >= 200 ? `${room}px` : '';
        if (el.style.height !== h){ el.style.height = h; }
    });
    // the resource list and the message log also end above the bottom bar (max-height: the game sets their height itself)
    ['resources','msgQueue'].forEach(function(id){
        let el = document.getElementById(id);
        if (!el){ return; }
        let room = Math.floor(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - below);
        let h = window.innerWidth > 768 && room >= 100 ? `${room}px` : '';
        if (el.style.maxHeight !== h){ el.style.maxHeight = h; }
    });
}
function startFitTabs(){
    setInterval(fitTabs, 500);
    window.addEventListener('resize', fitTabs);
    document.addEventListener('click', function(){ setTimeout(fitTabs, 50); });
}

// ------------------------------------------------------------------ offline play
function registerOffline(){
    try {
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')){
            navigator.serviceWorker.register('sw.js').catch(function(){});
        }
    } catch (e){}
}

// ------------------------------------------------------------------ temporary buffs (from random events)
function evState(){
    if (!global.race['ex_ev'] || typeof global.race.ex_ev !== 'object'){
        global.race['ex_ev'] = { t: 999, m: 850, buffs: [] };
    }
    let e = global.race.ex_ev;
    if (!Array.isArray(e.buffs)){ e.buffs = []; }
    return e;
}
function buff(kind, val, days){
    evState().buffs.push({ k: kind, v: val, d: days });
}
function buffBonus(kind){
    let e = global.race && global.race['ex_ev'];
    if (!e || !Array.isArray(e.buffs)){ return 0; }
    return e.buffs.reduce((t, b) => t + (b.k === kind ? b.v : 0), 0);
}

// ------------------------------------------------------------------ pets
// Up to two pets at a time (the original cat or dog counts as one). Rename them in the Events tab.
export const exPetTypes = {
    parrot:     { kind: 'know',    val: 2, col: '#2ecc71' },
    hamster:    { kind: 'food',    val: 3, col: '#e0a96d' },
    turtle:     { kind: 'storage', val: 3, col: '#5d8a3a' },
    fox:        { kind: 'tax',     val: 3, col: '#e67e22' },
    owl:        { kind: 'know',    val: 3, col: '#8d6e63' },
    horse:      { kind: 'army',    val: 3, col: '#795548' },
    bunny:      { kind: 'growth',  val: 4, col: '#f5f5f5' },
    dragonling: { kind: 'army',    val: 2, also: { tax: 2 }, col: '#c0392b' },
    slime:      { kind: 'minmorale', val: 2, col: '#7cc06a' },
    axolotl:    { kind: 'morale',  val: 2, col: '#f8a5c2' },
    penguin:    { kind: 'storage', val: 2, also: { food: 2 }, col: '#2c3e50' },
    raccoon:    { kind: 'tax',     val: 2, also: { storage: 2 }, col: '#7f8c8d' }
};
// the young Leviathan is kept forever and doesn't take one of the two places
export const levPet = { army: 5, storage: 5, minmorale: 3, ocean: 25 };
function levYoung(){ let s = global.stats && global.stats['ex3']; return s && s.lev_pet ? s.lev_pet : false; }
function pets(){
    if (!global.race['ex_pets'] || !Array.isArray(global.race.ex_pets)){ global.race['ex_pets'] = []; }
    return global.race.ex_pets;
}
export function exPetCount(){
    return pets().length + (global.race['pet'] ? 1 : 0);
}
function adopt(type){
    if (exPetCount() >= 2){ return false; }
    pets().push({ type: type, name: loc(`ex3_pet_${type}_name${Math.floor(Math.random() * 3)}`) });
    return true;
}
export function exPetRelease(i){
    pets().splice(i, 1);
}
export function exPetRename(i, name){
    name = String(name || '').replace(/[<>&"'`]/g, '').trim().slice(0, 24);
    if (!name){ return; }
    if (i === 'lev'){ if (levYoung()){ levYoung().name = name; } }
    else if (i === 'orig'){ if (global.race['pet']){ global.race.pet.custom = name; $('#playerPet').empty(); drawPet(); } }
    else if (pets()[i]){ pets()[i].name = name; }
}
function petBonus(kind){
    let total = buffBonus(kind) + (levYoung() ? levPet[kind] || 0 : 0);
    if (!global.race || !Array.isArray(global.race['ex_pets'])){ return total; }
    global.race.ex_pets.forEach(function(p){
        let t = exPetTypes[p.type];
        if (!t){ return; }
        if (t.kind === kind){ total += t.val; }
        if (t.also && t.also[kind]){ total += t.also[kind]; }
    });
    return total;
}
exHooks.petBonus = petBonus;

export function exPetIcon(type, size){
    size = size || 40;
    let t = exPetTypes[type] || { col: '#999' };
    let c = t.col;
    let body = {
        leviathan: `<path d="M12 50 q8 6 16 0 t16 0 t12 -2" stroke="#4aa8ff" stroke-width="3" fill="none"/><path d="M18 48 q-6-22 10-28 q16-6 20 8 q2 8-6 9 q-10 0-8 11z" fill="#1f7a8c"/><path d="M24 22 l-4-8 8 5 2-8 5 8" fill="#7ff0e0"/><path d="M24 44 q-2-12 6-18" stroke="#bfeee8" stroke-width="3" fill="none"/><circle cx="39" cy="26" r="3" fill="#ffe27a"/><circle cx="40" cy="26" r="1.4" fill="#222"/><path d="M42 33 q3 1 5-1" stroke="#0b3a44" stroke-width="1.5" fill="none"/>`,
        parrot: `<ellipse cx="32" cy="36" rx="11" ry="15" fill="${c}"/><circle cx="32" cy="20" r="9" fill="${c}"/><path d="M39 20 l8 3 -8 3z" fill="#f1c40f"/><circle cx="34" cy="18" r="2" fill="#222"/><path d="M26 48 l-4 10 M36 48 l2 10" stroke="#e74c3c" stroke-width="3"/>`,
        hamster: `<ellipse cx="32" cy="38" rx="17" ry="14" fill="${c}"/><circle cx="22" cy="26" r="5" fill="${c}"/><circle cx="42" cy="26" r="5" fill="${c}"/><circle cx="27" cy="36" r="2" fill="#222"/><circle cx="37" cy="36" r="2" fill="#222"/><ellipse cx="32" cy="41" rx="3" ry="2" fill="#f8a5c2"/>`,
        turtle: `<ellipse cx="32" cy="38" rx="18" ry="12" fill="${c}"/><path d="M20 36 h24 M26 30 l6 14 6-14" stroke="#3d5c24" stroke-width="2" fill="none"/><circle cx="52" cy="38" r="5" fill="#8bc34a"/><circle cx="54" cy="37" r="1" fill="#222"/>`,
        fox: `<path d="M16 22 l6 14 h20 l6-14 -10 8 h-12z" fill="${c}"/><path d="M22 36 q10 16 20 0z" fill="#fff"/><circle cx="27" cy="34" r="2" fill="#222"/><circle cx="37" cy="34" r="2" fill="#222"/><circle cx="32" cy="42" r="2" fill="#222"/>`,
        owl: `<ellipse cx="32" cy="36" rx="15" ry="17" fill="${c}"/><circle cx="26" cy="30" r="6" fill="#fff"/><circle cx="38" cy="30" r="6" fill="#fff"/><circle cx="26" cy="30" r="3" fill="#222"/><circle cx="38" cy="30" r="3" fill="#222"/><path d="M30 37 l2 4 2-4z" fill="#f1c40f"/><path d="M18 20 l6 4 M46 20 l-6 4" stroke="${c}" stroke-width="4"/>`,
        horse: `<path d="M18 50 l4-22 c2-8 12-12 20-8 l6 6 -4 4 -6-2 -2 22z" fill="${c}"/><path d="M30 22 q-6 4 -8 14" stroke="#3e2723" stroke-width="3" fill="none"/><circle cx="40" cy="24" r="1.5" fill="#222"/>`,
        bunny: `<ellipse cx="32" cy="40" rx="13" ry="12" fill="${c}" stroke="#ccc"/><ellipse cx="26" cy="20" rx="4" ry="11" fill="${c}" stroke="#ccc"/><ellipse cx="38" cy="20" rx="4" ry="11" fill="${c}" stroke="#ccc"/><circle cx="28" cy="38" r="2" fill="#222"/><circle cx="36" cy="38" r="2" fill="#222"/><circle cx="32" cy="43" r="1.6" fill="#f8a5c2"/>`,
        dragonling: `<path d="M14 30 q10-14 18 0 q8-14 18 0 l-8 4 h-20z" fill="#8e2a1f"/><ellipse cx="32" cy="40" rx="12" ry="10" fill="${c}"/><path d="M26 30 l-3-6 M38 30 l3-6" stroke="#f1c40f" stroke-width="2"/><circle cx="28" cy="38" r="2" fill="#f1c40f"/><circle cx="36" cy="38" r="2" fill="#f1c40f"/>`,
        slime: `<path d="M14 48 q0-26 18-26 q18 0 18 26z" fill="${c}" opacity=".9"/><circle cx="27" cy="38" r="2.5" fill="#222"/><circle cx="38" cy="38" r="2.5" fill="#222"/><path d="M28 44 q4 3 8 0" stroke="#222" stroke-width="1.5" fill="none"/>`,
        axolotl: `<ellipse cx="32" cy="38" rx="16" ry="10" fill="${c}"/><path d="M16 32 l-6-4 M16 36 l-7 0 M16 40 l-6 4 M48 32 l6-4 M48 36 l7 0 M48 40 l6 4" stroke="#e84393" stroke-width="2"/><circle cx="27" cy="36" r="2" fill="#222"/><circle cx="37" cy="36" r="2" fill="#222"/><path d="M29 41 q3 2 6 0" stroke="#222" stroke-width="1.2" fill="none"/>`,
        penguin: `<ellipse cx="32" cy="36" rx="13" ry="18" fill="${c}"/><ellipse cx="32" cy="40" rx="8" ry="12" fill="#fff"/><circle cx="28" cy="26" r="1.8" fill="#fff"/><circle cx="36" cy="26" r="1.8" fill="#fff"/><path d="M30 30 l2 3 2-3z" fill="#f39c12"/>`,
        raccoon: `<ellipse cx="32" cy="36" rx="15" ry="13" fill="${c}"/><path d="M20 32 h24 v6 h-24z" fill="#222"/><circle cx="27" cy="35" r="2" fill="#fff"/><circle cx="37" cy="35" r="2" fill="#fff"/><path d="M20 24 l4 6 M44 24 l-4 6" stroke="${c}" stroke-width="5"/>`
    }[type] || '';
    return `<svg class="ex-art" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#2b3a2b"/>${body}</svg>`;
}

// Pets panel (shown in the Events tab)
let petUid = 0;
export function exPetPanel(parent){
    if (!global.race || global.race.species === 'protoplasm'){ return; }
    let id = `exPets${++petUid}`;
    parent.append(`<div id="${id}" style="margin-top:1rem">
        <h3 class="has-text-warning">${loc('ex3_pets_title')}</h3>
        <div class="has-text-advanced">${loc('ex3_pets_desc')}</div>
        <div v-if="!list().length" class="has-text-advanced" style="margin:.3rem 0">${loc('ex3_pets_none')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.3rem">
            <div v-for="p in list()" :key="p.i" style="display:flex;gap:.5rem;align-items:center;border:.0625rem solid rgba(128,128,128,.5);padding:.4rem;min-width:16rem">
                <span v-html="p.icon"></span>
                <div style="flex:1">
                    <div class="has-text-warning">{{ p.name }} <span class="has-text-advanced">({{ p.kind }})</span></div>
                    <div>{{ p.desc }}</div>
                    <div style="display:flex;gap:.25rem;margin-top:.2rem">
                        <input class="input is-small" style="width:8rem" maxlength="24" :placeholder="p.name" v-model="names[p.i]">
                        <button class="button is-small" @click="rename(p.i)">${loc('ex3_pet_rename')}</button>
                        <button class="button is-small" :disabled="!canPet(p.i)" @click="pet(p.i)">${loc('ex4_pet_pet')}</button>
                        <button v-if="p.i !== 'orig' && p.i !== 'lev'" class="button is-small is-outlined" @click="release(p.i)">${loc('ex3_pet_release')}</button>
                    </div>
                </div>
            </div>
        </div>
    </div>`);
    let tick = { n: 0 };
    vBind({
        el: `#${id}`,
        data: { t: tick, names: { lev: '', orig: '', 0: '', 1: '' } },
        methods: {
            list(){
                this.t.n;
                let out = [];
                if (levYoung()){
                    out.push({ i: 'lev', icon: exPetIcon('leviathan', 44), kind: loc('ex13_pet_kind'), name: levYoung().name, desc: Object.keys(levPet).map(k => loc(`ex_bonus_${k}`,[levPet[k]])).join(' ') });
                }
                if (global.race['pet']){
                    let pt = global.race.pet.type;
                    out.push({ i: 'orig', icon: `<span style="font-size:2rem">${pt === 'cat' ? '🐈' : '🐕'}</span>`, kind: loc(`ex3_pet_kind_${pt}`),
                        name: global.race.pet.custom || loc(`event_${pt}_name${global.race.pet.name}`), desc: loc('ex3_pet_orig_desc') });
                }
                pets().forEach(function(p, i){
                    let t = exPetTypes[p.type] || {};
                    let desc = loc(`ex_bonus_${t.kind}`,[t.val]) + (t.also ? ' ' + Object.keys(t.also).map(k => loc(`ex_bonus_${k}`,[t.also[k]])).join(' ') : '');
                    out.push({ i: i, icon: exPetIcon(p.type, 44), kind: loc(`ex3_pet_kind_${p.type}`), name: p.name, desc: desc });
                });
                return out;
            },
            rename(i){ exPetRename(i, this.names[i]); this.names[i] = ''; this.t.n++; },
            release(i){ exPetRelease(i); this.t.n++; },
            canPet(i){ this.t.n; if (i === 'lev'){ return levYoung() && !(global.race['ex_levcool'] > 0); } if (i === 'orig'){ return global.race['pet'] && global.race.pet.pet === 0; } let p = pets()[i]; return p && !(p.cool > 0); },
            pet(i){
                if (i === 'lev'){ global.race['ex_levcool'] = 60; messageQueue(loc('ex4_pet_happy',[levYoung().name]),false,false,['events','minor_events']); }
                else if (i === 'orig'){ if (global.race['pet'] && global.race.pet.pet === 0){ global.race.pet.pet = 60; messageQueue(loc(`event_${global.race.pet.type}_pet_success`,[(global.race.pet.custom || loc(`event_${global.race.pet.type}_name${global.race.pet.name}`))]),false,false,['events','minor_events']); } }
                else if (pets()[i]){ pets()[i].cool = 60; messageQueue(loc('ex4_pet_happy',[pets()[i].name]),false,false,['events','minor_events']); }
                this.t.n++;
            }
        }
    });
}

// ------------------------------------------------------------------ random events
// Extra events run on their own timers, so the original events keep their normal frequency.
function res(name, amount){
    let r = global.resource[name];
    if (!r || !r.display){ return 0; }
    let max = r.max > 0 ? r.max : Infinity;
    let before = r.amount;
    r.amount = Math.max(0, Math.min(max, r.amount + amount));
    return Math.round(r.amount - before);
}
function resPct(name, pct){
    let r = global.resource[name];
    if (!r || !r.display){ return 0; }
    let base = r.max > 0 ? r.max : Math.max(r.amount, 100);
    // the message says how big the gift is, also when your storage has no room for (all of) it
    res(name, base * pct);
    return Math.round(base * pct);
}
function pick(list){ return list[Math.floor(Math.random() * list.length)]; }
const civRes = ['Lumber','Stone','Furs','Copper','Iron','Aluminium','Cement','Coal'];

export const exMinorEvents = {
    squirrel_tax(){ let n = 0 - res('Money', -Math.min(global.resource.Money ? global.resource.Money.amount * 0.01 : 0, 1e9)); return loc('ex3_ev_squirrel_tax',[n.toLocaleString()]); },
    sandwich(){ let n = resPct('Knowledge', 0.03); return loc('ex3_ev_sandwich',[n.toLocaleString()]); },
    bard(){ buff('tax', 1, 10); return loc('ex3_ev_bard'); },
    goose(){ buff('morale', 2, 5); return loc('ex3_ev_goose'); },
    pet_rock(){ buff('morale', 1, 5); return loc('ex3_ev_pet_rock'); },
    hotdog(){ let n = resPct('Knowledge', 0.02); return loc('ex3_ev_hotdog',[n.toLocaleString()]); },
    hammers(){ let r = pick(['Iron','Copper','Stone']); let n = resPct(r, 0.05); return loc('ex3_ev_hammers',[n.toLocaleString(), global.resource[r] ? global.resource[r].name : r]); },
    duck_cloud(){ buff('morale', 1, 8); return loc('ex3_ev_duck_cloud'); },
    penguins(){ let n = resPct('Food', 0.05); return loc('ex3_ev_penguins',[n.toLocaleString()]); },
    pushups(){ buff('army', 2, 10); return loc('ex3_ev_pushups'); },
    revolving(){ return loc('ex3_ev_revolving'); },
    tuesday(){ return loc('ex3_ev_tuesday'); },
    fake_map(){ let n = 0 - res('Money', -Math.min(global.resource.Money ? global.resource.Money.amount * 0.02 : 0, 1e9)); return loc('ex3_ev_fake_map',[n.toLocaleString()]); },
    sourdough(){ buff('food', 2, 10); return loc('ex3_ev_sourdough'); },
    potato(){ let n = resPct('Food', 0.1); return loc('ex3_ev_potato',[n.toLocaleString()]); },
    chairs(){ let n = 0 - res('Lumber', -(global.resource.Lumber ? global.resource.Lumber.amount * 0.03 : 0)); return loc('ex3_ev_chairs',[n.toLocaleString()]); },
    toast(){ let n = resPct('Knowledge', 0.04); return loc('ex3_ev_toast',[n.toLocaleString()]); },
    owl_mail(){ let n = resPct('Knowledge', 0.02); return loc('ex3_ev_owl_mail',[n.toLocaleString()]); },
    socks(){ buff('morale', 3, 4); return loc('ex3_ev_socks'); },
    toaster(){ buff('growth', 3, 6); return loc('ex3_ev_toaster'); },
    stray(){
        let type = pick(Object.keys(exPetTypes));
        if (adopt(type)){ return loc('ex3_ev_stray',[loc(`ex3_pet_kind_${type}`), pets()[pets().length - 1].name]); }
        return loc('ex3_ev_stray_full',[loc(`ex3_pet_kind_${type}`)]);
    }
};
export const exMajorEvents = {
    gold_meteor(){ let n = resPct('Money', 0.15); return loc('ex3_ev_gold_meteor',[n.toLocaleString()]); },
    invention_fair(){ let n = resPct('Knowledge', 0.2); return loc('ex3_ev_invention_fair',[n.toLocaleString()]); },
    bumper_harvest(){ let n = resPct('Food', 0.5); buff('food', 5, 15); return loc('ex3_ev_bumper_harvest',[n.toLocaleString()]); },
    stock_boom(){ buff('tax', 10, 30); return loc('ex3_ev_stock_boom'); },
    frog_plague(){ buff('food', -8, 15); return loc('ex3_ev_frog_plague'); },
    alignment(){ buff('storage', 8, 20); buff('tax', 5, 20); buff('food', 5, 20); return loc('ex3_ev_alignment'); },
    sinkhole(){ let have = civRes.filter(r => global.resource[r] && global.resource[r].display), r = pick(have.length ? have : civRes); let n = 0 - res(r, -(global.resource[r] ? global.resource[r].amount * 0.1 : 0)); return loc('ex3_ev_sinkhole',[n.toLocaleString(), global.resource[r] ? global.resource[r].name : r]); },
    recruits(){
        let g = global.civic && global.civic.garrison;
        if (!g || !g.display){ return loc('ex3_ev_parade'); }
        let n = Math.max(0, Math.min(Math.ceil(g.max * 0.1), g.max - g.workers));
        g.workers += n;
        return loc('ex3_ev_recruits',[n]);
    },
    tourists(){ let a = resPct('Money', 0.08); let b = resPct('Knowledge', 0.08); return loc('ex3_ev_tourists',[a.toLocaleString(), b.toLocaleString()]); },
    strike(){ buff('tax', -5, 10); buff('morale', -3, 10); return loc('ex3_ev_strike'); },
    genius(){ buff('know', 8, 25); return loc('ex3_ev_genius'); },
    festival(){ buff('morale', 6, 12); buff('growth', 10, 12); return loc('ex3_ev_festival'); }
};

function eventTick(){
    if (!global.race || global.race.species === 'protoplasm' || !global.resource[global.race.species]){ return; }
    let e = evState();
    // buffs wear off
    e.buffs.forEach(b => b.d--);
    e.buffs = e.buffs.filter(b => b.d > 0);
    // Siren Halls: the wait for the next event gets shorter
    let sooner = Math.floor(obSum('luck') / 100 + Math.random());
    e.t = Math.max(0, e.t - sooner);
    e.m = Math.max(0, e.m - sooner);
    if (Math.floor(Math.random() * (e.t + 1)) === 0){
        let keys = Object.keys(exMajorEvents);
        let msg = exMajorEvents[pick(keys)]();
        messageQueue(msg,'caution',false,['events','major_events']);
        e.t = 999;
    }
    else { e.t--; }
    if (Math.floor(Math.random() * (e.m + 1)) === 0){
        let keys = Object.keys(exMinorEvents);
        if (exPetCount() >= 2){ keys = keys.filter(k => k !== 'stray'); }
        let msg = exMinorEvents[pick(keys)]();
        messageQueue(msg,false,false,['events','minor_events']);
        e.m = 850;
    }
    else { e.m--; }
}

// ------------------------------------------------------------------ init / daily
// this tab owns the save until the game is opened in another one; then it stops here and says so
export function exTabStart(){
    exTabClaim(function(){
        webWorker.s = false;
        if (webWorker.w){ webWorker.w.terminate(); }
        let el = document.createElement('div');
        el.id = 'exTabLost';
        el.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.88);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:1rem;text-align:center';
        el.innerHTML = `<h2 class="has-text-warning" style="font-size:1.5rem">${loc('ex_tab_title')}</h2><p style="max-width:32rem">${loc('ex_tab_desc')}</p><button class="button">${loc('ex_tab_here')}</button>`;
        el.querySelector('button').onclick = function(){ window.location.reload(); };
        document.body.appendChild(el);
    });
}
export function exCoreInit(){
    injectCss();
    weeklyPlanetBack();
    weeklyBadge();
    startFitTabs();
    registerOffline();
    if (!global.settings['exLite']){ global.settings['exLite'] = 'auto'; }
    applyLite(global.settings['exLite'] === 'on');
    sideCurrencies();
    setInterval(sideCurrencies, 1000);     // also before you have a species, when no days pass
    requestAnimationFrame(fpsWatch);
    if (global.race && global.race['ex_tainted_msg']){
        let back = global.race['ex_tainted_msg'] === 2;
        delete global.race['ex_tainted_msg'];
        setTimeout(function(){ messageQueue(loc(back ? 'ex12_trial_back' : 'ex3_trial_voided'),back ? 'success' : 'danger',true,['progress']); }, 1500);
    }
}
let dayCount = 0;
// small status line for Skilled Runs (buildings used, victories)
function skStatus(){
    let el = document.getElementById('exSkStatus');
    let t = skStatusText();
    if (!t){ if (el){ el.remove(); } return; }
    if (!el){
        el = document.createElement('div');
        el.id = 'exSkStatus';
        el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;background:rgba(0,0,0,.75);color:#ffd66b;padding:.25rem .6rem;border-radius:6px;font-size:.85rem;pointer-events:none';
        document.body.appendChild(el);
    }
    el.textContent = t;
}
// sidebar: every permanent currency you hold, as a row of its own under Plasmids, Phage and the others (value: its shop)
const sideRows = { favor: 'gods', spark: 'spark', ichor: 'ichor', curse: 'curse', echo: 'echo', sigils: 'tower', embers: '', shards: 'void', relics: 'altar', marks: 'conquest', scales: 'leviathan' };
function sideText(c){
    let out = '', held = trialHold[c] ? holdValue(c, ex3()[c]) : 0;
    if (held){ out += `<div class="has-text-success">${loc('ex18_side_hold',[loc(c === 'echo' ? 'ex9_hold_all' : `ex3_kind_${trialHold[c].kinds[0]}`,[held])])}</div>`; }
    if (!sideRows[c]){ let b = emberBonus(ex3()[c]); return `<div>${loc('ex18_side_embers',[+b.toFixed(2), +(b / 2).toFixed(2)])}</div>`; }
    return `${out}<div>${loc(`ex3_shop_${sideRows[c]}_desc`)}</div><div class="has-text-caution">${loc('ex18_side_where')}</div>`;
}
function sideCurrencies(){
    let host = $('#resources'), e = global.stats && global.stats.ex3 ? global.stats.ex3 : null;
    if (!e || !host.length){ return; }
    let have = Object.keys(sideRows).filter(c => Math.floor(e[c] || 0) > 0);
    Object.keys(sideRows).forEach(c => { if (!have.includes(c)){ $(`#resEx_${c}`).remove(); } });
    have.forEach(function(c){
        if ($(`#resEx_${c}`).length){ return; }
        host.append(`<div id="resEx_${c}" class="resource"><div><span class="res has-text-special">${loc(`ex3_cur_${c}`)}</span><span class="count"></span></div></div>`);
        popover(`resEx_${c}`, function(){ return $(`<div>${sideText(c)}</div>`); });
    });
    // the game rebuilds its list now and then: keep these rows together at the end
    let last = host.children().slice(host.children().length - have.length).toArray().map(el => el.id);
    if (have.some((c, i) => last[i] !== `resEx_${c}`)){ have.forEach(c => host.append($(`#resEx_${c}`))); }
    have.forEach(function(c){
        let count = $(`#resEx_${c} .count`), text = `${sizeApproximation(Math.floor(e[c]), 3, false, true)}`;
        if (count.text() !== text){ count.text(text); }
    });
}
export function exCoreDaily(){
    skStatus();
    weeklyBadge();
    eventTick();
    obOceanDaily();
    // the decision events of 3.4.0 were removed in 3.6.2
    if (global.race['ex_choice']){ delete global.race['ex_choice']; }
    dayCount++;
    pets().forEach(function(p){ if (p.cool > 0){ p.cool--; } });
    if (global.race['ex_levcool'] > 0){ global.race.ex_levcool--; }
}
