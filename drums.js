// Drums: a top-down drum kit, laid out like a real kit seen from the drummer's seat.
// Each piece is drawn in SVG, labelled with its key, and animates in its own way when hit.

// key -> sound. Sounds with a wav file play it; toms are synthesized.
const keyMap = {
    ' ': 'kick',
    'a': 'crash-1',
    's': 'crash-2',
    'g': 'hi-hat-open',
    'h': 'hi-hat-closed',
    'j': 'snare',
    'l': 'ride',
    'r': 'tom-high',
    't': 'tom-mid',
    'y': 'tom-low',
    'u': 'tom-floor',
    // percussion on the bottom row, in the same left-to-right order as on the kit
    'c': 'shaker',
    'b': 'cowbell',
    'n': 'block',
};

// Pieces of the kit, in the 680 x 400 drawing. Later pieces are drawn on top.
const KIT_PIECES = [
    { id: 'crash-1', type: 'cymbal', x: 150, y: 95, r: 62, key: 'A', name: 'CRASH 1' },
    { id: 'crash-2', type: 'cymbal', x: 495, y: 80, r: 54, key: 'S', name: 'CRASH 2' },
    { id: 'ride', type: 'cymbal', x: 605, y: 200, r: 64, key: 'L', name: 'RIDE' },
    { id: 'kick', type: 'kick', x: 340, y: 335, w: 110, h: 80, key: 'SPACE', name: 'KICK' },
    { id: 'tom-high', type: 'drum', x: 290, y: 178, r: 36, key: 'R', name: 'HIGH' },
    { id: 'tom-mid', type: 'drum', x: 388, y: 172, r: 39, key: 'T', name: 'MID' },
    { id: 'tom-low', type: 'drum', x: 470, y: 255, r: 42, key: 'Y', name: 'LOW' },
    { id: 'tom-floor', type: 'drum', x: 548, y: 338, r: 48, key: 'U', name: 'FLOOR' },
    { id: 'snare', type: 'drum', x: 212, y: 285, r: 46, key: 'J', name: 'SNARE' },
    { id: 'hihat', type: 'hihat', x: 92, y: 238, r: 48, key: 'G / H', name: 'HI-HAT' },
    { id: 'cowbell', type: 'small', x: 340, y: 102, w: 52, h: 28, key: 'B', name: 'BELL' },
    { id: 'block', type: 'small', x: 640, y: 305, w: 60, h: 28, key: 'N', name: 'BLOCK' },
    { id: 'shaker', type: 'shaker', x: 58, y: 350, w: 80, h: 28, key: 'C', name: 'SHAKER' },
];

// sound -> piece that shows it
function pieceForSound(soundId) {
    return soundId.startsWith('hi-hat') ? 'hihat' : soundId;
}

// ---------- drawing ----------

const drumSetEl = document.getElementById('drum-set');
let hiHatOpen = false;

function svgEl(tag, attrs, text) {
    const attrText = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
    return `<${tag} ${attrText}>${text || ''}</${tag}>`;
}

function labels(x, y, piece, dark) {
    const cls = dark ? ' dark' : '';
    return svgEl('text', { class: 'piece-key' + cls, x, y: y + 2 }, piece.key) +
        svgEl('text', { class: 'piece-name' + cls, x, y: y + 18 }, piece.name);
}

function drawPiece(piece) {
    const { x, y } = piece;
    let body = '';
    if (piece.type === 'cymbal') {
        body += svgEl('circle', { class: 'cymbal', cx: x, cy: y, r: piece.r });
        body += svgEl('circle', { class: 'cymbal-groove', cx: x, cy: y, r: piece.r * 0.66 });
        body += svgEl('circle', { class: 'cymbal-bell', cx: x, cy: y, r: piece.r * 0.16 });
        body += labels(x, y + piece.r * 0.45, piece, true);
    } else if (piece.type === 'drum') {
        body += svgEl('circle', { class: 'shell', cx: x, cy: y, r: piece.r });
        body += svgEl('circle', { class: 'head', cx: x, cy: y, r: piece.r - 6 });
        body += labels(x, y, piece, true);
    } else if (piece.type === 'kick') {
        const left = x - piece.w / 2;
        const top = y - piece.h / 2;
        body += svgEl('rect', { class: 'beater', x: x - 6, y: top - 16, width: 12, height: 18, rx: 4 });
        body += svgEl('rect', { class: 'shell kick-shell', x: left, y: top, width: piece.w, height: piece.h, rx: 10 });
        body += svgEl('rect', { class: 'head', x: left + 10, y: top + 5, width: piece.w - 20, height: 10, rx: 3 });
        body += labels(x, y + 6, piece, false);
    } else if (piece.type === 'hihat') {
        body += svgEl('circle', { class: 'cymbal', cx: x, cy: y, r: piece.r });
        body += svgEl('g', { class: 'hihat-top' },
            svgEl('circle', { class: 'cymbal hihat-top-cymbal', cx: x, cy: y, r: piece.r }) +
            svgEl('circle', { class: 'cymbal-groove', cx: x, cy: y, r: piece.r * 0.62 }) +
            svgEl('circle', { class: 'cymbal-bell', cx: x, cy: y, r: piece.r * 0.16 }));
        body += labels(x, y + piece.r * 0.45, piece, true);
        body += svgEl('text', { class: 'hihat-state', x, y: y - piece.r - 8 }, 'CLOSED');
    } else {
        const cls = piece.type === 'shaker' ? 'shaker' : 'accessory';
        body += svgEl('rect', { class: cls, x: x - piece.w / 2, y: y - piece.h / 2, width: piece.w, height: piece.h, rx: piece.type === 'shaker' ? 14 : 5 });
        body += svgEl('text', { class: 'piece-small', x, y: y + 4 }, piece.key + '  ' + piece.name);
    }
    return svgEl('g', { class: 'piece ' + piece.type, id: 'piece-' + piece.id, 'data-piece': piece.id }, body);
}

