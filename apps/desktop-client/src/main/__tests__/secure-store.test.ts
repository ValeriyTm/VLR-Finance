import { describe, it, expect, vi, beforeEach } from 'vitest';

const store: Record<string, unknown> = {};
vi.mock('electron-store', () => ({
  default: class {
    get(k: string) { return store[k]; }
    set(k: string, v: unknown) { store[k] = v; }
    delete(k: string) { delete store[k]; }
  },
}));
vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => false,
    encryptString: (s: string) => Buffer.from(s),
    decryptString: (b: Buffer) => b.toString(),
  },
}));

import { SecureTokenStore } from '../secure-store';

describe('SecureTokenStore (fallback path, no keytar)', () => {
  let s: SecureTokenStore;
  beforeEach(async () => {
    Object.keys(store).forEach((k) => delete store[k]);
    s = new SecureTokenStore();
    await s.init();
  });

  it('round-trips refresh token', async () => {
    await s.setRefreshToken('tok-123');
    expect(await s.getRefreshToken()).toBe('tok-123');
  });

  it('clears token', async () => {
    await s.setRefreshToken('tok-123');
    await s.clearTokens();
    expect(await s.getRefreshToken()).toBeNull();
  });

  it('returns null when empty', async () => {
    expect(await s.getRefreshToken()).toBeNull();
  });
});
