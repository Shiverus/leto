import boyPortrait from '../assets/dialogue/boy.png';
import chessPortrait from '../assets/dialogue/chess-player.png';
import footballPortrait from '../assets/dialogue/football-boy.png';

const SPEAKERS = {
  boy: { name: 'Мальчик', portrait: boyPortrait },
  chess: { name: 'Шахматист', portrait: chessPortrait },
  football: { name: 'Футболист', portrait: footballPortrait },
};

export function renderDialogue(container, lines) {
  const cards = lines.map(({ speaker, text }) => {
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
  });
  container.replaceChildren(...cards);
}
