import { AnnotationItem } from '../shared/types';

const MAX_HISTORY = 60;

export class AnnotationStore {
  private items: AnnotationItem[] = [];
  private undoStack: AnnotationItem[][] = [];
  private redoStack: AnnotationItem[][] = [];
  private expiryTimer: NodeJS.Timeout | null = null;
  private onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  public getAll(): AnnotationItem[] {
    return this.items;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public count(): number {
    return this.items.length;
  }

  private pushHistory(): void {
    this.undoStack.push(structuredClone(this.items));
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  public commit(item: AnnotationItem): void {
    this.pushHistory();
    const maxZ = this.items.reduce((acc, it) => Math.max(acc, it.zIndex), 0);
    const finalized: AnnotationItem = {
      ...item,
      zIndex: maxZ + 1,
    };
    if (finalized.temporary && finalized.temporary.expiresAt === 0) {
      finalized.temporary = {
        ...finalized.temporary,
        expiresAt: Date.now() + finalized.temporary.durationMs,
      };
    }
    this.items.push(finalized);
    this.scheduleExpiry();
    this.onChange();
  }

  public update(item: AnnotationItem, recordHistory = true): void {
    const idx = this.items.findIndex((x) => x.id === item.id);
    if (idx === -1) return;
    if (recordHistory) {
      this.pushHistory();
    }
    this.items[idx] = item;
    this.scheduleExpiry();
    this.onChange();
  }

  public replaceAll(items: AnnotationItem[], recordHistory = true): void {
    if (recordHistory) {
      this.pushHistory();
    }
    this.items = items;
    this.scheduleExpiry();
    this.onChange();
  }

  public delete(id: string): void {
    const exists = this.items.some((x) => x.id === id);
    if (!exists) return;
    this.pushHistory();
    this.items = this.items.filter((x) => x.id !== id);
    this.scheduleExpiry();
    this.onChange();
  }

  public duplicate(id: string): AnnotationItem | null {
    const source = this.items.find((x) => x.id === id);
    if (!source) return null;
    this.pushHistory();
    const maxZ = this.items.reduce((acc, it) => Math.max(acc, it.zIndex), 0);
    const clone = structuredClone(source);
    clone.id = `${source.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    clone.zIndex = maxZ + 1;
    clone.createdAt = Date.now();
    if (clone.temporary) {
      clone.temporary = {
        ...clone.temporary,
        expiresAt: Date.now() + clone.temporary.durationMs,
      };
    }

    if (clone.kind === 'pencil' || clone.kind === 'highlighter') {
      clone.points = clone.points.map((p) => ({ ...p, x: p.x + 24, y: p.y + 24 }));
    } else if (clone.kind === 'shape') {
      clone.x += 24;
      clone.y += 24;
      if (clone.startPoint) {
        clone.startPoint = { ...clone.startPoint, x: clone.startPoint.x + 24, y: clone.startPoint.y + 24 };
      }
      if (clone.endPoint) {
        clone.endPoint = { ...clone.endPoint, x: clone.endPoint.x + 24, y: clone.endPoint.y + 24 };
      }
    } else if (clone.kind === 'text') {
      clone.x += 24;
      clone.y += 24;
    }

    this.items.push(clone);
    this.scheduleExpiry();
    this.onChange();
    return clone;
  }

  public reorder(id: string, direction: 'forward' | 'backward'): void {
    const sorted = [...this.items].sort((a, b) => a.zIndex - b.zIndex);
    const idx = sorted.findIndex((x) => x.id === id);
    if (idx === -1) return;

    const targetIdx = direction === 'forward' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;

    this.pushHistory();
    const current = sorted[idx];
    const neighbor = sorted[targetIdx];
    const tempZ = current.zIndex;
    current.zIndex = neighbor.zIndex;
    neighbor.zIndex = tempZ;

    this.items = sorted;
    this.onChange();
  }

  public undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(structuredClone(this.items));
    this.items = prev;
    this.scheduleExpiry();
    this.onChange();
    return true;
  }

  public redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(structuredClone(this.items));
    this.items = next;
    this.scheduleExpiry();
    this.onChange();
    return true;
  }

  public clearAll(): void {
    if (this.items.length === 0) return;
    this.pushHistory();
    this.items = [];
    this.scheduleExpiry();
    this.onChange();
  }

  private scheduleExpiry(): void {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
    const now = Date.now();
    let nextExpiry = Infinity;
    for (const item of this.items) {
      if (item.temporary && item.temporary.expiresAt > 0) {
        if (item.temporary.expiresAt < nextExpiry) {
          nextExpiry = item.temporary.expiresAt;
        }
      }
    }
    if (nextExpiry !== Infinity) {
      const delay = Math.max(16, nextExpiry - now + 40);
      this.expiryTimer = setTimeout(() => {
        this.sweepExpired();
      }, delay);
    }
  }

  private sweepExpired(): void {
    const now = Date.now();
    const remaining = this.items.filter(
      (item) => !item.temporary || item.temporary.expiresAt === 0 || item.temporary.expiresAt > now
    );
    if (remaining.length !== this.items.length) {
      this.items = remaining;
      this.onChange();
    }
    this.scheduleExpiry();
  }

  public dispose(): void {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}
