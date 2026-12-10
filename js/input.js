// Mouse, touch and pen share one path through Pointer Events. Keyboard is tracked separately.
export const keys = new Set();
export const pointer = { x: 0, y: 0, type: 'mouse', inside: false };

const PREVENT = ['Space', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export function initInput(canvas, toLogical, h) {
  const at = e => {
    const p = toLogical(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.type = e.pointerType;
    return p;
  };
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    h.down(at(e), e.pointerId);
  });
  canvas.addEventListener('pointermove', e => { pointer.inside = true; h.move(at(e), e.pointerId); });
  const up = e => h.up(at(e), e.pointerId);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { pointer.inside = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // Typing in a text box (Options) is left to the box: no game keys, no blocked Space.
  const typing = e => e.target instanceof HTMLInputElement;
  addEventListener('keydown', e => {
    if (typing(e)) return;
    if (PREVENT.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    h.key(e.code);
  });
  addEventListener('keyup', e => { if (typing(e)) return; keys.delete(e.code); h.keyUp(e.code); });

  // Release every hold when the page loses focus, so the window or a pan never sticks.
  const cancel = () => { keys.clear(); h.cancelAll(); };
  addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
}
