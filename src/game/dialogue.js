import boyPortrait from '../assets/dialogue/boy.png';
import chessPortrait from '../assets/dialogue/chess-player.png';
import footballPortrait from '../assets/dialogue/football-boy.png';

const SPEAKERS = {
  boy: { name: 'Мальчик', portrait: boyPortrait },
  chess: { name: 'Шахматист', portrait: chessPortrait },
  football: { name: 'Футболист', portrait: footballPortrait },
};

function dialogueLine({ speaker, text }) {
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

function animateDialogue(panel, opening) {
  const scale = opening ? '0' : getComputedStyle(panel).scale;
  for (const animation of panel.getAnimations()) animation.cancel();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return panel.animate({ scale: [scale === 'none' ? '1' : scale, opening ? '1' : '0'] }, {
    duration: reduced ? 0 : opening ? 180 : 150,
    easing: opening ? 'ease-out' : 'ease-in',
    fill: 'forwards',
  });
}

export function createDialogue(root, onChange = () => {}) {
  const card = root.querySelector('.dialogue-card');
  const actions = root.querySelector('.dialogue-actions');
  let conversation;
  let paused = false;
  let timer;
  let timerStarted;
  let animation;

  const isConversation = () => Boolean(conversation?.manual);
  const currentLine = () => conversation.lines[conversation.index];

  function syncVisibility() {
    root.hidden = paused || !conversation;
    actions.hidden = !isConversation() || conversation.closing;
    onChange();
  }

  function clear() {
    const onClose = conversation?.onClose;
    clearTimeout(timer);
    timer = undefined;
    animation?.cancel();
    animation = undefined;
    conversation = undefined;
    card.replaceChildren();
    actions.replaceChildren();
    root.removeAttribute('role');
    root.removeAttribute('aria-label');
    syncVisibility();
    onClose?.();
  }

  function close(after) {
    if (!conversation || conversation.closing) return;
    if (paused) {
      clear();
      return;
    }
    conversation.closing = true;
    syncVisibility();
    const collapse = animateDialogue(card, false);
    animation = collapse;
    collapse.onfinish = () => {
      if (animation !== collapse) return;
      clear();
      after?.();
    };
  }

  function resumeTimer() {
    if (paused || !conversation || conversation.manual || conversation.closing || timer !== undefined) return;
    timerStarted = performance.now();
    timer = setTimeout(() => {
      timer = undefined;
      close();
    }, conversation.remaining);
  }

  function advance(index = 0) {
    if (paused || !isConversation() || conversation.closing) return;
    const { choices } = currentLine();
    if (choices) {
      const choice = choices[index];
      if (choice.reply) {
        conversation.lines.splice(conversation.index + 1, 0, choice.reply);
        conversation.index += 1;
        render();
      } else close(choice.action);
    } else if (conversation.index + 1 === conversation.lines.length) close();
    else {
      conversation.index += 1;
      render();
    }
  }

  function actionButton(text, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-keyshortcuts', 'E');
    if (index === undefined) {
      button.dataset.dialogueNext = '';
      button.textContent = `E · ${text}`;
    } else {
      button.dataset.choice = index;
      const shortcut = document.createElement('span');
      shortcut.setAttribute('aria-hidden', 'true');
      shortcut.textContent = 'E · ';
      button.append(shortcut, text);
    }
    button.addEventListener('click', () => advance(index));
    return button;
  }

  function render() {
    const line = currentLine();
    card.replaceChildren(dialogueLine(line));
    if (line.choices) {
      actions.replaceChildren(...line.choices.map(({ label }, index) => actionButton(label, index)));
    } else if (conversation.manual) {
      const last = conversation.index + 1 === conversation.lines.length;
      actions.replaceChildren(actionButton(last ? 'Закрыть' : 'Дальше'));
    }
    syncVisibility();
    if (line.choices && !paused) actions.firstElementChild.focus({ preventScroll: true });
  }

  return {
    clear,
    dismiss: () => close(),
    isConversation,
    show(lines, { title, onClose } = {}) {
      clear();
      if (!lines.length) return;
      conversation = { lines: [...lines], index: 0, manual: lines.length > 1 || lines.some(({ choices }) => choices),
        closing: false, remaining: 3500, onClose };
      if (title) {
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', title);
      }
      render();
      animation = animateDialogue(card, true);
      if (paused) animation.pause();
      resumeTimer();
    },
    handleKey(event) {
      if (paused || !isConversation() || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
      if (event.code === 'KeyE') {
        event.preventDefault();
        const focused = document.activeElement;
        const index = actions.contains(focused) ? Number(focused.dataset.choice ?? 0) : 0;
        if (!event.repeat) advance(index);
        return true;
      }
      if (event.code === 'Escape') {
        const cancel = currentLine().choices?.findIndex((choice) => choice.cancel) ?? -1;
        if (cancel < 0) return false;
        event.preventDefault();
        if (!event.repeat) advance(cancel);
        return true;
      }
      return false;
    },
    setPaused(value) {
      if (paused === value) return;
      paused = value;
      syncVisibility();
      if (paused) {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
          conversation.remaining -= performance.now() - timerStarted;
        }
        if (animation?.playState === 'running') animation.pause();
      } else {
        if (animation?.playState === 'paused') animation.play();
        resumeTimer();
        if (conversation && !conversation.closing && currentLine().choices) actions.firstElementChild.focus({ preventScroll: true });
      }
    },
  };
}
