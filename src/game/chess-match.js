export function chessResult(game) {
  if (game.isCheckmate()) return game.turn() === 'b' ? 'win' : 'loss';
  return game.isDraw() ? 'draw' : null;
}

export async function chooseChessReply(game) {
  const legal = game.moves({ verbose: true });
  if (!legal.length) return null;
  const mate = legal.find(({ san }) => san.endsWith('#'));
  if (mate) return mate;

  const fen = game.fen();
  try {
    const { ai } = await import('js-chess-engine');
    // A one-ply search with room for inaccurate choices suits a beginner game.
    const { move } = ai(fen, { level: 1, play: false, randomness: 140 });
    const [[from, to] = []] = Object.entries(move ?? {});
    const legalReply = legal.find((candidate) => candidate.from === from?.toLowerCase()
      && candidate.to === to?.toLowerCase() && (!candidate.promotion || candidate.promotion === 'q'));
    if (legalReply) return legalReply;
  } catch (error) {
    console.warn('Шахматный соперник:', error);
  }
  return legal[Math.floor(Math.random() * legal.length)];
}
