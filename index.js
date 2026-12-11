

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

let instrument = 'drums';
const drumSetEl = document.getElementById('drum-set');
const keysEl = document.getElementById('keys');
const switchButtons = document.querySelectorAll('#instrument-switch button');

function setInstrument(name) {
    instrument = name;
    drumSetEl.hidden = name !== 'drums';
    keysEl.hidden = name !== 'keys';
    switchButtons.forEach(b => b.classList.toggle('selected', b.dataset.instrument === name));
    if (name !== 'keys') {
        allNotesOff();
    }
}

switchButtons.forEach(b => b.addEventListener('click', () => {
    setInstrument(b.dataset.instrument);
    b.blur(); // so Space/Enter don't re-trigger the button
}));

// handle keyboard
window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
    }
    const key = e.key.toLowerCase();
    if (key === '1') {
        setInstrument('drums');
        return;
    }
    if (key === '2') {
        setInstrument('keys');
        return;
    }
    if (instrument === 'drums') {
        playAudio(keyMap[key]);
    } else if (!e.repeat && pianoKeyDown(key)) {
        e.preventDefault(); // e.g. stop ' from opening Firefox quick find
    }
});

window.addEventListener('keyup', (e) => {
    if (instrument === 'keys') {
        pianoKeyUp(e.key.toLowerCase());
    }
});

// releasing keys while the page isn't focused (e.g. clicking the video) would leave notes stuck on
window.addEventListener('blur', allNotesOff);

// plays audio for mouse click or keyboard after getting button's id.
function playAudio(buttonId) {
    const button = document.getElementById(buttonId);
    
    if (button) {
        let wav = new Audio("wavs/" + buttonId + ".wav");
        wav.play();
        button.classList.add('active');
    }
}

// function removes CSS class active class from buttons once the button finishes transitioning to the new class (dictated by length of transition property in button CSS).
function removeTransition(e) {
    e.target.classList.remove('active');
}

// listen for transitionend on each button to then run removeTransition which will change css class to undo "animated" transition.
const buttons = document.querySelectorAll('#drum-set button');
buttons.forEach(button => button.addEventListener('transitionend', removeTransition));
