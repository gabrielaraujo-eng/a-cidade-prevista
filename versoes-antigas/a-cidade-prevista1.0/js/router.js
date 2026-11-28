// Troca de telas com histórico, para que as telas auxiliares voltem à origem.
export function createRouter(screens, root) {
  const history = [];
  let current = null;

  function show(entry, focus = true) {
    current = entry;
    const section = root.querySelector(`[data-screen="${entry.name === 'game' ? 'game' : 'panel'}"]`);
    for (const s of root.querySelectorAll('[data-screen]')) s.hidden = s !== section;
    screens[entry.name](section, entry.params);
    if (focus) section.querySelector('[data-autofocus]')?.focus();
    window.scrollTo(0, 0);
  }

  return {
    go(name, params = {}) {
      if (current) history.push(current);
      show({ name, params });
    },
    reset(name, params = {}) {
      history.length = 0;
      show({ name, params });
    },
    back() {
      const previous = history.pop() || { name: 'menu', params: {} };
      show(previous);
    },
    refresh() { show(current, false); },
    get current() { return current?.name; },
  };
}
