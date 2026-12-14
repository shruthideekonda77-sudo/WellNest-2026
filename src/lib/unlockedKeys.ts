// In-memory store for unlocked file CryptoKeys.
// Keys are NEVER persisted to localStorage, sessionStorage, or cookies.
// Automatically cleared on lock, inactivity timeout, or logout.

interface UnlockedEntry {
  key: CryptoKey;
  unlockedAt: number;
  lastActiveAt: number;
}

class UnlockedKeyRegistry {
  private keys = new Map<string, UnlockedEntry>();
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  setKey(fileId: string, key: CryptoKey): void {
    const now = Date.now();
    this.keys.set(fileId, { key, unlockedAt: now, lastActiveAt: now });
    this.emit();
  }

  getKey(fileId: string, autoLockMinutes = 5): CryptoKey | null {
    const entry = this.keys.get(fileId);
    if (!entry) return null;

    if (autoLockMinutes > 0) {
      const elapsedMs = Date.now() - entry.lastActiveAt;
      if (elapsedMs > autoLockMinutes * 60_000) {
        this.clearKey(fileId);
        return null;
      }
    }

    entry.lastActiveAt = Date.now();
    return entry.key;
  }

  touch(fileId: string): void {
    const entry = this.keys.get(fileId);
    if (entry) {
      entry.lastActiveAt = Date.now();
    }
  }

  isUnlocked(fileId: string, autoLockMinutes = 5): boolean {
    return this.getKey(fileId, autoLockMinutes) !== null;
  }

  clearKey(fileId: string): void {
    if (this.keys.delete(fileId)) {
      this.emit();
    }
  }

  clearAll(): void {
    if (this.keys.size > 0) {
      this.keys.clear();
      this.emit();
    }
  }

  sweepExpired(autoLockMinutes: number): void {
    if (autoLockMinutes <= 0) return;
    const now = Date.now();
    let changed = false;
    for (const [fileId, entry] of this.keys.entries()) {
      if (now - entry.lastActiveAt > autoLockMinutes * 60_000) {
        this.keys.delete(fileId);
        changed = true;
      }
    }
    if (changed) this.emit();
  }
}

export const unlockedKeyStore = new UnlockedKeyRegistry();