function renderKit() {
    drumSetEl.innerHTML =
        '<svg id="kit" viewBox="0 0 680 400" width="760" height="447">' +
        svgEl('rect', { class: 'rug', x: 4, y: 4, width: 672, height: 392, rx: 16 }) +
        svgEl('g', { id: 'ripples' }) +
        KIT_PIECES.map(drawPiece).join('') +
        '</svg>';
}

// restart a CSS animation even if it is still running from the last hit
function restartAnimation(el, className) {
    el.classList.remove(className);
    void el.getBoundingClientRect();
    el.classList.add(className);
}

function showHit(pieceId) {
    const el = document.getElementById('piece-' + pieceId);
    if (!el) {
        return;
    }
    restartAnimation(el, 'hit');

    // drum heads send out a ripple
    const piece = KIT_PIECES.find(p => p.id === pieceId);
    if (piece.type === 'drum') {
        const ripple = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        ripple.setAttribute('class', 'ripple');
        ripple.setAttribute('cx', piece.x);
        ripple.setAttribute('cy', piece.y);
        ripple.setAttribute('r', piece.r - 6);
        ripple.addEventListener('animationend', () => ripple.remove());
        el.appendChild(ripple);
    }
}

function setHiHatOpen(open) {
    hiHatOpen = open;
    const hihat = document.getElementById('piece-hihat');
    hihat.classList.toggle('open', open);
    hihat.querySelector('.hihat-state').textContent = open ? 'OPEN' : 'CLOSED';
}

// ---------- sound ----------

function playDrum(soundId) {
    if (!soundId) {
        return;
    }
    if (soundId === 'hi-hat-open' || soundId === 'hi-hat-closed') {
        setHiHatOpen(soundId === 'hi-hat-open');
    }
    if (soundId in TOM_PITCHES) {
        playTom(soundId);
    } else {
        playSample(soundId);
    }
    showHit(pieceForSound(soundId));
}

// Toms have no sample files, so they are synthesized: a sine "skin" whose pitch drops
// quickly after the hit, plus a short burst of filtered noise for the stick attack.
const TOM_PITCHES = {
    'tom-high': 200,
    'tom-mid': 155,
    'tom-low': 115,
    'tom-floor': 85,
};

function playTom(tomId) {
    const ctx = getAudioContext(); // shared audio setup (audio.js)
    const now = ctx.currentTime;
    const pitch = TOM_PITCHES[tomId];
    const length = 0.4 + (200 - pitch) / 200; // lower toms ring longer

    const skin = ctx.createOscillator();
    skin.type = 'sine';
    skin.frequency.setValueAtTime(pitch * 1.6, now);
    skin.frequency.exponentialRampToValueAtTime(pitch, now + 0.08);
    skin.frequency.exponentialRampToValueAtTime(pitch * 0.85, now + length);

    const skinGain = ctx.createGain();
    skinGain.gain.setValueAtTime(1.6, now);
    skinGain.gain.exponentialRampToValueAtTime(0.001, now + length);
    skin.connect(skinGain);
    skinGain.connect(masterGain);
    skin.start(now);
    skin.stop(now + length);

    const noiseLength = 0.05;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * noiseLength), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = pitch * 8;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.5, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseLength);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noise.start(now);
}

// ---------- input ----------

// Returns true if the key was handled by the drums.
function drumKeyDown(key) {
    const soundId = keyMap[key];
    if (!soundId) {
        return false;
    }
    playDrum(soundId);
    return true;
}

drumSetEl.addEventListener('pointerdown', (e) => {
    const pieceEl = e.target.closest('.piece');
    if (!pieceEl) {
        return;
    }
    e.preventDefault();
    const pieceId = pieceEl.dataset.piece;
    // clicking the hi-hat plays it in whatever state it's in (G / H change the state)
    playDrum(pieceId === 'hihat' ? (hiHatOpen ? 'hi-hat-open' : 'hi-hat-closed') : pieceId);
});

renderKit();
// decode the drum samples once up front so hits play straight from memory
loadSamples(Object.values(keyMap).filter(soundId => !(soundId in TOM_PITCHES)));
