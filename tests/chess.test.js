import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import { chessResult, chooseChessReply } from '../src/game/chess-match.js';
import { yard } from '../src/world/locations.js';
import { findYardObject } from '../src/world/yard-objects.js';

test('the north bench leaves side access for conversation and south access to play', () => {
  const table = yard.props.find(({ id }) => id === 'chess-table');
  const target = (dx, dy) => findYardObject(yard, { x: table.x + dx, y: table.y + dy }, new Set())?.kind;
  assert.equal(target(0, -54), undefined);
  assert.equal(target(-45, -32), 'chess-talk');
  assert.equal(target(45, -32), 'chess-talk');
  assert.equal(target(0, 19), 'chess');
});

test('the local opponent plays legal replies and takes a mate in one', async () => {
  for (const opening of ['e4', 'd4', 'c4', 'Nf3', 'b3', 'a3']) {
    const game = new Chess();
    game.move(opening);
    const reply = await chooseChessReply(game);
    assert.equal(reply.color, 'b');
    assert.ok(game.moves().includes(reply.san));
    game.move(reply);
  }
  const finish = new Chess('8/8/8/8/8/6k1/5q2/7K b - - 0 1');
  finish.move(await chooseChessReply(finish));
  assert.equal(chessResult(finish), 'loss');
});

test('the match distinguishes white mate and draws from a playable check', () => {
  const game = new Chess('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
  game.move('Qf6+');
  assert.ok(game.isCheck());
  assert.equal(chessResult(game), null);
  game.undo();
  game.move('Qg7#');
  assert.equal(chessResult(game), 'win');
  assert.equal(chessResult(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'draw');
});
