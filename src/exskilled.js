// Expansion: Skilled Runs. Hard, precise scenarios (Human only, no prestige perks, genes, achievement perks or Trial boosts):
//  - sk_storage:   very little storage (tier 1-5: x0.32 ... x0.16). Finish with Bioseed.
//  - sk_architect: a fixed number of buildings (tier 1-5: 320 ... 200). Finish with MAD.
//  - sk_campaign:  resources come only from combat (Knowledge is the one exception, or nothing could be researched).
//                  Soldiers cannot be trained: they are captured from victories and need garrison space.
//                  Finish Bioseed after enough victories. Loot shrinks with the tier (x1 ... x0.6).
// Tier is chosen in Settings before you start the run and is saved in global.race.sk_tier.
// Only imports vars.js (so every other file can import it safely).
import { global } from './vars.js';

export const skModes = ['sk_storage', 'sk_architect', 'sk_campaign'];
const storageByTier = [0.32, 0.28, 0.24, 0.20, 0.16];
const buildsByTier = [320, 280, 240, 220, 200];
const lootByTier = [1, 0.9, 0.8, 0.7, 0.6];
const winsByTier = [30, 35, 40, 45, 50];

export function skMode(){
    let r = global.race || {};
    for (let i = 0; i < skModes.length; i++){ if (r[skModes[i]]){ return skModes[i]; } }
    return '';
}
export function skActive(){ return skMode() !== ''; }
export function skTier(){
    let t = Math.floor(Number(global.race && global.race['sk_tier']) || Number(global.settings && global.settings['exSkillTier']) || 1);
    return Math.max(1, Math.min(5, t));
}
export function skStorageMult(){ return skMode() === 'sk_storage' ? storageByTier[skTier() - 1] : 1; }
export function skBuildLimit(){ return skMode() === 'sk_architect' ? buildsByTier[skTier() - 1] : Infinity; }
export function skWinsNeeded(){ return winsByTier[skTier() - 1]; }

// remember the chosen tier when the run starts
export function skStart(mode){
    global.race['sk_tier'] = Math.max(1, Math.min(5, Math.floor(Number(global.settings['exSkillTier']) || 1)));
    global.race['sk_builds'] = 0;
    global.race['sk_wins'] = 0;
}

// ---- architect: count every building you pay for
export function skCanBuild(action){
    if (skMode() !== 'sk_architect' || !action || !action.struct){ return true; }
    return (global.race['sk_builds'] || 0) < skBuildLimit();
}
export function skPaid(action){
    if (skMode() === 'sk_architect' && action && action.struct){ global.race['sk_builds'] = (global.race['sk_builds'] || 0) + 1; }
}

// ---- campaign: only combat may raise your stock
const free = ['Knowledge', 'RNA', 'DNA', 'Mana', 'Soul_Gem', 'Supply', 'Slave', 'Infected', 'Authority', 'Cipher', 'Nanite'];
function bal(){
    if (!global.race['sk_bal'] || typeof global.race.sk_bal !== 'object'){ global.race['sk_bal'] = null; }
    return global.race.sk_bal;
}
export function skClamp(){
    if (skMode() !== 'sk_campaign'){ return; }
    let b = bal();
    if (!b){
        // the army arrives with a small stock of supplies
        b = global.race['sk_bal'] = {};
        ['Food', 'Money', 'Lumber', 'Stone'].forEach(function(k){
            if (global.resource[k]){ global.resource[k].amount = Math.max(global.resource[k].amount, 100); }
        });
        Object.keys(global.resource).forEach(function(k){ b[k] = global.resource[k].amount; });
    }
    Object.keys(global.resource).forEach(function(k){
        let r = global.resource[k];
        if (!r || typeof r.amount !== 'number' || k === global.race.species || free.includes(k)){ return; }
        if (b[k] === undefined){ b[k] = r.amount; }
        if (r.amount > b[k]){ r.amount = b[k]; }
        else { b[k] = r.amount; }
    });
}
// run a war campaign; whatever it brings home is kept (scaled by the tier), and the army grows by captured soldiers
export function skCampaign(fn, gov){
    if (skMode() !== 'sk_campaign'){ return fn(gov); }
    skClamp();
    let before = {}, wins = global.stats.attacks;
    Object.keys(global.resource).forEach(function(k){ before[k] = global.resource[k].amount; });
    let soldiersBefore = global.civic.garrison.workers;
    let out = fn(gov);
    let b = bal() || (global.race['sk_bal'] = {});
    let scale = lootByTier[skTier() - 1];
    let gained = false;
    Object.keys(global.resource).forEach(function(k){
        let r = global.resource[k];
        if (typeof r.amount !== 'number' || free.includes(k) || k === global.race.species){ return; }
        let d = r.amount - (before[k] || 0);
        if (d > 0){ r.amount = (before[k] || 0) + d * scale; gained = true; }
        b[k] = r.amount;
    });
    // a victory is when loot came home
    if (gained){
        global.race['sk_wins'] = (global.race['sk_wins'] || 0) + 1;
        let capture = Math.max(1, 7 - skTier());
        global.civic.garrison.workers = Math.min(global.civic.garrison.max, Math.max(soldiersBefore, global.civic.garrison.workers) + capture);
    }
    return out;
}
// no training in a campaign run
export function skNoTraining(){ return skMode() === 'sk_campaign'; }
export function skCampaignDone(){ return skMode() !== 'sk_campaign' || (global.race['sk_wins'] || 0) >= skWinsNeeded(); }

export function skStatusText(){
    let m = skMode();
    if (!m){ return ''; }
    let t = skTier();
    if (m === 'sk_architect'){ return `Skilled: Architect T${t} - buildings ${global.race['sk_builds'] || 0}/${skBuildLimit()}`; }
    if (m === 'sk_storage'){ return `Skilled: Storage T${t} - storage x${skStorageMult()}`; }
    return `Skilled: Campaign T${t} - victories ${global.race['sk_wins'] || 0}/${skWinsNeeded()}`;
}
export function skRecord(type){
    let m = skMode();
    if (!m){ return false; }
    let ok = (m === 'sk_architect' && ['mad','bioseed','cataclysm','blackhole','ascend','descension','apotheosis','extinction','vacuum','terraform','matrix','retired','eden'].includes(type)) ||
             (m === 'sk_storage' && ['bioseed','cataclysm','blackhole','ascend','descension','apotheosis','extinction','vacuum','terraform','matrix','retired','eden'].includes(type)) ||
             (m === 'sk_campaign' && ['bioseed','cataclysm','blackhole','ascend','descension','apotheosis','extinction','vacuum','terraform','matrix','retired','eden'].includes(type) && skCampaignDone());
    if (m === 'sk_architect' && (global.race['sk_builds'] || 0) > skBuildLimit()){ ok = false; }
    if (ok){
        if (!global.stats['ex_skilled'] || typeof global.stats.ex_skilled !== 'object'){ global.stats['ex_skilled'] = {}; }
        global.stats.ex_skilled[m] = Math.max(global.stats.ex_skilled[m] || 0, skTier());
    }
    return ok;
}
