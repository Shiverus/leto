import { Chess } from 'chess.js';
import { chessResult, chooseChessReply } from './chess-match.js';
import { renderDialogue } from './dialogue.js';

const FILES = 'abcdefgh';
const RANKS = '87654321';
const PIECES = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' };
const PIECE_FRAMES = Object.keys(PIECES);
const RESULTS = { win: 'ВЫ ВЫИГРАЛИ', loss: 'ВЫ ПРОИГРАЛИ', draw: 'НИЧЬЯ' };
const LINES = [
  'Так, посмотрим, что у нас тут.',
  'Хорошо задумал. Дай-ка подумать.',
  'Пешки тоже умеют удивлять.',
  'А ты любишь открывать игру по центру?',
  'Во дворе спешить некуда.',
  'Интересно. Теперь мой ход.',
];
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

function setPiece(element, piece) {
  element.hidden = !piece;
  if (!piece) return;
  element.style.setProperty('--piece-x', `${PIECE_FRAMES.indexOf(piece.type) * 20}%`);
  element.style.setProperty('--piece-y', piece.color === 'w' ? '0%' : '100%');
}

const nextComment = () => 2 + Math.floor(Math.random() * 3);

export function createChessPanel({ onOpenChange, onResult }) {
  const dialog = document.querySelector('#chess');
  const grid = dialog.querySelector('#chess-grid');
  const status = dialog.querySelector('#chess-status');
  const speech = dialog.querySelector('#chess-speech');
  const leave = dialog.querySelector('#chess-leave');
  const result = dialog.querySelector('#chess-result');
  const promotion = dialog.querySelector('#chess-promotion');
  const ghost = dialog.querySelector('#chess-drag');
  const cells = new Map();
  let match;
  let focusSquare = 'e2';
  let press;
  let paused = false;
  let scheduled;
  let timer;

  for (const [row, rank] of [...RANKS].entries()) {
    for (const [col, file] of [...FILES].entries()) {
      const square = `${file}${rank}`;
      const button = document.createElement('button');
      const image = document.createElement('span');
      button.type = 'button';
      button.className = 'chess-square';
      button.dataset.square = square;
      button.toggleAttribute('data-dark', (row + col) % 2 === 1);
      image.className = 'chess-piece';
      image.setAttribute('aria-hidden', 'true');
      button.append(image);
      grid.append(button);
      cells.set(square, { button, image });
    }
  }

  function canMove() {
    return match && !paused && !match.outcome && !match.promotion && match.game.turn() === 'w';
  }

  function render() {
    const { game, selected, lastMove, outcome, comment, notice } = match;
    const legal = selected ? new Set(game.moves({ square: selected, verbose: true }).map(({ to }) => to)) : new Set();
    const check = game.isCheck();
    const turn = game.turn();
    for (const [square, { button, image }] of cells) {
      const piece = game.get(square);
      const label = piece ? `${square}, ${PIECES[piece.type]} (${piece.color === 'w' ? 'белые' : 'чёрные'})` : square;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(square === selected));
      button.tabIndex = square === focusSquare ? 0 : -1;
      button.toggleAttribute('data-draggable', Boolean(canMove() && piece?.color === 'w'));
      button.toggleAttribute('data-occupied', Boolean(piece));
      button.toggleAttribute('data-legal', legal.has(square));
      button.toggleAttribute('data-last', square === lastMove?.from || square === lastMove?.to);
      button.toggleAttribute('data-check', check && piece?.type === 'k' && piece.color === turn);
      setPiece(image, piece);
    }
    grid.inert = Boolean(paused || outcome || match.promotion);
    leave.disabled = Boolean(paused || outcome);
    status.parentElement.hidden = Boolean(outcome);
    promotion.inert = paused;
    promotion.hidden = !match.promotion;
    status.textContent = paused ? 'Пауза' : notice || (turn === 'w' ? 'Ваш ход' : 'Соперник думает…') + (check ? ' · Шах' : '');
    speech.hidden = !comment || Boolean(outcome);
    if (speech.dataset.comment !== comment) {
      renderDialogue(speech, comment ? [{ speaker: 'chess', text: comment }] : []);
      speech.dataset.comment = comment;
    }
    result.hidden = !outcome;
    result.firstElementChild.textContent = RESULTS[outcome] ?? '';
  }

  function focusCell(square) {
    cells.get(focusSquare).button.tabIndex = -1;
    focusSquare = square;
    const { button } = cells.get(square);
    button.tabIndex = 0;
    button.focus({ preventScroll: true });
  }

  function resumeTimer() {
    if (!scheduled || paused || timer !== undefined) return;
    const action = scheduled;
    action.started = performance.now();
    timer = setTimeout(() => {
      timer = undefined;
      scheduled = undefined;
      action.run();
    }, action.remaining);
  }

  function schedule(remaining, run) {
    scheduled = { remaining, run };
    resumeTimer();
  }

  function updateTurn() {
    match.outcome = chessResult(match.game);
    render();
    if (match.outcome) schedule(2000, close);
    else if (match.game.turn() === 'b') {
      const current = match;
      schedule(560, async () => {
        const reply = await chooseChessReply(current.game);
        if (match !== current || !reply) return;
        if (paused) schedule(0, () => play(reply));
        else play(reply);
      });
    }
  }

  function play(move) {
    const played = match.game.move(move);
    match.lastMove = played;
    match.promotion = null;
    match.selected = null;
    match.notice = '';
    if (played.color === 'w') {
      match.comment = '';
      match.commentIn -= 1;
      if (match.commentIn === 0) {
        const lines = LINES.filter((line) => line !== match.lastComment);
        match.comment = lines[Math.floor(Math.random() * lines.length)];
        match.lastComment = match.comment;
        match.commentIn = nextComment();
      }
    }
    updateTurn();
  }

  function tryMove(from, to) {
    const moves = match.game.moves({ square: from, verbose: true }).filter((move) => move.to === to);
    if (!moves.length) {
      match.selected = from;
      match.notice = 'Этот ход недоступен';
      render();
    } else if (moves[0].promotion) {
      match.promotion = moves;
      render();
      promotion.querySelector('button').focus();
    } else play(moves[0]);
  }

  function chooseSquare(square) {
    if (!canMove()) return;
    const piece = match.game.get(square);
    if (piece?.color === 'w') {
      match.selected = match.selected === square ? null : square;
      match.notice = '';
      render();
    } else if (match.selected) tryMove(match.selected, square);
  }

  function cancelPress() {
    if (press) cells.get(press.from).button.removeAttribute('data-dragging');
    press = undefined;
    ghost.hidden = true;
  }

  function open(fen) {
    if (dialog.open) return;
    match = { game: new Chess(fen), selected: null, comment: '', commentIn: nextComment(), notice: '' };
    focusSquare = 'e2';
    updateTurn();
    dialog.showModal();
    onOpenChange(true);
    if (!match.outcome) focusCell(focusSquare);
  }

  function close() {
    if (!match) return;
    const { outcome } = match;
    clearTimeout(timer);
    timer = undefined;
    scheduled = undefined;
    match = undefined;
    cancelPress();
    if (dialog.open) dialog.close();
    onOpenChange(false);
    if (outcome) onResult(outcome);
  }

  function setPaused(value) {
    if (paused === value) return;
    paused = value;
    if (paused) {
      cancelPress();
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
        scheduled.remaining = Math.max(0, scheduled.remaining - (performance.now() - scheduled.started));
      }
    } else resumeTimer();
    if (match) render();
  }

  grid.addEventListener('pointerdown', (event) => {
    const square = event.target.closest('[data-square]')?.dataset.square;
    if (!square || !event.isPrimary || event.button !== 0 || !canMove()) return;
    press = { id: event.pointerId, from: square, x: event.clientX, y: event.clientY, piece: match.game.get(square), dragging: false };
    grid.setPointerCapture(event.pointerId);
    focusCell(square);
    event.preventDefault();
  });

  grid.addEventListener('pointermove', (event) => {
    if (press?.id !== event.pointerId || press.piece?.color !== 'w') return;
    if (!press.dragging && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) {
      press.dragging = true;
      match.selected = press.from;
      match.notice = '';
      render();
      const { button, image } = cells.get(press.from);
      button.setAttribute('data-dragging', '');
      ghost.style.setProperty('--piece-size', `${image.offsetWidth}px`);
      setPiece(ghost, press.piece);
    }
    if (press.dragging) {
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
    }
  });

  grid.addEventListener('pointerup', (event) => {
    if (press?.id !== event.pointerId) return;
    const { from, dragging } = press;
    const square = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]')?.dataset.square;
    cancelPress();
    if (!square || !canMove()) return;
    if (dragging && square !== from) {
      focusCell(square);
      tryMove(from, square);
    } else if (!dragging && square === from) chooseSquare(square);
  });

  for (const type of ['lostpointercapture', 'pointercancel']) {
    grid.addEventListener(type, (event) => {
      if (press?.id === event.pointerId) cancelPress();
    });
  }
  grid.addEventListener('click', (event) => {
    // Pointer input is handled above. The native click still serves keyboard and assistive input.
    const square = event.target.closest('[data-square]')?.dataset.square;
    if (event.detail === 0 && square) chooseSquare(square);
  });
  grid.addEventListener('keydown', (event) => {
    const step = ARROWS[event.key];
    if (!step) return;
    const file = Math.max(0, Math.min(7, FILES.indexOf(focusSquare[0]) + step[0]));
    const rank = Math.max(0, Math.min(7, RANKS.indexOf(focusSquare[1]) + step[1]));
    event.preventDefault();
    focusCell(FILES[file] + RANKS[rank]);
  });

  promotion.addEventListener('click', (event) => {
    const type = event.target.closest('[data-promotion]')?.dataset.promotion;
    const move = match?.promotion?.find((candidate) => candidate.promotion === type);
    if (!paused && move) {
      play(move);
      if (!match.outcome) focusCell(move.to);
    }
  });
  leave.addEventListener('click', close);
  dialog.addEventListener('close', () => {
    if (!dialog.open) close();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!match || match.outcome || paused) return;
    if (match.promotion) {
      match.promotion = null;
      render();
      focusCell(focusSquare);
    } else close();
  });

  return { open, setPaused, isOpen: () => dialog.open };
}
