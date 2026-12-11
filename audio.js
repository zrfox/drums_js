// Shared Web Audio setup used by the piano, toms and guitar.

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
