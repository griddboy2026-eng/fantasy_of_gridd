import type { GamepadSettings } from './types';

const GAMEPAD_SETTINGS_KEY = 'gridd_gamepad_settings_v1';

export function defaultGamepadSettings(): GamepadSettings {
  return {
    deadzone: 0.15,
    invertY: false,
  };
}

export function loadGamepadSettings(): GamepadSettings {
  if (typeof window === 'undefined') return defaultGamepadSettings();
  try {
    const raw = window.localStorage.getItem(GAMEPAD_SETTINGS_KEY);
    if (!raw) return defaultGamepadSettings();
    const parsed = JSON.parse(raw) as Partial<GamepadSettings>;
    return {
      deadzone:
        typeof parsed.deadzone === 'number'
          ? Math.min(0.35, Math.max(0.05, parsed.deadzone))
          : 0.15,
      invertY: Boolean(parsed.invertY),
    };
  } catch {
    return defaultGamepadSettings();
  }
}

export function saveGamepadSettings(settings: GamepadSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GAMEPAD_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export interface GamepadFrameState {
  connected: boolean;
  name: string;
  anyInputActive: boolean;
  moveX: number;
  moveZ: number;
  lookX: number;
  lookY: number;
  crossPressed: boolean;
  crossReleased: boolean;
  circlePressed: boolean;
  squarePressed: boolean;
  trianglePressed: boolean;
  l1Held: boolean;
  l1Pressed: boolean;
  l1Released: boolean;
  r1Pressed: boolean;
  r1Released: boolean;
  l2Held: boolean;
  l2Pressed: boolean;
  r2Pressed: boolean;
  sharePressed: boolean;
  optionsPressed: boolean;
  l3Pressed: boolean;
  r3Pressed: boolean;
  dpadUpPressed: boolean;
  dpadDownPressed: boolean;
  dpadLeftPressed: boolean;
  dpadRightPressed: boolean;
}

function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone: number,
): { x: number; y: number } {
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const clamped = Math.min(1, (mag - deadzone) / Math.max(0.01, 1 - deadzone));
  return {
    x: (rawX / mag) * clamped,
    y: (rawY / mag) * clamped,
  };
}

function isBtnDown(pad: Gamepad, idx: number, analogThreshold = 0.35): boolean {
  const btn = pad.buttons[idx];
  if (!btn) return false;
  return btn.pressed || btn.value >= analogThreshold;
}

/**
 * Standard DualShock 4 / DualSense Bluetooth Controller manager using Web Gamepad API.
 * Handles radial stick deadzones, edge-triggered actions, and auto-detect events.
 */
export class DualShockGamepadManager {
  private settings: GamepadSettings;
  private prevButtons = new Array<boolean>(20).fill(false);
  private connectedPadName = '';
  private connectedIndex: number | null = null;
  private onConnectCb?: (name: string) => void;
  private onDisconnectCb?: (name: string) => void;

  private handleConnectedBound: (e: GamepadEvent) => void;
  private handleDisconnectedBound: (e: GamepadEvent) => void;

