// Guitar: plucked strings synthesized with the Karplus-Strong algorithm (no sample files).
//
// Modes (Tab cycles):
//   CHORDS  home row picks a chord and strums it down; Space strums down, Shift strums up
//   POWER   rock power chords: Z row = root on the low E string, A row = root on the A string
//   LEAD    single notes: Z row = low E, A row = A, Q row = D, number row = G string
// Left / Right arrows move the capo (CHORDS) or hand position (POWER, LEAD).
// = toggles clean / overdrive. Hold Space (POWER, LEAD) or press \ to palm mute.

const OPEN_STRINGS = [40, 45, 50, 55, 59, 64]; // MIDI notes, low E -> high e
const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
const FRET_COUNT = 15;
const MAX_POSITION = 6;

// frets from low E to high e; -1 = don't play that string
const CHORDS = [
    { code: 'KeyA', name: 'G', frets: [3, 2, 0, 0, 0, 3] },
    { code: 'KeyS', name: 'C', frets: [-1, 3, 2, 0, 1, 0] },
    { code: 'KeyD', name: 'D', frets: [-1, -1, 0, 2, 3, 2] },
    { code: 'KeyF', name: 'Em', frets: [0, 2, 2, 0, 0, 0] },
    { code: 'KeyG', name: 'Am', frets: [-1, 0, 2, 2, 1, 0] },
    { code: 'KeyH', name: 'E', frets: [0, 2, 2, 1, 0, 0] },
    { code: 'KeyJ', name: 'A', frets: [-1, 0, 2, 2, 2, 0] },
    { code: 'KeyK', name: 'F', frets: [1, 3, 3, 2, 1, 1] },
    { code: 'KeyL', name: 'Dm', frets: [-1, -1, 0, 2, 3, 1] },
    { code: 'Semicolon', name: 'Bm', frets: [-1, 2, 4, 4, 3, 2] },
];

// keyboard rows, left to right (e.code values, so Shift doesn't change them)
const ROW_Z = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];
const ROW_A = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'];
const ROW_Q = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'];
const ROW_1 = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];

// string index -> keyboard row
const POWER_ROWS = { 0: ROW_Z, 1: ROW_A };
const LEAD_ROWS = { 0: ROW_Z, 1: ROW_A, 2: ROW_Q, 3: ROW_1 };

const MODES = ['chord', 'power', 'lead'];

let guitarMode = 'chord';
let guitarPosition = 0; // capo fret in CHORDS, hand position in POWER / LEAD
let guitarTone = 'clean';
let palmMuteToggled = false;
let palmMuteHeld = false;
let currentChord = 0;

function codeLabel(code) {
    const names = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';' };
    return names[code] || code.replace('Key', '').replace('Digit', '');
}

// code -> { string, offset } for the current mode's rows
function rowLookup(rows) {
    const lookup = {};
    Object.entries(rows).forEach(([string, codes]) => {
        codes.forEach((code, offset) => {
            lookup[code] = { string: Number(string), offset };
        });
    });
    return lookup;
}
const POWER_LOOKUP = rowLookup(POWER_ROWS);
const LEAD_LOOKUP = rowLookup(LEAD_ROWS);

function isPalmMuted() {
    return palmMuteToggled || palmMuteHeld;
}

// ---------- sound ----------

let guitarInput;
let cleanGain;
let driveGain;

// clean and overdrive paths both always exist; switching tone just changes their volumes
function getGuitarInput() {
    const ctx = getAudioContext();
    if (!guitarInput) {
        guitarInput = ctx.createGain();

        cleanGain = ctx.createGain();
        guitarInput.connect(cleanGain);
        cleanGain.connect(masterGain);

        const preGain = ctx.createGain();
        preGain.gain.value = 6;
        const shaper = ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < curve.length; i++) {
            const x = (i / (curve.length - 1)) * 2 - 1;
            curve[i] = Math.tanh(3 * x);
        }
        shaper.curve = curve;
        shaper.oversample = '4x';
        const tone = ctx.createBiquadFilter(); // tame the fizz like a guitar speaker does
        tone.type = 'lowpass';
        tone.frequency.value = 3800;
        driveGain = ctx.createGain();
        guitarInput.connect(preGain);
        preGain.connect(shaper);
        shaper.connect(tone);
        tone.connect(driveGain);
        driveGain.connect(masterGain);

        applyTone();
    }
    return guitarInput;
}

