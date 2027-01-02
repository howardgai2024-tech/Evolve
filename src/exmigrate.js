// Expansion: save migration. Every change that renames, removes or converts something in the save is a numbered step
// here. A save remembers the last step it ran (global.stats.ex_sv), so old saves are brought up to date once, in order.
// It also makes the game tolerate buildings that no longer exist: they are parked in global.stats.ex_lost and handed
// back untouched if the building ever returns (so loading a code from another version never breaks the game).
import { global } from './vars.js';

export const EX_SAVE_VERSION = 14;

// each step: { v, note, run() }. Steps must be safe to run on a save that already has the change.
const steps = [
    { v: 1, note: 'Grand Hotel project became the Hotel building; Grand Shipyard became the Depot', run(){
        let t = global.tech;
        if (!t){ return; }
        if (t['ex_hotel']){
            if (!global.city['hotel']){ global.city['hotel'] = { count: 0 }; }
            global.city.hotel.count += t['ex_hotel'];
            delete t['ex_hotel'];
        }
        if (t['ex_shipyard']){ t['tp_depot'] = (t['tp_depot'] || 0) + t['ex_shipyard']; delete t['ex_shipyard']; }
    }},
    { v: 2, note: 'Pyramid mazes built before the Pharaoh fix: forget a Pharaoh flag with no cleared tomb', run(){
        let st = global.portal && global.portal['ex_eclipse'];
        if (!st || !st.pyr || !st.pyr.nodes){ return; }
        let beaten = st.pyr.nodes.some(n => n.kind === 'center' && n.cleared);
        if (st.pyr.pharaoh && !beaten && !st.pyr.paid && (st.pyr.level || 1) <= 1){ st.pyr.pharaoh = false; }
    }},
    { v: 3, note: 'Settings added by later versions get defaults', run(){
        let s = global.settings;
        if (!s){ return; }
        if (typeof s['exAnimOff'] !== 'boolean'){ s['exAnimOff'] = false; }
        if (!s.keyMap){ return; }
        if (!s.keyMap.xall){ s.keyMap.xall = 'a'; }
        if (!s.keyMap.showMap){ s.keyMap.showMap = '8'; s.keyMap.showEvents = '9'; }
    }},
    { v: 4, note: 'Skilled Runs tier setting', run(){
        if (global.settings && !(global.settings['exSkillTier'] >= 1)){ global.settings['exSkillTier'] = 1; }
    }},
    { v: 5, note: 'Oblivion grew: runs already inside it keep everything and can use its reset right away', run(){
        if (!global.tech || !(global.tech['oblivion'] >= 1) || !global.race || !global.settings || !global.settings.eden){ return; }
        global.race['ex_obl_old'] = 1;
        global.settings.eden['heart'] = true;
        if (global.tech.oblivion >= 2){ global.settings.eden['wastes'] = true; }
        // whoever had already reached the Heart keeps the whole road open
        if (global.tech.oblivion >= 3){ global.tech['obl_path'] = 5; ['sea','glass','city','stair'].forEach(r => { global.settings.eden[r] = true; }); }
    }},
    { v: 7, note: 'Garden and Oblivion buildings that now use power get an on/off switch, turned on', run(){
        ['seraph_choir','blossom_archive','entropy_siphon'].forEach(function(k){
            let b = global.eden && global.eden[k];
            // older saves carry an unused on: 0
            if (b && b.count > 0 && !b.on){ b.on = b.count; }
        });
    }},
    { v: 8, note: 'Expeditions were removed: soldiers still out on a trip come home', run(){
        let e = global.civic && global.civic['ex_exped'];
        if (!e){ return; }
        let g = global.civic.garrison;
        if (g && Array.isArray(e.trips)){
            let out = e.trips.reduce((sum, t) => sum + (Number(t && t.n) || 0), 0);
            // barracks may have refilled while they were away
            g.workers = Math.max(g.workers, Math.min(g.max, g.workers + out));
        }
        delete global.civic['ex_exped'];
    }},
    { v: 9, note: 'Every reset ends the Trial of the Gods again (3.3.6 carried it into the next run)', run(){
        let kept = global.stats['ex_trial_lock'];
        delete global.stats['ex_trial_lock'];
        if (!kept || !global.race || global.race.species !== 'protoplasm'){ return; }
        ['divine_trial','no_plasmid','weak_mastery','no_trade','no_craft','no_crispr','nerfed','badgenes','slow_growth','weak_army','poor_taxes','dull_minds'].forEach(k => { delete global.race[k]; });
    }},
    { v: 10, note: 'The Soul Sifter moved from the Hell planet to the Hell Dimension and needs research; whoever has some knows it already', run(){
        let b = global.space && global.space['soul_sifter'];
        if (b){
            if (b.count > 0 && global.portal && !global.portal['soul_sifter']){
                global.portal['soul_sifter'] = b;
                if (global.tech){ global.tech['soul_sift'] = 1; }
            }
            delete global.space['soul_sifter'];
        }
        if (global.queue && Array.isArray(global.queue.queue)){
            global.queue.queue = global.queue.queue.filter(q => !q || q.type !== 'soul_sifter');
        }
    }},
    { v: 11, note: 'Pearl Diver Stations need divers now: stations that were running get theirs right away', run(){
        let b = global.space && global.space['pearl_diver'];
        if (b && b.count > 0 && global.civic && !global.civic['pearl_diver']){
            global.civic['pearl_diver'] = { job: 'pearl_diver', display: true, workers: 0, max: 0, impact: 1, assigned: Math.min(b.count, b.on || 0) * (global.race && global.race['high_pop'] ? 10 : 1) };
        }
    }},
    { v: 12, note: 'Kelp Farms got an on/off switch: the ones already built are on', run(){
        let b = global.space && global.space['kelp_farm'];
        if (b){ b.on = b.count || 0; }
    }},
    { v: 13, note: 'Ancient Memory left the Leviathan shop: give the Scales back', run(){
        let s = global.stats['ex3'], up = s && s['up_lev'];
        let n = up ? Math.min(20, Math.floor(Number(up['lv_memory']) || 0)) : 0;
        if (up){ delete up['lv_memory']; }
        for (let i = 0; i < n; i++){ s.scales = (s.scales || 0) + Math.round(9 * 1.6 ** i); }
    }},
    { v: 14, note: 'Beating the Leviathan opens new ocean buildings: also for runs where it is already beaten', run(){
        if (global.race && global.race['ex_lev'] && global.race.ex_lev.won && global.tech){ global.tech['ocean_lev'] = 1; }
    }}
];