  constructor(callbacks?: {
    onConnect?: (name: string) => void;
    onDisconnect?: (name: string) => void;
  }) {
    this.settings = loadGamepadSettings();
    this.onConnectCb = callbacks?.onConnect;
    this.onDisconnectCb = callbacks?.onDisconnect;

    this.handleConnectedBound = (e: GamepadEvent) => {
      this.connectedIndex = e.gamepad.index;
      this.connectedPadName = e.gamepad.id || 'Wireless Controller';
      this.prevButtons.fill(false);
      this.onConnectCb?.(this.formatPadLabel(this.connectedPadName));
    };

    this.handleDisconnectedBound = (e: GamepadEvent) => {
      const oldName = this.formatPadLabel(e.gamepad.id || this.connectedPadName || 'Controller');
      if (this.connectedIndex === e.gamepad.index) {
        this.connectedIndex = null;
        this.connectedPadName = '';
      }
      this.prevButtons.fill(false);
      this.onDisconnectCb?.(oldName);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.handleConnectedBound);
      window.addEventListener('gamepaddisconnected', this.handleDisconnectedBound);
      // Detect already-paired gamepads present on boot
      const initialPads = navigator.getGamepads?.() ?? [];
      for (const pad of initialPads) {
        if (pad && pad.connected) {
          this.connectedIndex = pad.index;
          this.connectedPadName = pad.id || 'Wireless Controller';
          break;
        }
      }
    }
  }

  public getSettings(): GamepadSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<GamepadSettings>): GamepadSettings {
    this.settings = {
      deadzone:
        typeof partial.deadzone === 'number'
          ? Math.min(0.35, Math.max(0.05, partial.deadzone))
          : this.settings.deadzone,
      invertY: typeof partial.invertY === 'boolean' ? partial.invertY : this.settings.invertY,
    };
    saveGamepadSettings(this.settings);
    return this.getSettings();
  }

  private formatPadLabel(raw: string): string {
    if (/dualsense|054c.*0ce6/i.test(raw)) return 'DualSense Controller';
    if (/dualshock|wireless controller|054c/i.test(raw)) return 'DualShock Controller';
    return raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || 'Bluetooth Controller';
  }

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (this.connectedIndex !== null) {
      const preferred = pads[this.connectedIndex];
      if (preferred && preferred.connected) return preferred;
    }
    for (const p of pads) {
      if (p && p.connected) {
        this.connectedIndex = p.index;
        this.connectedPadName = p.id || 'Wireless Controller';
        return p;
      }
    }
    return null;
  }

  public poll(): GamepadFrameState {
    const pad = this.getActiveGamepad();
    if (!pad) {
      this.prevButtons.fill(false);
      return {
        connected: false,
        name: '',
        anyInputActive: false,
        moveX: 0,
        moveZ: 0,
        lookX: 0,
        lookY: 0,
        crossPressed: false,
        crossReleased: false,
        circlePressed: false,
        squarePressed: false,
        trianglePressed: false,
        l1Held: false,
        l1Pressed: false,
        l1Released: false,
        r1Pressed: false,
        r1Released: false,
        l2Held: false,
        l2Pressed: false,
        r2Pressed: false,
        sharePressed: false,
        optionsPressed: false,
        l3Pressed: false,
        r3Pressed: false,
        dpadUpPressed: false,
        dpadDownPressed: false,
        dpadLeftPressed: false,
        dpadRightPressed: false,
      };
    }

    const dz = this.settings.deadzone;
    const left = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, dz);
    const right = applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, dz);

    const curr: boolean[] = [];
    const pressed: boolean[] = [];
    const released: boolean[] = [];
    let anyButton = false;

    for (let i = 0; i < 16; i++) {
      const down = isBtnDown(pad, i);
      curr[i] = down;
      pressed[i] = down && !this.prevButtons[i];
      released[i] = !down && this.prevButtons[i];
      this.prevButtons[i] = down;
      if (down) anyButton = true;
    }

    const anyStick =
      Math.abs(left.x) > 0.01 ||
      Math.abs(left.y) > 0.01 ||
      Math.abs(right.x) > 0.01 ||
      Math.abs(right.y) > 0.01;

    return {
      connected: true,
      name: this.formatPadLabel(pad.id || this.connectedPadName),
      anyInputActive: anyButton || anyStick,
      moveX: left.x,
      moveZ: -left.y, // Stick pushed up (axes[1] < 0) moves forward (+Z)
      lookX: right.x,
      lookY: this.settings.invertY ? -right.y : right.y,
      crossPressed: Boolean(pressed[0]),
      crossReleased: Boolean(released[0]),
      circlePressed: Boolean(pressed[1]),
      squarePressed: Boolean(pressed[2]),
      trianglePressed: Boolean(pressed[3]),
      l1Held: Boolean(curr[4]),
      l1Pressed: Boolean(pressed[4]),
      l1Released: Boolean(released[4]),
      r1Pressed: Boolean(pressed[5]),
      r1Released: Boolean(released[5]),
      l2Held: Boolean(curr[6]),
      l2Pressed: Boolean(pressed[6]),
      r2Pressed: Boolean(pressed[7]),
      sharePressed: Boolean(pressed[8]),
      optionsPressed: Boolean(pressed[9]),
      l3Pressed: Boolean(pressed[10]),
      r3Pressed: Boolean(pressed[11]),
      dpadUpPressed: Boolean(pressed[12]),
      dpadDownPressed: Boolean(pressed[13]),
      dpadLeftPressed: Boolean(pressed[14]),
      dpadRightPressed: Boolean(pressed[15]),
    };
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.handleConnectedBound);
      window.removeEventListener('gamepaddisconnected', this.handleDisconnectedBound);
    }
  }
}
