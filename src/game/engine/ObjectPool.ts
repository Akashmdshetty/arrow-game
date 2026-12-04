export interface Poolable {
  active: boolean;
  reset(): void;
}

export class ObjectPool<T extends Poolable> {
  private readonly items: T[] = [];
  private readonly factory: () => T;
  private readonly maxCapacity: number;

  constructor(factory: () => T, initialSize: number, maxCapacity: number) {
    this.factory = factory;
    this.maxCapacity = maxCapacity;
    for (let i = 0; i < initialSize; i++) {
      const item = factory();
      item.active = false;
      this.items.push(item);
    }
  }

  public acquire(): T | null {
    for (let i = 0; i < this.items.length; i++) {
      if (!this.items[i].active) {
        const item = this.items[i];
        item.reset();
        item.active = true;
        return item;
      }
    }
    if (this.items.length < this.maxCapacity) {
      const item = this.factory();
      item.reset();
      item.active = true;
      this.items.push(item);
      return item;
    }
    return null;
  }

  public release(item: T): void {
    item.active = false;
  }

  public forEachActive(cb: (item: T) => void): void {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) {
        cb(this.items[i]);
      }
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) count++;
    }
    return count;
  }

  public clearAll(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  public getAllAllocated(): readonly T[] {
    return this.items;
  }
}
