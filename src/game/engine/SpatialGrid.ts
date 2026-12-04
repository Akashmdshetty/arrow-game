export interface SpatialItem {
  id: number;
  x: number;
  y: number;
}

export class SpatialGrid<T extends SpatialItem> {
  private readonly cellSize: number;
  private readonly buckets = new Map<number, T[]>();

  constructor(cellSize = 56) {
    this.cellSize = cellSize;
  }

  public clear(): void {
    this.buckets.forEach((arr) => {
      arr.length = 0;
    });
  }

  public insert(item: T): void {
    const key = this.hashCoords(
      Math.floor(item.x / this.cellSize),
      Math.floor(item.y / this.cellSize)
    );
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    bucket.push(item);
  }

  public queryRadius(x: number, y: number, radius: number): T[] {
    const minGx = Math.floor((x - radius) / this.cellSize);
    const maxGx = Math.floor((x + radius) / this.cellSize);
    const minGy = Math.floor((y - radius) / this.cellSize);
    const maxGy = Math.floor((y + radius) / this.cellSize);
    const r2 = radius * radius;
    const results: T[] = [];

    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gy = minGy; gy <= maxGy; gy++) {
        const bucket = this.buckets.get(this.hashCoords(gx, gy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const dx = item.x - x;
          const dy = item.y - y;
          if (dx * dx + dy * dy <= r2) {
            results.push(item);
          }
        }
      }
    }
    return results;
  }

  private hashCoords(gx: number, gy: number): number {
    return ((gx + 512) << 12) | (gy + 512);
  }
}
