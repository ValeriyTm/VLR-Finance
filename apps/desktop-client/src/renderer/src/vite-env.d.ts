/// <reference types="vite/client" />

interface DesktopAuthApi {
  storeRefreshToken(token: string): Promise<boolean>;
  getRefreshToken(): Promise<string | null>;
  clearTokens(): Promise<boolean>;
  getKeytarStatus(): Promise<boolean>;
}

interface Window {
  desktop?: { auth: DesktopAuthApi };
}
