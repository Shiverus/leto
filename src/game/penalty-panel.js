import { animateDialogue, dialogueLine } from './dialogue.js';
import { PENALTY_SHOTS } from '../world/penalty.js';

function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createPenaltyPanel({ onInviteChange, onDecline, onShoot }) {
  const invite = document.querySelector('#penalty-invite');
  const form = invite.querySelector('form');
  const hud = document.querySelector('#penalty-hud');
  const heroScore = document.querySelector('#penalty-hero-score');
  const rivalScore = document.querySelector('#penalty-rival-score');
  const turn = document.querySelector('#penalty-turn');
  const power = document.querySelector('#penalty-power');
  const shoot = document.querySelector('#penalty-shoot');
  const result = document.querySelector('#penalty-result');
  let start;
  let frame;
  let paused = false;
  let externallyPaused = false;
  let closing = false;

  invite.querySelector('.dialogue').append(dialogueLine({ speaker: 'football',
    text: 'Давай побьём пенальти. У каждого по три удара. Кто наберёт больше очков, тот и победил!' }));

  function finishInvite(choice) {
    if (!start || closing || externallyPaused) return;
    closing = true;
    form.inert = true;
    const collapse = animateDialogue(invite, false);
    collapse.onfinish = () => invite.close(choice);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    finishInvite(event.submitter?.value ?? 'play');
  });
  invite.addEventListener('cancel', (event) => {
    event.preventDefault();
    finishInvite('decline');
  });
  invite.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyE' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    finishInvite(event.target.closest('button[type="submit"]')?.value ?? 'play');
  });
  invite.addEventListener('close', () => {
    if (!start || invite.open) return;
    const accept = start;
    start = undefined;
    closing = false;
    onInviteChange(false);
    if (invite.returnValue === 'play') accept();
    else onDecline();
  });
  shoot.addEventListener('click', onShoot);

  function syncVisibility() {
    hud.hidden = paused || !frame || frame.phase === 'intro' || frame.phase === 'outro';
  }

  return {
    ask(accept) {
      if (start) return;
      start = accept;
      invite.returnValue = '';
      onInviteChange(true);
      invite.showModal();
      animateDialogue(invite, true);
    },
    inviteOpen: () => invite.open,
    setPaused(value, external) {
      paused = value;
      externallyPaused = external;
      form.inert = external || closing;
      syncVisibility();
    },
    show(next) {
      frame = next;
      syncVisibility();
      if (!frame) return;
      const { phase, side, attempt, score, shots, outcome } = frame;
      write(heroScore, String(score.hero));
      write(rivalScore, String(score.rival));
      const subject = side === 'hero' ? 'Твой удар' : 'Удар соперника';
      const last = shots.at(-1);
      let shotResult = '';
      if (phase === 'returning') {
        if (last.hitLock) shotResult = ' · Замок сбит';
        else if (last.overflight) shotResult = ' · Перелёт';
        else shotResult = last.points ? ` · +${last.points}` : ' · Мимо';
      }
      turn.hidden = phase === 'result';
      write(turn, `${subject} ${attempt}/${PENALTY_SHOTS}${shotResult}`);
      shoot.hidden = phase !== 'aim' && phase !== 'power';
      write(shoot, phase === 'aim' ? 'E · Направление' : 'E · Сила удара');
      power.hidden = phase !== 'power';
      if (frame.power !== null) {
        const percent = Math.round(frame.power * 100);
        power.setAttribute('aria-valuenow', String(percent));
        power.style.setProperty('--power', `${percent}%`);
      }
      result.hidden = phase !== 'result';
      if (!result.hidden) {
        const ending = { win: 'ты победил!', loss: 'ты проиграл!', draw: 'ничья!' }[outcome];
        write(result, `Счёт ${score.hero} - ${score.rival}, ${ending}`);
      }
    },
  };
}