export function exMigrate(){
    if (!global.stats){ return; }
    let at = Number(global.stats['ex_sv']) || 0;
    // a save from a NEWER version of this fork keeps its number, so older code never re-runs steps on it
    steps.forEach(function(s){
        if (s.v > at){
            try { s.run(); }
            catch (e){ console.warn(`save migration ${s.v} failed`, e); }
        }
    });
    global.stats['ex_sv'] = Math.max(at, EX_SAVE_VERSION);
}

// Buildings in the save that the game doesn't know are parked, and given back when the game knows them again.
const sections = ['city','space','interstellar','galaxy','portal','tauceti','eden'];
function validKeys(actions, section, extra){
    let keys = new Set();
    let src = section === 'eden' ? extra : actions[section];
    if (!src){ return null; }
    Object.keys(src).forEach(function(k){
        keys.add(k);
        let v = src[k];
        if (v && typeof v === 'object' && !v.id){
            Object.keys(v).forEach(function(k2){ keys.add(k2); });
        }
    });
    return keys;
}
export function exSanitize(actions, edenic){
    if (!global.stats){ return; }
    if (!global.stats['ex_lost'] || typeof global.stats.ex_lost !== 'object'){ global.stats['ex_lost'] = {}; }
    let lost = global.stats.ex_lost;
    sections.forEach(function(sec){
        let sect = global[sec];
        if (!sect || typeof sect !== 'object'){ return; }
        let keys = validKeys(actions, sec, edenic);
        if (!keys || keys.size < 5){ return; }
        // give back anything that is known again
        if (lost[sec]){
            Object.keys(lost[sec]).forEach(function(k){
                if (keys.has(k) && !sect[k]){ sect[k] = lost[sec][k]; delete lost[sec][k]; }
            });
        }
        Object.keys(sect).forEach(function(k){
            let v = sect[k];
            if (keys.has(k) || k.startsWith('ex_') || !v || typeof v !== 'object' || Array.isArray(v)){ return; }
            if (typeof v.count === 'number' && Object.keys(v).every(p => ['count','on','cap','owned'].includes(p) || typeof v[p] === 'number')){
                if (!lost[sec]){ lost[sec] = {}; }
                lost[sec][k] = v;
                delete sect[k];
            }
        });
    });
}