function applyTone() {
    if (cleanGain) {
        cleanGain.gain.value = guitarTone === 'clean' ? 1 : 0;
        driveGain.gain.value = guitarTone === 'clean' ? 0 : 0.35;
    }
}

// Karplus-Strong: a burst of noise fed through a short delay line that averages
// neighbouring samples. The loop length sets the pitch and the averaging makes it
// decay like a real string. Buffers are cached per pitch.
const pluckCache = new Map();

function pluckBuffer(ctx, frequency, muted) {
    const cacheKey = frequency.toFixed(2) + (muted ? 'm' : '');
    if (pluckCache.has(cacheKey)) {
        return pluckCache.get(cacheKey);
    }
    const sampleRate = ctx.sampleRate;
    const period = Math.floor(sampleRate / frequency);
    const seconds = muted ? 0.35 : 3;
    const decay = muted ? 0.9 : 0.996;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * seconds), sampleRate);
    const data = buffer.getChannelData(0);

    let previous = 0;
    for (let i = 0; i < period; i++) {
        // a softer (smoothed) burst for muted notes gives a duller thud
        const noise = Math.random() * 2 - 1;
        previous = muted ? previous * 0.7 + noise * 0.3 : noise;
        data[i] = previous * 0.5;
    }
    for (let i = period; i < data.length; i++) {
        data[i] = decay * 0.5 * (data[i - period] + data[i - period - 1 >= 0 ? i - period - 1 : 0]);
    }
    // the integer loop length plays slightly flat; playbackRate corrects the pitch
    const result = { buffer, rate: frequency / (sampleRate / (period + 0.5)) };
    pluckCache.set(cacheKey, result);
    return result;
}

// at most one note per string, like a real guitar
const stringVoices = [null, null, null, null, null, null];

function pluck(string, fret, when, level, code) {
    const ctx = getAudioContext();
    const input = getGuitarInput();
    const start = Math.max(when || 0, ctx.currentTime);
    stopString(string, start, 0.01);

    const muted = isPalmMuted();
    const { buffer, rate } = pluckBuffer(ctx, midiToFrequency(OPEN_STRINGS[string] + fret), muted);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = (level || 0.9) * (muted ? 1.4 : 1);
    source.connect(gain);
    gain.connect(input);
    source.start(start);

    const voice = { source, gain, fret, code };
    stringVoices[string] = voice;
    source.onended = () => {
        if (stringVoices[string] === voice) {
            stringVoices[string] = null;
            setStringLit(string, null);
        }
    };
    setStringLit(string, fret);
}

function stopString(string, at, fadeTime) {
    const voice = stringVoices[string];
    if (!voice) {
        return;
    }
    const time = at || audioCtx.currentTime;
    voice.gain.gain.setTargetAtTime(0, time, fadeTime || 0.03);
    voice.source.stop(time + (fadeTime || 0.03) * 8);
    stringVoices[string] = null;
    setStringLit(string, null);
}

function guitarAllOff() {
    for (let s = 0; s < 6; s++) {
        stopString(s);
    }
}

function strum(direction) {
    const ctx = getAudioContext();
    const frets = CHORDS[currentChord].frets;
    const strings = direction === 'down' ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0];
    const gap = isPalmMuted() ? 0.007 : 0.013; // seconds between strings
    let i = 0;
    strings.forEach(s => {
        if (frets[s] < 0) {
            stopString(s); // strings not in the chord are muted by the fretting hand
            return;
        }
        // up strums hit the low strings more lightly
        const level = direction === 'up' && s < 3 ? 0.6 : 0.85;
        pluck(s, frets[s] + guitarPosition, ctx.currentTime + i * gap, level);
        i++;
    });
}

