// Piano keyboard: synthesized with the Web Audio API (no sample files needed).
//
// Computer-keyboard layout (like most DAWs):
//   black keys:  W E   T Y U   O P
//   white keys: A S D F G H J K L ; '
// Z / X shift the octave down / up.

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// computer key -> semitones above the C of the current octave
const pianoKeyMap = {
    'a': 0, 'w': 1, 's': 2, 'e': 3, 'd': 4, 'f': 5, 't': 6, 'g': 7,
    'y': 8, 'h': 9, 'u': 10, 'j': 11, 'k': 12, 'o': 13, 'l': 14,
    'p': 15, ';': 16, "'": 17,
};

const MIN_OCTAVE = 1;
const MAX_OCTAVE = 7;
let octave = 4;

// ---------- sound ----------

let audioCtx;
let masterGain;

// Browsers only allow audio after a user gesture, so the context is created on first use.
function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new AudioContext();
        const compressor = audioCtx.createDynamicsCompressor(); // keeps chords from clipping
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.4;
        masterGain.connect(compressor);
        compressor.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

// offset -> { oscillators, gain } for notes currently sounding
const activeNotes = new Map();

function noteOn(offset) {
    if (activeNotes.has(offset)) {
        return;
    }
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const freq = midiToFrequency((octave + 1) * 12 + offset);

    // envelope: fast attack, then a slow natural decay while the key is held
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.6, now + 0.005);
    gain.gain.setTargetAtTime(0, now + 0.005, 0.9);

    // soften the tone, brighter at the start of the note
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 8, 12000), now);
    filter.frequency.setTargetAtTime(freq * 3, now, 0.3);
    filter.connect(gain);
    gain.connect(masterGain);

    // a fundamental plus two quieter harmonics
    const partials = [
        { type: 'triangle', ratio: 1, level: 1 },
        { type: 'sine', ratio: 2.001, level: 0.35 },
        { type: 'sine', ratio: 3, level: 0.12 },
    ];
    const oscillators = partials.map(({ type, ratio, level }) => {
        const osc = ctx.createOscillator();
        const partialGain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq * ratio;
        partialGain.gain.value = level;
        osc.connect(partialGain);
        partialGain.connect(filter);
        osc.start(now);
        return osc;
    });

    activeNotes.set(offset, { oscillators, gain });
    setPianoKeyActive(offset, true);
}

function noteOff(offset) {
    const note = activeNotes.get(offset);
    if (!note) {
        return;
    }
    activeNotes.delete(offset);
    const now = audioCtx.currentTime;
    note.gain.gain.cancelScheduledValues(now);
    note.gain.gain.setValueAtTime(note.gain.gain.value, now);
    note.gain.gain.setTargetAtTime(0, now, 0.08);
    note.oscillators.forEach(osc => osc.stop(now + 0.6));
    setPianoKeyActive(offset, false);
}

function allNotesOff() {
    [...activeNotes.keys()].forEach(noteOff);
}

// ---------- on-screen keyboard ----------

const keyboardEl = document.getElementById('keyboard');
const octaveEl = document.getElementById('octave');

function isBlackKey(offset) {
    return [1, 3, 6, 8, 10].includes(offset % 12);
}

function buildKeyboard() {
    const keyForOffset = Object.fromEntries(
        Object.entries(pianoKeyMap).map(([key, offset]) => [offset, key])
    );
    let lastWhiteKey;
    for (let offset = 0; offset <= 17; offset++) {
        const keyEl = document.createElement('div');
        keyEl.className = 'piano-key ' + (isBlackKey(offset) ? 'black' : 'white');
        keyEl.id = 'piano-key-' + offset;
        keyEl.dataset.offset = offset;
        keyEl.innerHTML =
            '<span class="note-name"></span>' +
            '<span class="key-label">' + keyForOffset[offset].toUpperCase() + '</span>';
        if (isBlackKey(offset)) {
            // black keys sit on the right edge of the white key before them
            lastWhiteKey.appendChild(keyEl);
        } else {
            keyboardEl.appendChild(keyEl);
            lastWhiteKey = keyEl;
        }
    }
    updateNoteNames();
}

function updateNoteNames() {
    octaveEl.textContent = octave;
    keyboardEl.querySelectorAll('.piano-key').forEach(keyEl => {
        const offset = Number(keyEl.dataset.offset);
        const noteOctave = octave + Math.floor(offset / 12);
        keyEl.querySelector('.note-name').textContent = NOTE_NAMES[offset % 12] + noteOctave;
    });
}

function setPianoKeyActive(offset, active) {
    const keyEl = document.getElementById('piano-key-' + offset);
    if (keyEl) {
        keyEl.classList.toggle('active', active);
    }
}

function shiftOctave(delta) {
    const next = Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, octave + delta));
    if (next !== octave) {
        allNotesOff();
        octave = next;
        updateNoteNames();
    }
}

// ---------- input ----------

// Returns true if the key was handled by the piano.
function pianoKeyDown(key) {
    if (key === 'z') {
        shiftOctave(-1);
        return true;
    }
    if (key === 'x') {
        shiftOctave(1);
        return true;
    }
    if (key in pianoKeyMap) {
        noteOn(pianoKeyMap[key]);
        return true;
    }
    return false;
}

function pianoKeyUp(key) {
    if (key in pianoKeyMap) {
        noteOff(pianoKeyMap[key]);
    }
}

// Mouse/touch: press a key to play it, drag across keys to slide between notes.
let pointerDown = false;
let mouseNote = null; // the note the pointer is holding, if any

function keyOffsetFromElement(el) {
    const keyEl = el && el.closest ? el.closest('.piano-key') : null;
    return keyEl ? Number(keyEl.dataset.offset) : null;
}

function releaseMouseNote() {
    if (mouseNote !== null) {
        noteOff(mouseNote);
        mouseNote = null;
    }
}

keyboardEl.addEventListener('pointerdown', (e) => {
    const offset = keyOffsetFromElement(e.target);
    if (offset === null) {
        return;
    }
    e.preventDefault();
    pointerDown = true;
    if (e.target.hasPointerCapture(e.pointerId)) {
        e.target.releasePointerCapture(e.pointerId); // let touch drags reach other keys
    }
    mouseNote = offset;
    noteOn(offset);
});

keyboardEl.addEventListener('pointerover', (e) => {
    const offset = keyOffsetFromElement(e.target);
    if (pointerDown && offset !== null && offset !== keyOffsetFromElement(e.relatedTarget)) {
        releaseMouseNote();
        mouseNote = offset;
        noteOn(offset);
    }
});

keyboardEl.addEventListener('pointerout', (e) => {
    const offset = keyOffsetFromElement(e.target);
    if (pointerDown && offset !== null && offset === mouseNote
            && offset !== keyOffsetFromElement(e.relatedTarget)) {
        releaseMouseNote();
    }
});

window.addEventListener('pointerup', () => {
    pointerDown = false;
    releaseMouseNote();
});

buildKeyboard();
