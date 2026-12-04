export interface HexCellStatus {
  burnTimer: number;
  burnDps: number;
  burnTeamId: number | null;
  poisonTimer: number;
  poisonDps: number;
  poisonTeamId: number | null;
  defenceDebuff: number; // 0..0.65 reduction
  shieldTimer: number;
}

export class HexCell {
  public readonly id: number;
  public readonly q: number;
  public readonly r: number;
  public readonly col: number;
  public readonly row: number;
  public readonly x: number;
  public readonly y: number;
  public readonly key: string;

  public ownerId: number | null = null;
  public hp: number;
  public maxHp: number;
  public captureProgress = 0;
  public capturingTeamId: number | null = null;
  public defenceLevel = 0; // 0..3
  public isCore = false;
  public isFrontier = false;
  public isIsolated = false;

  // Animation timers (seconds)
  public captureFlash = 0;
  public hitFlash = 0;
  public pulsePhase: number;
  public lastOwnerId: number | null = null;

  public status: HexCellStatus = {
    burnTimer: 0,
    burnDps: 0,
    burnTeamId: null,
    poisonTimer: 0,
    poisonDps: 0,
    poisonTeamId: null,
    defenceDebuff: 0,
    shieldTimer: 0,
  };

  public neighbors: HexCell[] = [];

  constructor(
    id: number,
    q: number,
    r: number,
    col: number,
    row: number,
    x: number,
    y: number,
    maxHp: number
  ) {
    this.id = id;
    this.q = q;
    this.r = r;
    this.col = col;
    this.row = row;
    this.x = x;
    this.y = y;
    this.key = `${q},${r}`;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.pulsePhase = ((id * 137.5) % 360) * (Math.PI / 180);
  }

  public get effectiveDefenceMultiplier(): number {
    const baseReduction = Math.min(0.42, this.defenceLevel * 0.12);
    const shieldBonus = this.status.shieldTimer > 0 ? 0.2 : 0;
    const netReduction = Math.max(
      -0.35,
      baseReduction + shieldBonus - this.status.defenceDebuff
    );
    return 1 - netReduction;
  }

  public resetStatus(): void {
    this.status.burnTimer = 0;
    this.status.burnDps = 0;
    this.status.burnTeamId = null;
    this.status.poisonTimer = 0;
    this.status.poisonDps = 0;
    this.status.poisonTeamId = null;
    this.status.defenceDebuff = 0;
    this.status.shieldTimer = 0;
  }
}