function playPowerChord(string, fret, code) {
    const ctx = getAudioContext();
    // root, fifth, octave
    [[string, fret], [string + 1, fret + 2], [string + 2, fret + 2]].forEach(([s, f], i) => {
        pluck(s, f, ctx.currentTime + i * 0.006, 0.9, code);
    });
}

// ---------- fretboard ----------

const fretboardEl = document.getElementById('fretboard');
const NUT_X = 44;
const FRET_WIDTH = 56;
const STRING_GAP = 26;
const BOARD_TOP = 18;
const BOARD_WIDTH = NUT_X + FRET_COUNT * FRET_WIDTH + 10;
const BOARD_HEIGHT = BOARD_TOP * 2 + STRING_GAP * 5 + 18;

function stringY(string) {
    return BOARD_TOP + (5 - string) * STRING_GAP; // high e on top, like looking down at a guitar
}

function fretCenterX(fret) {
    return fret === 0 ? NUT_X - 20 : NUT_X + (fret - 0.5) * FRET_WIDTH;
}

const litFrets = [null, null, null, null, null, null];

function setStringLit(string, fret) {
    litFrets[string] = fret;
    const dot = document.getElementById('lit-' + string);
    if (!dot) {
        return;
    }
    if (fret === null) {
        dot.classList.remove('on');
    } else {
        dot.setAttribute('cx', fretCenterX(fret));
        dot.classList.add('on');
    }
}

function svg(tag, attrs, text) {
    const attrText = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
    return `<${tag} ${attrText}>${text || ''}</${tag}>`;
}

function renderFretboard() {
    let h = '';
    const boardBottom = stringY(0);
    h += svg('rect', { class: 'wood', x: NUT_X, y: BOARD_TOP - 10, width: FRET_COUNT * FRET_WIDTH, height: STRING_GAP * 5 + 20, rx: 3 });

    // inlay dots
    [3, 5, 7, 9, 15].forEach(f => {
        h += svg('circle', { class: 'inlay', cx: fretCenterX(f), cy: (BOARD_TOP + boardBottom) / 2, r: 6 });
    });
    h += svg('circle', { class: 'inlay', cx: fretCenterX(12), cy: BOARD_TOP + STRING_GAP * 1.5, r: 6 });
    h += svg('circle', { class: 'inlay', cx: fretCenterX(12), cy: BOARD_TOP + STRING_GAP * 3.5, r: 6 });

    // capo
    if (guitarMode === 'chord' && guitarPosition > 0) {
        h += svg('rect', { class: 'capo', x: NUT_X + guitarPosition * FRET_WIDTH - 14, y: BOARD_TOP - 12, width: 10, height: STRING_GAP * 5 + 24, rx: 3 });
    }

    // nut, frets and fret numbers
    h += svg('rect', { class: 'nut', x: NUT_X - 5, y: BOARD_TOP - 10, width: 6, height: STRING_GAP * 5 + 20 });
    for (let f = 1; f <= FRET_COUNT; f++) {
        const x = NUT_X + f * FRET_WIDTH;
        h += svg('line', { class: 'fret', x1: x, y1: BOARD_TOP - 10, x2: x, y2: boardBottom + 10 });
        h += svg('text', { class: 'fret-number', x: fretCenterX(f), y: boardBottom + 28 }, f);
    }

    // strings
    for (let s = 0; s < 6; s++) {
        const y = stringY(s);
        h += svg('line', { class: 'string', x1: NUT_X, y1: y, x2: NUT_X + FRET_COUNT * FRET_WIDTH, y2: y, 'stroke-width': 2.6 - s * 0.35 });
        h += svg('text', { class: 'string-name', x: 8, y: y + 4 }, STRING_NAMES[s]);
    }

    // what the current mode shows: a chord shape or the computer-key labels
    if (guitarMode === 'chord') {
        CHORDS[currentChord].frets.forEach((fret, s) => {
            const y = stringY(s);
            if (fret < 0) {
                h += svg('text', { class: 'muted-string', x: NUT_X - 20, y: y + 5 }, '&#215;');
            } else if (fret === 0) {
                h += svg('circle', { class: 'shape-open', cx: guitarPosition === 0 ? NUT_X - 20 : fretCenterX(guitarPosition), cy: y, r: 8 });
            } else {
                h += svg('circle', { class: 'shape', cx: fretCenterX(fret + guitarPosition), cy: y, r: 10 });
            }
        });
    } else {
        const rows = guitarMode === 'power' ? POWER_ROWS : LEAD_ROWS;
        Object.entries(rows).forEach(([string, codes]) => {
            codes.forEach((code, offset) => {
                const fret = guitarPosition + offset;
                const x = fretCenterX(fret);
                const y = stringY(Number(string));
                h += svg('circle', { class: 'key-dot', cx: x, cy: y, r: 10 });
                h += svg('text', { class: 'key-dot-label', x, y: y + 4 }, codeLabel(code));
            });
        });
    }

    // highlights for strings that are sounding
    for (let s = 0; s < 6; s++) {
        const fret = litFrets[s];
        h += svg('circle', { id: 'lit-' + s, class: 'lit' + (fret === null ? '' : ' on'), cx: fretCenterX(fret || 0), cy: stringY(s), r: 9 });
    }

    // invisible click targets, one per string and fret
    for (let s = 0; s < 6; s++) {
        for (let f = 0; f <= FRET_COUNT; f++) {
            const x = f === 0 ? 0 : NUT_X + (f - 1) * FRET_WIDTH;
            const width = f === 0 ? NUT_X : FRET_WIDTH;
            h += svg('rect', { class: 'hit', x, y: stringY(s) - STRING_GAP / 2, width, height: STRING_GAP, 'data-string': s, 'data-fret': f });
        }
    }

    fretboardEl.innerHTML = `<svg viewBox="0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}" width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}">${h}</svg>`;
}

