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

div.addEventListener('click', (event) => {
    let button = event.target.closest('button');
    setClass(button);
    if (!button) {
        return;
    }
    let wav = new Audio("../wavs/"+button.id+".wav")
    wav.play();
    setClass(button);

});

window.onkeydown = function(event) {
    const buttonId = keyMap[event.key.toLowerCase()];
    if(buttonId) {
        setClass(buttonId);
        let wav = new Audio("../wavs/"+buttonId+".wav")
        wav.play();
        setClass(buttonId);
    }
}
    
function setClass(button) {
    if(!button) {
        return;
    }
    else if(typeof(button) === "string") {
        button = document.getElementById(button);
    }

    if (!button.classList.contains('active')) {
        button.classList.add('active');
    }
    else {
        setTimeout(() => {
            button.classList.remove('active');
        }, 100)
    }
}

