import { ArrowType, ComboId } from '../../config/types';

export interface SimVisualEvents {
  arrowLaunched: {
    teamId: number;
    type: ArrowType;
    x: number;
    y: number;
    angle: number;
    colorInt: number;
    isChild?: boolean;
  };
  flightTrailParticle: {
    x: number;
    y: number;
    colorInt: number;
    accentInt: number;
    type: ArrowType;
  };
  laserImpact: {
    x: number;
    y: number;
    colorInt: number;
    angle: number;
    teamId: number;
  };
  fireImpact: {
    x: number;
    y: number;
    colorInt: number;
  };
  explosion: {
    x: number;
    y: number;
    radius: number;
    colorInt: number;
    isUltimate: boolean;
    isBurn: boolean;
  };
  lightningChain: {
    segments: Array<{ x1: number; y1: number; x2: number; y2: number }>;
    colorInt: number;
  };
  poisonCloud: {
    x: number;
    y: number;
    radius: number;
    duration: number;
  };
  splitBurst: {
    x: number;
    y: number;
    colorInt: number;
    count: number;
  };
  cellCaptured: {
    x: number;
    y: number;
    colorInt: number;
    teamId: number;
  };
  ultimateLaunch: {
    projectileId: number;
    x: number;
    y: number;
    colorInt: number;
    teamId: number;
  };
  specialArrowLaunch: {
    projectileId: number;
    x: number;
    y: number;
    colorInt: number;
    type: ArrowType;
    teamId: number;
    label: string;
  };
  pierceStreak: {
    projectileId: number;
    x: number;
    y: number;
    colorInt: number;
    hitsCount: number;
  };
  arrowClash: {
    x: number;
    y: number;
    colorA: number;
    colorB: number;
  };
  superAttack: {
    projectileId: number;
    x: number;
    y: number;
    colorInt: number;
    type: ArrowType;
    teamId: number;
    powerMultiplier: number;
    label: string;
  };
  upgradeReached: {
    teamId: number;
    arrowType: ArrowType;
    level: number;
  };
  comboUnlocked: {
    teamId: number;
    comboId: ComboId;
  };
  floatingDamage: {
    x: number;
    y: number;
    amount: number;
    colorHex: string;
    isCritical: boolean;
  };
}

type Listener<T> = (payload: T) => void;

export class SimEventBus {
  private listeners: { [K in keyof SimVisualEvents]?: Array<Listener<SimVisualEvents[K]>> } = {};

  public on<K extends keyof SimVisualEvents>(
    event: K,
    listener: Listener<SimVisualEvents[K]>
  ): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event]!.push(listener);
    return () => {
      const arr = this.listeners[event];
      if (!arr) return;
      const idx = arr.indexOf(listener);
      if (idx >= 0) arr.splice(idx, 1);
    };
  }

  public emit<K extends keyof SimVisualEvents>(event: K, payload: SimVisualEvents[K]): void {
    const arr = this.listeners[event];
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
      arr[i](payload);
    }
  }

  public clear(): void {
    this.listeners = {};
  }
}