fretboardEl.addEventListener('pointerdown', (e) => {
    const hit = e.target.closest('.hit');
    if (hit) {
        e.preventDefault();
        pluck(Number(hit.dataset.string), Number(hit.dataset.fret));
    }
});

// ---------- controls ----------

const modeButtons = document.querySelectorAll('#guitar-modes button');
const positionEl = document.getElementById('guitar-position');
const toneButton = document.getElementById('guitar-tone');
const muteButton = document.getElementById('guitar-mute');
const chordsEl = document.getElementById('guitar-chords');
const helpEl = document.getElementById('guitar-help');

const HELP = {
    chord: 'Home row strums a chord &middot; Space strum down &middot; Shift strum up &middot; &larr; &rarr; capo',
    power: 'Z row: root on low E &middot; A row: root on A &middot; hold Space to palm mute &middot; &larr; &rarr; move up the neck',
    lead: 'Rows are strings: Z = low E, A = A, Q = D, 1 = G &middot; hold Space to palm mute &middot; &larr; &rarr; move up the neck &middot; ` switches instrument',
};

function updateGuitarControls() {
    modeButtons.forEach(b => b.classList.toggle('selected', b.dataset.mode === guitarMode));
    positionEl.textContent = (guitarMode === 'chord' ? 'Capo ' : 'Fret ') + guitarPosition;
    toneButton.textContent = guitarTone === 'clean' ? 'CLEAN' : 'OVERDRIVE';
    toneButton.classList.toggle('selected', guitarTone === 'drive');
    muteButton.classList.toggle('selected', isPalmMuted());
    chordsEl.hidden = guitarMode !== 'chord';
    chordsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('selected', i === currentChord));
    helpEl.innerHTML = HELP[guitarMode] + ' &middot; = tone &middot; \\ palm mute &middot; Tab mode';
}

function setGuitarMode(mode) {
    guitarAllOff();
    guitarMode = mode;
    updateGuitarControls();
    renderFretboard();
}

function shiftPosition(delta) {
    const next = Math.min(MAX_POSITION, Math.max(0, guitarPosition + delta));
    if (next !== guitarPosition) {
        guitarAllOff();
        guitarPosition = next;
        updateGuitarControls();
        renderFretboard();
    }
}

function toggleTone() {
    guitarTone = guitarTone === 'clean' ? 'drive' : 'clean';
    applyTone();
    updateGuitarControls();
}

function togglePalmMute() {
    palmMuteToggled = !palmMuteToggled;
    updateGuitarControls();
}

