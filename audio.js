// Shared Web Audio setup used by the drums, piano and guitar.

let audioCtx;
let masterGain;

// The context is created as soon as the page loads so samples can be decoded and guitar
// notes prepared ahead of time. Browsers keep it paused until the first click or key
// press, so getAudioContext() resumes it on use.
function createAudioContext() {
    audioCtx = new AudioContext({ latencyHint: 'interactive' });
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.4;

    // Soft limiter: a gentle curve that leaves normal levels alone and rounds off peaks
    // when lots of notes stack up. Unlike a compressor it has no look-ahead, so it adds
    // no delay.
    const limiter = audioCtx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        const size = Math.abs(x);
        // untouched below 0.6, then eased toward a ceiling of about 0.9
        curve[i] = size <= 0.6 ? x : Math.sign(x) * (0.6 + 0.4 * Math.tanh((size - 0.6) / 0.4));
    }
    limiter.curve = curve;
    masterGain.connect(limiter);
    limiter.connect(audioCtx.destination);
}

function getAudioContext() {
    if (!audioCtx) {
        createAudioContext();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

// ---------- samples ----------

// name -> decoded AudioBuffer, filled in by loadSamples()
const samples = {};

function loadSamples(names) {
    if (!audioCtx) {
        createAudioContext();
    }
    names.forEach(name => {
        fetch('wavs/' + name + '.wav')
            .then(response => response.arrayBuffer())
            .then(data => audioCtx.decodeAudioData(data))
            .then(buffer => { samples[name] = buffer; })
            .catch(() => { /* playSample falls back to an <audio> element */ });
    });
}

function playSample(name) {
    const ctx = getAudioContext();
    const buffer = samples[name];
    if (!buffer) {
        // not loaded (yet), e.g. when the page is opened straight from disk
        new Audio('wavs/' + name + '.wav').play();
        return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 2.5; // the wavs were tuned for full volume, master gain is 0.4
    source.connect(gain);
    gain.connect(masterGain);
    source.start();
}

createAudioContext();
