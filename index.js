

let audioContext = new AudioContext();
let buffer;
let source;
async function playSourceNode() {
  const fetchedAudio = await fetch("../wavs/kick.wav")
  buffer = await audioContext.decodeAudioData(await fetchedAudio.arrayBuffer());

  source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);
  source.start(0)
  console.log("setInstrumentReverb called")
}

let test = document.getElementById('test');
test.addEventListener('click', playSourceNode
);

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
            'onReady': onPlayerReady,
            'onStateChange': onPlayerStateChange
          }
        });
      }


      // 4. The API will call this function when the video player is ready.
      function onPlayerReady(event) {
        event.target.playVideo();
      }

      // 5. The API calls this function when the player's state changes.
      //    The function indicates that when playing a video (state=1),
      //    the player should play for six seconds and then stop.
      var done = false;
      function onPlayerStateChange(event) {
        if (event.data == YT.PlayerState.PLAYING && !done) {
          setTimeout(stopVideo, 6000);
          done = true;
        }
      }
      function stopVideo() {
        player.stopVideo();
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

// handle keyboard
window.addEventListener('keydown', (e) => {
    const buttonId = keyMap[e.key];
    playAudio(buttonId);
})

// plays audio for mouse click or keyboard after getting button's id.
function playAudio(buttonId) {
    const button = document.getElementById(buttonId);
    
    if (button) {
        let wav = new Audio("../wavs/"+buttonId+".wav");
        wav.play();
        button.classList.add('active');
    }
}

// function removes CSS class active class from buttons once the button finishes transitioning to the new class (dictated by length of transition property in button CSS).
function removeTransition(e) {
    e.target.classList.remove('active');
}

// listen for transitionend on each button to then run removeTransition which will change css class to undo "animated" transition.
const buttons = document.querySelectorAll('button');
buttons.forEach(button => button.addEventListener('transitionend', removeTransition));
