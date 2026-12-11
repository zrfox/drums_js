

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
        if (keyMap[key]) {
            e.preventDefault(); // Space would otherwise scroll the page
        }
        if (!e.repeat) {
            drumKeyDown(key);
        }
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
