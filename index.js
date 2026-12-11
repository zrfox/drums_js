

var player;
function onYouTubeIframeAPIReady() {
        console.log("YouTube API is ready!");

  player = new YT.Player('player', {
          height: '390',
          width: '640',
          videoId: 'kyEw4M30YI0',
          playerVars: {
            'playsinline': 1
          },
          events: {
            'onReady': onPlayerReady
          }
        });
      }


      // The API will call this function when the video player is ready.
      function onPlayerReady(event) {
        event.target.playVideo();
      }




const keyMap = {
    'f': 'kick',
    'j': 'snare',
    'a': 'crash-1',
    's': 'crash-2',
    'h': 'hi-hat-closed',
    'g': 'hi-hat-open',
    'd': 'shaker',
    'k': 'cowbell',
    'l': 'ride',
    ';': 'block',
    'r': 'tom-high',
    't': 'tom-mid',
    'y': 'tom-low',
    'u': 'tom-floor',
};

// get #drum-set div for listening to mouse click events
const div = document.getElementById('drum-set');

// handle mouse clicking button
div.addEventListener('click', (e) => {
    let button = e.target.closest('button');
    if (!button) {
        return;
    }
    playAudio(button.id);
});

// ---------- instrument switching ----------

const INSTRUMENTS = ['drums', 'keys', 'guitar'];
let instrument = 'drums';
const instrumentEls = {
    drums: document.getElementById('drum-set'),
    keys: document.getElementById('keys'),
    guitar: document.getElementById('guitar'),
};
const switchButtons = document.querySelectorAll('#instrument-switch button');

function setInstrument(name) {
    instrument = name;
    INSTRUMENTS.forEach(n => instrumentEls[n].hidden = n !== name);
    switchButtons.forEach(b => b.classList.toggle('selected', b.dataset.instrument === name));
    allNotesOff();
    guitarReset();
}

switchButtons.forEach(b => b.addEventListener('click', () => setInstrument(b.dataset.instrument)));

// don't leave clicked buttons focused, or Space (used to strum) would press them again
document.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button) {
        button.blur();
    }
});

// handle keyboard
window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
    }
    // the guitar goes first: in lead mode the number row is a string
    if (instrument === 'guitar' && guitarKeyDown(e)) {
        e.preventDefault(); // stop Space scrolling, Tab moving focus, etc.
        return;
    }
    if (e.code === 'Backquote') {
        setInstrument(INSTRUMENTS[(INSTRUMENTS.indexOf(instrument) + 1) % INSTRUMENTS.length]);
        return;
    }
    const number = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (number >= 0) {
        setInstrument(INSTRUMENTS[number]);
        return;
    }
    const key = e.key.toLowerCase();
    if (instrument === 'drums') {
        playAudio(keyMap[key]);
    } else if (instrument === 'keys' && !e.repeat && pianoKeyDown(key)) {
        e.preventDefault(); // e.g. stop ' from opening Firefox quick find
    }
});

window.addEventListener('keyup', (e) => {
    if (instrument === 'keys') {
        pianoKeyUp(e.key.toLowerCase());
    } else if (instrument === 'guitar') {
        guitarKeyUp(e);
    }
});

// releasing keys while the page isn't focused (e.g. clicking the video) would leave notes stuck on
window.addEventListener('blur', () => {
    allNotesOff();
    guitarReset();
});

// plays audio for mouse click or keyboard after getting button's id.
function playAudio(buttonId) {
    const button = document.getElementById(buttonId);
    
    if (button) {
        if (button.classList.contains('tom')) {
            playTom(buttonId);
        } else {
            let wav = new Audio("wavs/" + buttonId + ".wav");
            wav.play();
        }
        button.classList.add('active');
    }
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
    const ctx = getAudioContext(); // shared with the piano (piano.js)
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

// function removes CSS class active class from buttons once the button finishes transitioning to the new class (dictated by length of transition property in button CSS).
function removeTransition(e) {
    e.target.classList.remove('active');
}

// listen for transitionend on each button to then run removeTransition which will change css class to undo "animated" transition.
const buttons = document.querySelectorAll('#drum-set button');
buttons.forEach(button => button.addEventListener('transitionend', removeTransition));
