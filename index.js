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

const div = document.getElementById('drum-set');

div.addEventListener('click', (e) => {
    let button = e.target.closest('button');
    if (!button) {
        return;
    }
    addTransition(button);
    
    removeTransition(button)

});



function addTransition(button) {
    console.log(button);
    let buttonId;
    console.log(typeof(button));
    if (button.type === "keydown") {
        buttonId = keyMap[button.key];


    }
    else {
        buttonId = keyMap[button.dataset.key];

    }
    if (buttonId) {
        let wav = new Audio("../wavs/"+buttonId+".wav")
        wav.play();
    }
}

function removeTransition(button) {
    if (button.propertyName !== 'active') return;
    this.classList.remove('active');
}
    
const keys = document.querySelectorAll('.key');
keys.forEach(key => key.addEventListener('transitionEnd', removeTransition));
window.addEventListener('keydown', addTransition);