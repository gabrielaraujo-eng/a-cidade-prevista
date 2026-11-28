// Teclado. O toque e o clique são tratados pelos botões e casas do tabuleiro.
const DIRECTIONS = {
  ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0],
  w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0],
};

export function bindKeyboard(router, game) {
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (router.current !== 'game') {
      if (e.key === 'Escape' && router.current !== 'menu') router.back();
      return;
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (game.dialogOpen) return;
    // Botão focado: Espaço e Enter apenas o acionam.
    if ((key === ' ' || key === 'Enter') && e.target.closest('button, summary, a, input, select')) return;

    if (DIRECTIONS[key]) game.direction(...DIRECTIONS[key]);
    else if (e.repeat) return;
    else if (key === ' ') game.wait();
    else if (key === 'Enter') game.commit();
    else if (key === 'q') game.toggleMode('echo');
    else if (key === 'i') game.toggleMode('inspect');
    else if (key === 'r') game.restart();
    else if (key === 'Escape') { if (game.hasSelection) game.cancel(); else game.openPause(); }
    else return;
    e.preventDefault();
  });
}