function selectChord(index) {
    currentChord = index;
    updateGuitarControls();
    renderFretboard();
}

chordsEl.innerHTML = CHORDS.map((chord, i) =>
    `<button data-chord="${i}"><span class="chord-key">${codeLabel(chord.code)}</span>${chord.name}</button>`
).join('');
chordsEl.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button) {
        selectChord(Number(button.dataset.chord));
        strum('down');
    }
});
modeButtons.forEach(b => b.addEventListener('click', () => setGuitarMode(b.dataset.mode)));
document.getElementById('pos-down').addEventListener('click', () => shiftPosition(-1));
document.getElementById('pos-up').addEventListener('click', () => shiftPosition(1));
toneButton.addEventListener('click', toggleTone);
muteButton.addEventListener('click', togglePalmMute);

// ---------- keyboard ----------

// Returns true if the key was handled by the guitar.
function guitarKeyDown(e) {
    const code = e.code;
    if (code === 'Tab') {
        if (!e.repeat) {
            setGuitarMode(MODES[(MODES.indexOf(guitarMode) + (e.shiftKey ? 2 : 1)) % 3]);
        }
        return true;
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
        shiftPosition(code === 'ArrowLeft' ? -1 : 1);
        return true;
    }
    if (e.repeat) {
        // swallow held-key repeats for keys the guitar uses
        return code === 'Space' || code in POWER_LOOKUP || code in LEAD_LOOKUP;
    }
    if (code === 'Equal') {
        toggleTone();
        return true;
    }
    if (code === 'Backslash') {
        togglePalmMute();
        return true;
    }

    if (guitarMode === 'chord') {
        const index = CHORDS.findIndex(chord => chord.code === code);
        if (index >= 0) {
            selectChord(index);
            strum('down');
            return true;
        }
        if (code === 'Space') {
            strum('down');
            return true;
        }
        if (code === 'ShiftLeft' || code === 'ShiftRight') {
            strum('up');
            return true;
        }
        return false;
    }

    if (code === 'Space') {
        palmMuteHeld = true;
        updateGuitarControls();
        return true;
    }
    const lookup = guitarMode === 'power' ? POWER_LOOKUP : LEAD_LOOKUP;
    const spot = lookup[code];
    if (!spot) {
        return false;
    }
    const fret = guitarPosition + spot.offset;
    if (guitarMode === 'power') {
        playPowerChord(spot.string, fret, code);
    } else {
        pluck(spot.string, fret, 0, 0.9, code);
    }
    return true;
}

function guitarKeyUp(e) {
    const code = e.code;
    if (code === 'Space' && palmMuteHeld) {
        palmMuteHeld = false;
        updateGuitarControls();
        return;
    }
    if (guitarMode === 'chord') {
        return;
    }
    // letting go of a fretted note stops it, like lifting your finger
    for (let s = 0; s < 6; s++) {
        if (stringVoices[s] && stringVoices[s].code === code) {
            stopString(s, 0, 0.05);
        }
    }
}

function guitarReset() {
    palmMuteHeld = false;
    guitarAllOff();
    updateGuitarControls();
}

// Prepare every note the guitar can play while the page is idle, so the first strum
// of a chord doesn't wait for its notes to be computed. Fret 17 is the highest reachable
// (hand position 6 + key offset 9 + a power chord's fifth).
function precomputeGuitarNotes() {
    const jobs = [];
    for (let midi = OPEN_STRINGS[0]; midi <= OPEN_STRINGS[5] + 17; midi++) {
        jobs.push([midi, false], [midi, true]);
    }
    const idle = window.requestIdleCallback || (callback => setTimeout(callback, 1));
    function work() {
        // a few notes at a time keeps the page responsive while the video loads
        for (let i = 0; i < 4 && jobs.length; i++) {
            const [midi, muted] = jobs.shift();
            pluckBuffer(audioCtx, midiToFrequency(midi), muted);
        }
        if (jobs.length) {
            idle(work);
        }
    }
    idle(work);
}

updateGuitarControls();
renderFretboard();
precomputeGuitarNotes();
