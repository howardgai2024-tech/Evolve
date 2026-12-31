// Auto Research (perk from an Ascension): while the setting is on, the research queue is hidden and every available
// research is bought by itself as soon as it can be paid for, cheapest first.
// Reached only from main.js, so it never changes module start-up order.
import { global } from './vars.js';
import { loc } from './locale.js';
import { messageQueue, timeCheck } from './functions.js';
import { actions, checkTechPath, checkTechRequirements, checkTechQualifications, checkAffordable, gainTech } from './actions.js';

// Never picked automatically: research that ends the run, leads to a reset, or makes you choose between two paths
const playerOnly = [
    'fanaticism','anthropology','study','deify',                                    // theology choices
    'unification2','unite',                                                         // ends foreign affairs (and Banana Republic)
    'exotic_infusion','infusion_check','infusion_confirm','stabilize_blackhole',    // black hole: collapse or stabilize
    'dial_it_to_11','limit_collider',                                               // cataclysm or not
    'demonic_infusion','final_ingredient','purify_essence','outerplane_summon',     // all want the same Demonic Essence
    'bribe_sphinx','dark_bomb',                                                     // skips the riddle / the Demon Lord fight
    'protocol66','protocol66a',                                                     // AI Apocalypse
    'isolation_protocol','focus_cure','vax_strat1','vax_strat2','vax_strat3','vax_strat4'
];

function autoResAllowed(tech){
    let c_action = actions.tech[tech];
    if (playerOnly.includes(tech) || (c_action['no_queue'] && c_action.no_queue())){ return false; }
    // prestige currencies (Plasmids, Phage, Blood Stones...) are only ever spent by the player
    return !Object.keys(c_action.cost || {}).some(res => global.prestige.hasOwnProperty(res));
}

function knowCost(tech){
    let cost = actions.tech[tech].cost;
    return cost && cost['Knowledge'] ? Number(cost.Knowledge()) || 0 : 0;
}

// Buys at most one research per call. Returns true when one is about to be affordable, so automatic gene
// sequencing holds back its Knowledge (the same rule the research queue uses).
export function autoResTick(){
    if (global.race.species === 'protoplasm'){ return false; }
    let list = Object.keys(actions.tech).filter(function(tech){
        let c_action = actions.tech[tech];
        if (global.tech[c_action.grant[0]] && global.tech[c_action.grant[0]] >= c_action.grant[1]){ return false; }
        return checkTechPath(tech) && checkTechRequirements(tech,false) && checkTechQualifications(c_action,tech) && autoResAllowed(tech);
    }).map(tech => ({ t: tech, k: knowCost(tech) })).sort((a, b) => a.k - b.k);

    let soon = false;
    for (let i=0; i<list.length; i++){
        let c_action = actions.tech[list[i].t];
        if (!checkAffordable(c_action,true)){ continue; }
        if (checkAffordable(c_action)){
            if (c_action.action({isQueue: true})){
                let title = typeof c_action.title === 'string' ? c_action.title : c_action.title();
                messageQueue(loc('research_success',[title]),'success',false,['queue','research_queue']);
                gainTech(list[i].t);
                if (c_action['post']){
                    c_action.post();
                }
                return false;
            }
        }
        else if (!soon){
            let time = timeCheck(c_action);
            soon = time >= 0 && time <= 1;
        }
    }
    return soon;
}
