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
    if (e.propertyName !== 'transform') return;
    e.target.classList.remove('active');
}

// listen for transitionend on each button to then run removeTransition which will change css class to undo "animated" transition.
const buttons = document.querySelectorAll('button');
buttons.forEach(button => button.addEventListener('transitionend', removeTransition));


