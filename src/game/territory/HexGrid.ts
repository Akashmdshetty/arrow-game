import { TERRITORY_BALANCE } from '../../config/gameBalance';
import { HexCell } from './HexCell';

const SQRT3 = Math.sqrt(3);

export const AXIAL_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export class HexGrid {
  public readonly cells: HexCell[] = [];
  public readonly cellMap = new Map<string, HexCell>();
  public readonly radius: number;
  public readonly originX: number;
  public readonly originY: number;
  public readonly minX: number;
  public readonly maxX: number;
  public readonly minY: number;
  public readonly maxY: number;
  public readonly cols: number;
  public readonly rows: number;

  constructor(
    targetCols: number,
    bounds: { left: number; right: number; top: number; bottom: number }
  ) {
    const usableW = bounds.right - bounds.left;
    const usableH = bounds.bottom - bounds.top;

    // Compute hexagon radius dynamically from target column count (11-13 cols)
    // for bold, chunky hexagons and intense close-quarters battles
    const cols = Math.max(10, Math.min(16, Math.round(targetCols)));
    const radius = usableW / ((cols + 0.5) * SQRT3);
    this.radius = radius;

    const hexWidth = SQRT3 * radius;
    const rowHeight = 1.5 * radius;
    const rows = Math.max(10, Math.floor((usableH - 0.5 * radius) / rowHeight));

    this.cols = cols;
    this.rows = rows;

    const gridPixelWidth = (cols - 0.5) * hexWidth;
    const gridPixelHeight = (rows - 1) * rowHeight + 2 * radius;

    this.originX =
      bounds.left + (usableW - gridPixelWidth) * 0.5 + hexWidth * 0.5;
    this.originY =
      bounds.top + (usableH - gridPixelHeight) * 0.5 + radius;

    let nextId = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let row = 0; row < rows; row++) {
      const rOffset = Math.floor(row / 2);
      const maxCol = row % 2 === 1 ? cols - 1 : cols;
      for (let col = 0; col < maxCol; col++) {
        // Subtle chamfer on extreme 4 corners for sleek arena framing
        const isExtremeCorner =
          (row === 0 || row === rows - 1) && (col === 0 || col === maxCol - 1);
        if (isExtremeCorner) continue;

        const q = col - rOffset;
        const r = row;
        const x = this.originX + radius * SQRT3 * (q + r * 0.5);
        const y = this.originY + radius * 1.5 * r;

        const cell = new HexCell(
          nextId++,
          q,
          r,
          col,
          row,
          x,
          y,
          TERRITORY_BALANCE.baseCellMaxHp
        );
        this.cells.push(cell);
        this.cellMap.set(cell.key, cell);

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    this.minX = minX - radius;
    this.maxX = maxX + radius;
    this.minY = minY - radius;
    this.maxY = maxY + radius;

    for (const cell of this.cells) {
      for (const [dq, dr] of AXIAL_DIRECTIONS) {
        const neighbor = this.cellMap.get(`${cell.q + dq},${cell.r + dr}`);
        if (neighbor) {
          cell.neighbors.push(neighbor);
        }
      }
    }
  }

  public getCellAtAxial(q: number, r: number): HexCell | undefined {
    return this.cellMap.get(`${q},${r}`);
  }

  public getCellAtWorld(x: number, y: number): HexCell | undefined {
    const px = x - this.originX;
    const py = y - this.originY;
    const fq = ((SQRT3 / 3) * px - (1 / 3) * py) / this.radius;
    const fr = ((2 / 3) * py) / this.radius;
    const [rq, rr] = this.axialRound(fq, fr);
    const cell = this.cellMap.get(`${rq},${rr}`);
    if (!cell) return undefined;
    const dx = x - cell.x;
    const dy = y - cell.y;
    if (dx * dx + dy * dy <= this.radius * this.radius * 1.08) {
      return cell;
    }
    return undefined;
  }

  public getCellsInRadius(cx: number, cy: number, radiusPx: number): HexCell[] {
    const r2 = radiusPx * radiusPx;
    const result: HexCell[] = [];
    for (const cell of this.cells) {
      const dx = cell.x - cx;
      const dy = cell.y - cy;
      if (dx * dx + dy * dy <= r2) {
        result.push(cell);
      }
    }
    return result;
  }

  private axialRound(q: number, r: number): [number, number] {
    const s = -q - r;
    let rq = Math.round(q);
    let rr = Math.round(r);
    const rs = Math.round(s);

    const qDiff = Math.abs(rq - q);
    const rDiff = Math.abs(rr - r);
    const sDiff = Math.abs(rs - s);

    if (qDiff > rDiff && qDiff > sDiff) {
      rq = -rr - rs;
    } else if (rDiff > sDiff) {
      rr = -rq - rs;
    }
    return [rq, rr];
  }
}
