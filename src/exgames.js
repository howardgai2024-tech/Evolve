// New Year Festival games: Sled Run (steer and dodge), Dragon Dance (a dragon that grows with every lantern) and
// Snowball Fling (pull back, aim and throw). The rules are plain functions, so they can be tested without a screen; gameMount
// draws them. They run on real time, so Time Speed changes nothing.
import { loc } from './locale.js';

// pay: coins for every step points above your best of the day, up to cap points
export const gameDefs = {
    sled:   { w: 360, h: 300, step: 100, pay: 6, cap: 1000 },
    dragon: { w: 360, h: 264, step: 1, pay: 3, cap: 20 },
    fling:  { w: 360, h: 240, step: 1, pay: 10, cap: 6 }
};
export function gamePay(kind, best, score){
    let g = gameDefs[kind], n = v => Math.floor(Math.min(v, g.cap) / g.step);
    return Math.max(0, n(score) - n(best)) * g.pay;
}

// ------------------------------------------------------------------ Sled Run
const sledY = 60, rowGap = 120;
export function sledNew(){ return { over: false, score: 0, x: 180, px: 0, rows: 0, gap: 180, trees: [], next: 300 }; }
export function sledSpeed(s){ return Math.min(330, 150 + s.px / 60); }      // px a second; 10 px is a meter
// aim: where to steer (x), or null to go straight on
export function sledStep(s, dt, aim, rnd = Math.random){
    if (s.over){ return; }
    let v = sledSpeed(s), move = v * dt;
    s.px += move; s.next -= move;
    if (aim !== null){ let d = aim - s.x, most = 260 * dt; s.x = Math.max(14, Math.min(346, s.x + Math.max(-most, Math.min(most, d)))); }
    s.trees.forEach(t => { t.y -= move; });
    s.trees = s.trees.filter(t => t.y > -30);
    // a new row of trees always leaves a gap you can reach from the last one
    while (s.next <= 0){
        let most = 260 * (rowGap / v) * 0.6;
        s.gap = Math.max(40, Math.min(320, s.gap + (rnd() * 2 - 1) * most));
        for (let x = 15; x < 360; x += 47){ let tx = x + rnd() * 16 - 8; if (Math.abs(tx - s.gap) > 42 && rnd() < 0.62){ s.trees.push({ x: tx, y: 330 + s.next, rock: rnd() < 0.25 }); } }
        s.next += rowGap; s.rows++;
    }
    s.score = Math.floor(s.px / 10);
    if (s.trees.some(t => (t.x - s.x) ** 2 + (t.y - sledY) ** 2 < 19 * 19)){ s.over = true; s.why = 'ex12_sled_crash'; }
}

// ------------------------------------------------------------------ Dragon Dance
export const danceW = 15, danceH = 11;
function danceFood(s, rnd){
    let free = [];
    for (let i = 0; i < danceW * danceH; i++){ if (!s.body.some(b => b[1] * danceW + b[0] === i)){ free.push(i); } }
    if (!free.length){ return null; }
    let i = free[Math.floor(rnd() * free.length)];
    return [i % danceW, Math.floor(i / danceW)];
}
export function danceNew(rnd = Math.random){
    let s = { over: false, score: 0, body: [[5,5],[4,5],[3,5]], dir: [1,0], turns: [], wait: 0 };
    s.food = danceFood(s, rnd);
    return s;
}
export function danceTurn(s, d){
    let last = s.turns.length ? s.turns[s.turns.length - 1] : s.dir;
    // no turning straight back, and at most two turns planned ahead
    if (s.turns.length < 2 && d[0] !== last[0] && d[1] !== last[1]){ s.turns.push(d); }
}
export function danceMove(s, rnd = Math.random){
    if (s.over){ return; }
    if (s.turns.length){ s.dir = s.turns.shift(); }
    let head = [s.body[0][0] + s.dir[0], s.body[0][1] + s.dir[1]];
    let eat = s.food && head[0] === s.food[0] && head[1] === s.food[1];
    if (!eat){ s.body.pop(); }
    if (head[0] < 0 || head[1] < 0 || head[0] >= danceW || head[1] >= danceH){ s.over = true; s.why = 'ex12_dragon_wall'; return; }
    if (s.body.some(b => b[0] === head[0] && b[1] === head[1])){ s.over = true; s.why = 'ex12_dragon_tail'; return; }
    s.body.unshift(head);
    if (eat){ s.score++; s.food = danceFood(s, rnd); if (!s.food){ s.over = true; s.why = 'ex12_dragon_full'; } }
}
function danceStep(s, dt){
    s.wait += dt;
    let pace = Math.max(0.095, 0.2 - s.score * 0.004);
    if (s.wait >= pace){ s.wait = Math.min(s.wait - pace, pace / 2); danceMove(s); }
}

