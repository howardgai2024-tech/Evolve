// Name Editor (Settings): rename buildings, or any other text, for yourself. The names are kept in this browser only: they
// are left out of save codes and save slots (see ownText and ownScrub in locale.js).
import { global, save, webWorker, exTrialSeal } from './vars.js';
import { loc, locTrace, locEntries, ownText, ownClean, ownStoreKey } from './locale.js';
import { actions } from './actions.js';

const maxLen = 200, maxRows = 60;

// every building as {key, mine}: key is the text it is named by. Names fixed at start-up can't be traced, so those are looked up
function buildingKeys(){
    let out = {}, texts = false;
    let lookup = function(text, type, name){
        if (!texts){
            texts = {};
            locEntries().forEach(function(e){ (texts[e.now] = texts[e.now] || []).push(e.key); });
        }
        let score = k => (k.includes(name) ? 4 : 0) + (k.startsWith(type) ? 2 : 0) + (k.endsWith('_title') ? 1 : 0) - (k.startsWith('tech_') || k.startsWith('wiki') ? 3 : 0);
        return (texts[text] || []).slice().sort((a, b) => score(b) - score(a))[0];
    };
    let add = function(type, name, act){
        if (!act || typeof act !== 'object' || !act.title || !act.id){ return; }
        let key;
        try {
            if (typeof act.title === 'function'){
                let t = locTrace(() => act.title());
                key = t.keys.find(k => t.value === k.text) || t.keys[t.keys.length - 1];
                key = key ? key.key : lookup(t.value, type, name);
            }
            else { key = lookup(act.title, type, name); }
        } catch (e){ return; }
        if (!key){ return; }
        let have = global[type] && global[type][name] ? true : false;
        out[key] = out[key] || have;
    };
    Object.keys(actions.city).forEach(k => add('city', k, actions.city[k]));
    ['space','interstellar','galaxy','portal','tauceti','eden'].forEach(function(type){
        Object.keys(actions[type] || {}).forEach(function(region){
            Object.keys(actions[type][region]).forEach(function(k){ if (k !== 'info'){ add(type, k, actions[type][region][k]); } });
        });
    });
    return out;
}

// keep the names, then refresh so that every part of the game uses them
function store(names){
    if (Object.keys(names).length){ save.setItem(ownStoreKey, JSON.stringify(names)); }
    else { save.removeItem(ownStoreKey); }
    global.queue.rename = true;
    exTrialSeal(global);
    save.setItem('evolved', LZString.compressToUTF16(JSON.stringify(global)));
    if (webWorker.w){ webWorker.w.terminate(); }
    window.location.reload();
}

export function exNamesMount(){
    let root = $('#exNames');
    if (!root.length){ return; }
    root.empty();
    let open = $('<button class="button"></button>').text(loc('ex10_open'));
    let box = $('<div style="display:none;margin-top:.5rem"></div>');
    root.append($('<div class="has-text-warning"></div>').text(loc('ex10_title')), $('<div class="has-text-advanced" style="margin-bottom:.3rem"></div>').text(loc('ex10_desc')), open, box);
    // typing a name must not trigger the game's hotkeys
    box.on('keydown keyup keypress', function(e){ e.stopPropagation(); });
    open.on('click', function(){
        if (!box.children().length){ build(box); }
        box.toggle();
        open.text(loc(box.is(':visible') ? 'ex10_close' : 'ex10_open'));
    });
}

