import Store from 'electron-store';
import { safeStorage } from 'electron';

const SERVICE = 'vlr-finance';
const ACCOUNT = 'refresh-token';

interface FallbackShape {
  encryptedRefreshToken?: string;
}

export class SecureTokenStore {
  private store: Store<FallbackShape>;
  private keytar: typeof import('keytar') | null = null;
  private keytarAvailable = false;

  constructor() {
    this.store = new Store<FallbackShape>({
      name: 'secure-tokens',
      encryptionKey: 'vlr-finance-local-key',
    });
  }

  async init(): Promise<void> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      this.keytar = require('keytar');
      await this.keytar.findCredentials(SERVICE);
      this.keytarAvailable = true;
    } catch {
      this.keytarAvailable = false;
    }
  }

  isKeytarAvailable(): boolean {
    return this.keytarAvailable;
  }

  async setRefreshToken(token: string): Promise<void> {
    if (this.keytarAvailable && this.keytar) {
      await this.keytar.setPassword(SERVICE, ACCOUNT, token);
      this.store.delete('encryptedRefreshToken');
      return;
    }
    const encrypted = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(token).toString('base64')
      : Buffer.from(token, 'utf8').toString('base64');
    this.store.set('encryptedRefreshToken', encrypted);
  }

  async getRefreshToken(): Promise<string | null> {
    if (this.keytarAvailable && this.keytar) {
      const token = await this.keytar.getPassword(SERVICE, ACCOUNT);
      if (token) return token;
    }
    const encrypted = this.store.get('encryptedRefreshToken');
    if (!encrypted) return null;
    try {
      const buf = Buffer.from(encrypted, 'base64');
      return safeStorage.isEncryptionAvailable()
        ? safeStorage.decryptString(buf)
        : buf.toString('utf8');
    } catch {
      return null;
    }
  }

  async clearTokens(): Promise<void> {
    if (this.keytarAvailable && this.keytar) {
      await this.keytar.deletePassword(SERVICE, ACCOUNT).catch(() => undefined);
    }
    this.store.delete('encryptedRefreshToken');
  }
}