// ------------------------------------------------------------------ Snowball Fling
export const flingBalls = 8, flingFrom = [34, 196];
const gravity = 260, flingMax = 380;
export function flingNew(rnd = Math.random){
    let s = { over: false, score: 0, left: flingBalls, t: 0, wind: 0, ball: null, aim: [230, -150], marks: [] };
    // three snowmen on ledges and three paper dragons that float up and down
    for (let i = 0; i < 6; i++){ s.marks.push({ x: 120 + i * 40 + rnd() * 12, y0: i % 2 ? 50 + rnd() * 45 : 130 + rnd() * 65, bob: i % 2 ? 16 : 0, at: rnd() * 6, hit: false }); }
    flingWind(s, rnd);
    return s;
}
function flingWind(s, rnd){ s.wind = Math.round(rnd() * 120 - 60); }
export function flingMarkY(m, t){ return m.y0 + Math.sin(t * 1.6 + m.at) * m.bob; }
export function flingAim(s, vx, vy){
    let p = Math.hypot(vx, vy), k = p > flingMax ? flingMax / p : 1;
    s.aim = [vx * k, vy * k];
}
export function flingThrow(s){
    if (s.over || s.ball || s.left < 1){ return false; }
    s.left--;
    s.ball = { x: flingFrom[0], y: flingFrom[1], vx: s.aim[0], vy: s.aim[1] };
    return true;
}
export function flingStep(s, dt, rnd = Math.random){
    if (s.over){ return; }
    s.t += dt;
    let b = s.ball;
    if (!b){ return; }
    // small steps, so a fast ball can't pass through anything
    for (let i = 0; i < 4 && s.ball; i++){
        let d = dt / 4;
        b.vx += s.wind * d; b.vy += gravity * d; b.x += b.vx * d; b.y += b.vy * d;
        let m = s.marks.find(m => !m.hit && Math.hypot(m.x - b.x, flingMarkY(m, s.t) - b.y) < 21);
        if (m){ m.hit = true; s.score++; }
        if (m || b.y > 222 || b.x > 400 || b.x < -40){ s.ball = null; }
    }
    if (!s.ball){
        if (s.score >= s.marks.length){ s.over = true; s.why = 'ex12_fling_all'; }
        else if (!s.left){ s.over = true; s.why = 'ex12_fling_out'; }
        else { flingWind(s, rnd); }
    }
}