function build(box){
    let names = Object.assign({}, ownText());
    let entries = locEntries(), byKey = {};
    entries.forEach(function(e){ byKey[e.key] = e; });
    let builds = buildingKeys();

    let show = $('<select class="input is-small" style="width:auto;margin-right:.4rem"></select>').attr('aria-label', loc('ex10_show'));
    ['mine','all','text','changed'].forEach(v => show.append($('<option></option>').val(v).text(loc(`ex10_show_${v}`))));
    let find = $('<input class="input is-small exNameFind" style="width:14rem">').attr({ placeholder: loc('ex10_find'), 'aria-label': loc('ex10_find') });
    let list = $('<div class="exNameList vscroll" style="max-height:24rem;overflow-y:auto;margin:.5rem 0"></div>');
    let code = $('<textarea class="textarea exNameCode" spellcheck="false" style="font-family:monospace;min-height:8rem"></textarea>').attr('aria-label', loc('ex10_code'));
    let msg = $('<div class="has-text-danger exNameMsg" role="status" style="min-height:1.4rem"></div>');
    let keep = $('<button class="button exNameSave"></button>').text(loc('ex10_save'));
    let reset = $('<button class="button right exNameReset"></button>').text(loc('ex10_reset'));

    let toCode = function(){ code.val(JSON.stringify(names, null, 2)); };
    let set = function(key, text){
        text = ownClean(text).slice(0, maxLen);
        if (text === '' || text === byKey[key].original){ delete names[key]; }
        else { names[key] = text; }
    };
    let draw = function(){
        let want = find.val().trim().toLowerCase(), mode = show.val();
        let hits = entries.filter(function(e){
            if (mode === 'mine' && !builds[e.key]){ return false; }
            if (mode === 'all' && !(e.key in builds)){ return false; }
            if (mode === 'changed' && !(e.key in names)){ return false; }
            // text with formatting in it can't be changed here
            if (/[<>]/.test(e.original)){ return false; }
            return !want || e.original.toLowerCase().includes(want) || e.key.toLowerCase().includes(want) || (names[e.key] || '').toLowerCase().includes(want);
        });
        list.empty();
        hits.slice(0, maxRows).forEach(function(e){
            let input = $('<input class="input is-small" style="width:14rem">').attr({ maxlength: maxLen, placeholder: e.original, 'aria-label': e.original, 'data-key': e.key }).val(names[e.key] || '');
            input.on('input', function(){ set(e.key, input.val()); toCode(); });
            list.append($('<div style="display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin:.2rem 0"></div>').append($('<span style="width:16rem"></span>').text(e.original).attr('title', e.key), input));
        });
        if (!hits.length){ list.append($('<div class="has-text-advanced"></div>').text(loc('ex10_none'))); }
        if (hits.length > maxRows){ list.append($('<div class="has-text-advanced"></div>').text(loc('ex10_more',[hits.length - maxRows]))); }
    };
    // the code box: {"text key": "your name"}. Returns false (and says why) if it can't be used
    let fromCode = function(){
        let data;
        try { data = JSON.parse(code.val().trim() || '{}'); } catch (e){ msg.text(loc('ex10_bad_code')); return false; }
        if (!data || typeof data !== 'object' || Array.isArray(data)){ msg.text(loc('ex10_bad_code')); return false; }
        let bad = Object.keys(data).find(k => !Object.prototype.hasOwnProperty.call(byKey, k) || typeof data[k] !== 'string' || /[<>]/.test(byKey[k].original));
        if (bad !== undefined){ msg.text(loc('ex10_bad_key',[ownClean(bad).slice(0, 60)])); return false; }
        names = {};
        Object.keys(data).forEach(k => set(k, data[k]));
        msg.text('');
        return true;
    };
    code.on('change', function(){ if (fromCode()){ draw(); } });
    find.on('input', draw);
    show.on('change', draw);
    keep.on('click', function(){ if (fromCode()){ store(names); } });
    reset.on('click', function(){ if (window.confirm(loc('ex10_reset_ask'))){ store({}); } });

    box.append($('<div></div>').append(show, find), list, $('<div class="has-text-warning"></div>').text(loc('ex10_code')), $('<div class="has-text-advanced"></div>').text(loc('ex10_code_desc')), code, msg, $('<div></div>').append(keep, reset));
    toCode();
    draw();
}
