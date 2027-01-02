import { global, save } from './vars.js';

let strings;
// names the player chose in the Name Editor (exnames.js): {key: text}, kept in this browser only and put on top of everything
export const ownStoreKey = 'evolve-own-names';
let originals = {};
let trace = false;
// plain text only: no tags, quotes that end an attribute, or template code
export function ownClean(text){
    return String(text).replace(/[<>]/g, '').replace(/"/g, '\u201d').replace(/\{\{|\}\}/g, '').replace(/[\r\n\t]+/g, ' ').trim();
}
export function ownText(){
    let out = {};
    try {
        let data = JSON.parse(save.getItem(ownStoreKey) || '{}');
        Object.keys(data || {}).forEach(function(k){ if (typeof data[k] === 'string' && ownClean(data[k])){ out[k] = ownClean(data[k]); } });
    } catch (e){}
    return out;
}
// The save as text for a save code, without your own names. They can only get into it through the labels of queued things,
// job and resource names, and the message log.
export function ownScrub(state){
    let text = JSON.stringify(state), own = Object.keys(originals).map(k => [strings[k], originals[k]]);
    if (!own.length){ return text; }
    let copy = JSON.parse(text);
    own.sort((a, b) => b[0].length - a[0].length);
    ['queue','r_queue'].forEach(function(q){
        if (!copy[q] || !Array.isArray(copy[q].queue)){ return; }
        copy[q].queue.forEach(function(item){
            let hit = typeof item.label === 'string' && own.find(o => item.label === o[0]) || own.find(o => String(item.label).includes(o[0]));
            if (hit){ item.label = item.label.split(hit[0]).join(hit[1]); }
        });
    });
    if (copy.queue){ copy.queue.rename = true; }
    ['civic','resource'].forEach(function(part){
        Object.keys(copy[part] || {}).forEach(function(k){
            let item = copy[part][k], hit = item && typeof item === 'object' && own.find(o => item.name === o[0]);
            if (hit){ item.name = hit[1]; }
        });
    });
    Object.keys(copy.lastMsg || {}).forEach(function(tag){
        if (Array.isArray(copy.lastMsg[tag])){ copy.lastMsg[tag] = copy.lastMsg[tag].filter(msg => !own.some(o => String(msg && msg.m).includes(o[0]))); }
    });
    return JSON.stringify(copy);
}
// every text in the game: what it says now, and what it says without your own names
export function locEntries(){
    return Object.keys(strings).filter(k => typeof strings[k] === 'string').map(k => ({ key: k, now: strings[k], original: k in originals ? originals[k] : strings[k] }));
}
// runs fn and tells which texts it used
export function locTrace(fn){
    trace = [];
    try { let value = fn(); return { value: value, keys: trace }; }
    finally { trace = false; }
}

getString(global.settings.locale);

export function loc(key, variables) {
    let string = strings[key];
    if (!string) {
        if (global.settings.expose){
            console.error(`string ${key} not found`);
            console.log(strings);
        }
        return key;
    }
    if (trace){ trace.push({ key: key, text: string }); }
    if (variables) {
        if(variables instanceof Array) {
            for (let i = 0; i < variables.length; i++){
                let re = new RegExp(`%${i}(?!\\d)`, "g");
                if(!re.exec(string)){
                    if (global.settings.expose){
                        console.error(`"%${i}" was not found in the string "${key}" to be replace by "${variables[i]}"`);
                    }
                    continue;
                }
                string = string.replace(re, variables[i]);
            }
            let re = new RegExp("%\\d+(?!\\d)", 'g');
            const results = string.match(re);
            if(results && global.settings.expose){
                console.error(`${results} was found in the string, but there is no variables to make the replacement`);
            }
        }
        else {
            if (global.settings.expose){
                console.error('"variables" need be a instance of "Array"');
            }
        }
    }
    return string;
}

function getString(locale) {
    $.ajaxSetup({ async: false });

    let defaultString;
    // the version is part of the address, so a browser can never pair new game code with an older saved copy of the texts
    const ver = `?v=${global.version}`;
    $.getJSON(`strings/strings.json${ver}`, (data) => { defaultString = data; });

    if (locale != "en-US"){
        let localeString;
        try {
            $.getJSON(`strings/strings.${locale}.json${ver}`, (data) => { localeString = data; })
        }
        catch (e) {
            console.error(e,e.stack);
        }
        const defSize = defaultString.length;

        if (localeString) {
            Object.assign(defaultString, localeString);
        }

        if(defaultString.length != defSize && global.settings.expose){
            console.error(`string.${locale}.json has extra keys.`);
        }
    }
    let string_pack = save.getItem('string_pack') || false;
    if (string_pack && global.settings.sPackOn){
        let themeString;
        try {
            themeString = JSON.parse(LZString.decompressFromUTF16(string_pack));
        }
        catch (e) {
            console.error(e,e.stack);
        }
        const defSize = defaultString.length;
        
        if (themeString) {
            Object.assign(defaultString, themeString);
        }
        
        if (defaultString.length != defSize && global.settings.expose){
            console.error(`string pack has extra keys.`);
        }
    }

    $.ajaxSetup({ async: true });
    let own = ownText();
    Object.keys(own).forEach(function(k){
        if (typeof defaultString[k] === 'string'){ originals[k] = defaultString[k]; defaultString[k] = own[k]; }
    });
    strings = defaultString;
}

export const locales = {
    'en-US': 'English (US)',
    'es-ES': 'Spanish (ESP)',
    'pt-BR': 'Português (BR)',
    'de-DE': 'Deutsch',
    'it-IT': 'Italiano',
    'ru-RU': 'Русский',
    'cs-CZ': 'Čeština',
    'pl-PL': 'Polski',
    'zh-CN': '简体中文',
    'zh-TW': '繁體中文',
    'ko-KR': '한국어',
    'im-PL': 'Igpay-Atinlay',
    'ja-JP': '日本語' 
};
