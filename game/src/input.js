// Lanternwing Post — input: keyboard for flying, mouse for menus.
// Keys are read as a held set; the game polls them once per step, so a
// held key steers smoothly and a tapped key still registers.

const KEYMAP = {
  ArrowUp: 'pitchUp', KeyW: 'pitchUp',
  ArrowDown: 'pitchDown', KeyS: 'pitchDown',
  ArrowLeft: 'bankLeft', KeyA: 'bankLeft',
  ArrowRight: 'bankRight', KeyD: 'bankRight',
  ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
  ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
  Space: 'drop', Enter: 'confirm', KeyP: 'pause', KeyM: 'mute',
  Escape: 'back',
};

export function createInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, down: false },
    attach(canvas) {
      window.addEventListener('keydown', (event) => {
        if (KEYMAP[event.code]) {
          event.preventDefault();
          if (!event.repeat) this.pressed.add(KEYMAP[event.code]);
          this.held.add(KEYMAP[event.code]);
        }
      });
      window.addEventListener('keyup', (event) => {
        if (KEYMAP[event.code]) this.held.delete(KEYMAP[event.code]);
      });
      const track = (event) => {
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
        this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
      };
      canvas.addEventListener('mousemove', track);
      canvas.addEventListener('mousedown', (event) => {
        track(event);
        this.mouse.down = true;
        this.mouse.clicked = true;
      });
      window.addEventListener('mouseup', () => { this.mouse.down = false; });
    },
    /** The flight axes for one step, each in [-1, 1], plus a drop tap. */
    flightAxes() {
      const pitch = (this.held.has('pitchUp') ? 1 : 0) - (this.held.has('pitchDown') ? 1 : 0);
      const bank = (this.held.has('bankRight') ? 1 : 0) - (this.held.has('bankLeft') ? 1 : 0);
      const throttle = (this.held.has('throttleUp') ? 1 : 0) - (this.held.has('throttleDown') ? 1 : 0);
      const drop = this.pressed.has('drop');
      return { throttle, bank, pitch, drop };
    },
    /** True once when the named action key is tapped. */
    tap(name) {
      return this.pressed.has(name);
    },
    /** True when the mouse clicked inside the given rectangle this frame. */
    clickedIn(rect) {
      if (!this.mouse.clicked) return false;
      return this.mouse.x >= rect.x && this.mouse.x <= rect.x + rect.w
        && this.mouse.y >= rect.y && this.mouse.y <= rect.y + rect.h;
    },
    /** True when the mouse hovers the given rectangle. */
    hoverIn(rect) {
      return this.mouse.x >= rect.x && this.mouse.x <= rect.x + rect.w
        && this.mouse.y >= rect.y && this.mouse.y <= rect.y + rect.h;
    },
    /** Clear one-frame taps after the game has read them. */
    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = false;
    },
  };
}