// ------------------------------------------------------------------ drawing
function disc(c, x, y, r, fill){ c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
const draws = {
    sled(c, s){
        c.fillStyle = '#e8f1fb'; c.fillRect(0, 0, 360, 300);
        c.strokeStyle = '#cbdcf0'; c.lineWidth = 2;
        for (let i = 0; i < 9; i++){ let y = 320 - (s.px + i * 41) % 360, x = (i * 83) % 340; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20, y + 4); c.stroke(); }
        c.strokeStyle = '#a9c3e0'; c.beginPath(); c.moveTo(s.x - 5, sledY); c.lineTo(s.x - 5, 0); c.moveTo(s.x + 5, sledY); c.lineTo(s.x + 5, 0); c.stroke();
        s.trees.forEach(function(t){
            if (t.rock){ disc(c, t.x, t.y, 12, '#7d8797'); disc(c, t.x - 3, t.y - 4, 6, '#a8b2c0'); return; }
            c.fillStyle = '#6b4226'; c.fillRect(t.x - 2, t.y + 6, 4, 9);
            ['#1f6b3a','#2c8a4d'].forEach(function(f, i){ c.fillStyle = f; c.beginPath(); c.moveTo(t.x, t.y - 20 + i * 3); c.lineTo(t.x - 13 + i * 4, t.y + 8 - i * 9); c.lineTo(t.x + 13 - i * 4, t.y + 8 - i * 9); c.fill(); });
        });
        c.fillStyle = '#a5281f'; c.fillRect(s.x - 8, sledY - 12, 16, 22); disc(c, s.x, sledY + 10, 8, '#a5281f');
        disc(c, s.x, sledY - 3, 6, '#f1c9a0'); disc(c, s.x, sledY - 6, 5, '#2d4fa3');
    },
    dragon(c, s){
        for (let y = 0; y < danceH; y++){ for (let x = 0; x < danceW; x++){ c.fillStyle = (x + y) % 2 ? '#2a1d4d' : '#241942'; c.fillRect(x * 24, y * 24, 24, 24); } }
        if (s.food){ let x = s.food[0] * 24 + 12, y = s.food[1] * 24 + 12; c.fillStyle = '#ffd66b'; c.fillRect(x - 4, y - 11, 8, 22); disc(c, x, y, 9, '#ff5a3c'); disc(c, x, y, 4, '#ffe08a'); }
        s.body.slice().reverse().forEach(function(b, i, all){
            let head = i === all.length - 1, x = b[0] * 24 + 12, y = b[1] * 24 + 12;
            disc(c, x, y, head ? 12 : 10, head ? '#ffb02e' : (i % 2 ? '#d8342c' : '#f0642f'));
            if (!head){ disc(c, x, y, 4, '#ffd66b'); return; }
            let d = s.dir;
            [1,-1].forEach(function(k){ let ex = x + d[0] * 4 - d[1] * 5 * k, ey = y + d[1] * 4 + d[0] * 5 * k; disc(c, ex, ey, 3.5, '#fff'); disc(c, ex + d[0], ey + d[1], 1.7, '#111'); });
        });
    },
    fling(c, s){
        let g = c.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, '#16204d'); g.addColorStop(1, '#5a6fb0'); c.fillStyle = g; c.fillRect(0, 0, 360, 240);
        for (let i = 0; i < 20; i++){ disc(c, (i * 97) % 360, (i * 31) % 110, 1, '#fff'); }
        c.fillStyle = '#e8f1fb'; c.fillRect(0, 218, 360, 22);
        s.marks.forEach(function(m, i){
            if (m.hit){ return; }
            let y = flingMarkY(m, s.t);
            if (i % 2){
                disc(c, m.x, y, 13, '#d8342c'); disc(c, m.x, y, 8, '#ffb02e'); disc(c, m.x - 4, y - 3, 2, '#111'); disc(c, m.x + 4, y - 3, 2, '#111');
                c.fillStyle = '#ffd66b'; c.fillRect(m.x - 8, y - 17, 3, 7); c.fillRect(m.x + 5, y - 17, 3, 7);
            }
            else {
                c.fillStyle = '#8fa3c9'; c.fillRect(m.x - 15, y + 14, 30, 5);
                disc(c, m.x, y + 5, 10, '#fff'); disc(c, m.x, y - 8, 7, '#fff'); disc(c, m.x - 2, y - 9, 1.3, '#111'); disc(c, m.x + 3, y - 9, 1.3, '#111'); c.fillStyle = '#ff8c2e'; c.fillRect(m.x, y - 7, 6, 2);
            }
        });
        let [x, y] = flingFrom;
        if (!s.ball && !s.over){ for (let i = 1; i < 9; i++){ let t = i * 0.07; disc(c, x + s.aim[0] * t, y + s.aim[1] * t + gravity * t * t / 2, 2.2, 'rgba(255,255,255,.75)'); } }
        c.fillStyle = '#7a4a24'; c.fillRect(x - 12, y + 8, 24, 14);
        if (s.ball){ disc(c, s.ball.x, s.ball.y, 6, '#fff'); } else if (s.left){ disc(c, x, y, 6, '#fff'); }
        // the wind, and the snowballs you have left
        let wx = 180, len = s.wind * 0.6; c.strokeStyle = c.fillStyle = '#ffd66b'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(wx - len / 2, 16); c.lineTo(wx + len / 2, 16); c.stroke();
        if (Math.abs(len) > 2){ let k = Math.sign(len); c.beginPath(); c.moveTo(wx + len / 2 + 8 * k, 16); c.lineTo(wx + len / 2, 10); c.lineTo(wx + len / 2, 22); c.fill(); }
        for (let i = 0; i < s.left; i++){ disc(c, 12 + i * 13, 231, 5, '#a9c3e0'); }
    }
};

