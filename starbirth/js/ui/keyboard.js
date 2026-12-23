/**
 * Keyboard shortcuts.
 */
import { isFullscreen, setFullscreen, toggleFullscreen } from './fullscreen.js';
import { erase, paused, setErase, setPause, setTool } from './tools.js';

/** Keyboard shortcuts, by key name. */
const SHORTCUTS = {
  ' ': () => setPause(!paused),
  1: () => setTool('heat'),
  2: () => setTool('gas'),
  3: () => setTool('star'),
  4: () => setTool('hole'),
  x: () => setErase(!erase),
  f: () => toggleFullscreen(),
  escape: () => {
    if (isFullscreen) {
      setFullscreen(false);
    }
  },
};

addEventListener('keydown', (e) => {
  const t = e.target;

  // Leave browser shortcuts alone
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }

  // Typing, not steering
  if (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !/checkbox|range|color/.test(t.type))) {
    return;
  }
  const action = SHORTCUTS[e.key.toLowerCase()];
  if (!action) {
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
  }
  action();
});
