import boyPortrait from '../assets/dialogue/boy.png';
import chessPortrait from '../assets/dialogue/chess-player.png';
import footballPortrait from '../assets/dialogue/football-boy.png';

const SPEAKERS = {
  boy: { name: 'Мальчик', portrait: boyPortrait },
  chess: { name: 'Шахматист', portrait: chessPortrait },
  football: { name: 'Футболист', portrait: footballPortrait },
};

export function dialogueLine({ speaker, text }) {
  const profile = SPEAKERS[speaker];
  const card = document.createElement('div');
  card.className = 'dialogue-line';
  card.dataset.speaker = speaker;
  const portrait = document.createElement('img');
  portrait.className = 'dialogue-portrait';
  portrait.alt = '';
  portrait.src = profile.portrait;
  const copy = document.createElement('div');
  const name = document.createElement('strong');
  name.className = 'dialogue-name';
  name.textContent = profile.name;
  const phrase = document.createElement('p');
  phrase.className = 'dialogue-phrase';
  phrase.textContent = text;
  copy.append(name, phrase);
  card.append(portrait, copy);
  return card;
}

export function animateDialogue(panel, opening) {
  const scale = opening ? '0' : getComputedStyle(panel).scale;
  for (const animation of panel.getAnimations()) animation.cancel();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return panel.animate({ scale: [scale === 'none' ? '1' : scale, opening ? '1' : '0'] }, {
    duration: reduced ? 0 : opening ? 180 : 150,
    easing: opening ? 'ease-out' : 'ease-in',
    fill: 'forwards',
  });
}

export function createDialogue(container, onPrompt = () => {}) {
  let lines = [];
  let index = 0;
  let paused = false;
  let closing = false;
  let timer;
  let animation;

  const isConversation = () => lines.length > 1;

  function syncVisibility() {
    container.hidden = paused || lines.length === 0;
    const needsInput = !paused && !closing && isConversation();
    onPrompt(needsInput ? (index + 1 < lines.length ? 'E · Дальше' : 'E · Закрыть') : '');
  }

  function clear() {
    clearTimeout(timer);
    animation?.cancel();
    animation = undefined;
    lines = [];
    closing = false;
    container.replaceChildren();
    syncVisibility();
  }

  function close() {
    if (container.hidden) {
      clear();
      return;
    }
    closing = true;
    syncVisibility();
    const collapse = animateDialogue(container, false);
    animation = collapse;
    collapse.onfinish = () => {
      if (animation === collapse) clear();
    };
  }

  function render() {
    container.replaceChildren(dialogueLine(lines[index]));
    syncVisibility();
  }

  return {
    clear,
    isConversation,
    show(nextLines) {
      clearTimeout(timer);
      lines = nextLines;
      index = 0;
      closing = false;
      render();
      animation = animateDialogue(container, true);
      if (lines.length === 1) timer = setTimeout(close, 3500);
    },
    advance() {
      if (paused || !isConversation() || closing) return;
      if (index + 1 === lines.length) close();
      else {
        index += 1;
        render();
      }
    },
    setPaused(value) {
      paused = value;
      syncVisibility();
    },
  };
}