// ------------------------------------------------------------------ playing
const keyDirs = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1], a: [-1,0], d: [1,0], w: [0,-1], s: [0,1] };
// api: best(kind) today's best, top(kind) best ever, finish(kind, score) saves it and gives back the coins won
export function gameMount(el, kind, api){
    let def = gameDefs[kind], s = null, last = 0, aim = null, held = {}, pull = null, note = '';
    el.innerHTML = `<canvas width="${def.w * 2}" height="${def.h * 2}" tabindex="0" role="img" aria-label="${loc(`ex12_${kind}_head`)}. ${loc(`ex12_${kind}_how`)}" style="display:block;width:100%;max-width:${def.w}px;border-radius:.4rem"></canvas>
        <div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-top:.3rem"><button class="button is-small is-warning">${loc('ex12_start')}</button><span class="has-text-warning count"></span></div><div class="has-text-advanced msg" role="status"></div>`;
    let cv = el.querySelector('canvas'), c = cv.getContext('2d'), btn = el.querySelector('button'), count = el.querySelector('.count'), msg = el.querySelector('.msg');
    c.scale(2, 2);
    let make = () => kind === 'sled' ? sledNew() : (kind === 'dragon' ? danceNew() : flingNew());
    let shown = make();
    let text = (e, t) => { if (e.textContent !== t){ e.textContent = t; } };
    function draw(){
        draws[kind](c, s || shown);
        btn.disabled = !!s; btn.style.display = s ? 'none' : '';
        text(count, s ? loc(`ex12_${kind}_now`,[s.score]) : loc(`ex12_${kind}_best`,[api.best(kind), api.top(kind)]));
        text(msg, note);
    }
    function end(){
        shown = s; s = null;
        cv.style.touchAction = '';
        let won = api.finish(kind, shown.score);
        note = `${loc(shown.why)} ${loc(`ex12_${kind}_now`,[shown.score])}${won ? ` ${loc('ex3_canes_won__newyear',[won])}` : ''}`;
        draw();
    }
    function frame(t){
        if (!s || !document.body.contains(el)){ s = null; return; }
        // waits for you while the tab is not on screen
        let dt = cv.offsetParent === null ? 0 : Math.min(0.05, Math.max(0, (t - last) / 1000));
        last = t;
        if (dt){
            if (kind === 'sled'){
                if (held.left || held.right){ aim = held.left && held.right ? null : (held.left ? 0 : 360); }
                sledStep(s, dt, aim);
            }
            else if (kind === 'dragon'){ danceStep(s, dt); }
            else { flingStep(s, dt); }
        }
        if (s.over){ end(); return; }
        draw();
        requestAnimationFrame(frame);
    }
    btn.addEventListener('click', function(){
        if (s){ return; }
        s = make(); aim = null; held = {}; pull = null; note = loc(`ex12_${kind}_how`); last = performance.now();
        cv.style.touchAction = 'none';
        cv.focus({ preventScroll: true });
        draw();
        requestAnimationFrame(frame);
    });
    let at = function(e){ let r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * def.w, (e.clientY - r.top) / r.height * def.h]; };
    cv.addEventListener('pointerdown', function(e){
        if (!s || e.button !== 0){ return; }
        let p = at(e);
        try { cv.setPointerCapture(e.pointerId); } catch (x){}
        if (kind === 'sled'){ aim = p[0]; }
        else if (kind === 'fling'){ pull = p; }
        else {
            // click on the side you want to go to
            let dx = p[0] - (s.body[0][0] * 24 + 12), dy = p[1] - (s.body[0][1] * 24 + 12);
            let to = s.turns.length ? s.turns[s.turns.length - 1] : s.dir;
            danceTurn(s, to[0] ? [0, dy < 0 ? -1 : 1] : [dx < 0 ? -1 : 1, 0]);
        }
    });
    cv.addEventListener('pointermove', function(e){
        if (!s){ return; }
        let p = at(e);
        if (kind === 'sled'){ aim = p[0]; }
        else if (pull && !s.ball){ flingAim(s, (pull[0] - p[0]) * 4, (pull[1] - p[1]) * 4); }
    });
    cv.addEventListener('pointerup', function(e){
        if (!s || !pull){ return; }
        let p = at(e), far = Math.hypot(pull[0] - p[0], pull[1] - p[1]);
        pull = null;
        if (far > 8){ flingThrow(s); }
    });
    cv.addEventListener('pointercancel', function(){ pull = null; });
    let key = function(e, down){
        if (!s || e.ctrlKey || e.metaKey || e.altKey){ return; }
        let d = keyDirs[e.key.length === 1 ? e.key.toLowerCase() : e.key];
        if (!d && !(kind === 'fling' && (e.key === ' ' || e.key === 'Enter'))){ return; }
        // these keys play the game: they don't scroll the page or press the game's own shortcuts
        e.preventDefault(); e.stopPropagation();
        if (kind === 'sled'){
            if (d[0]){ held[d[0] < 0 ? 'left' : 'right'] = down; if (!held.left && !held.right){ aim = null; } }
        }
        else if (!down){ return; }
        else if (kind === 'dragon'){ danceTurn(s, d); }
        else if (d){ flingAim(s, Math.max(20, s.aim[0] + d[0] * 10), Math.min(0, s.aim[1] + d[1] * 10)); }
        else if (!e.repeat){ flingThrow(s); }
    };
    cv.addEventListener('keydown', function(e){ key(e, true); });
    cv.addEventListener('keyup', function(e){ key(e, false); });
    cv.addEventListener('blur', function(){ held = {}; });
    draw();
}
