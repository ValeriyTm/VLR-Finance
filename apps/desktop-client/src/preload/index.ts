import { contextBridge, ipcRenderer } from 'electron';

const desktopApi = {
  auth: {
    storeRefreshToken: (token: string): Promise<boolean> =>
      ipcRenderer.invoke('auth:storeRefreshToken', token),
    getRefreshToken: (): Promise<string | null> =>
      ipcRenderer.invoke('auth:getRefreshToken'),
    clearTokens: (): Promise<boolean> => ipcRenderer.invoke('auth:clearTokens'),
    getKeytarStatus: (): Promise<boolean> =>
      ipcRenderer.invoke('auth:getKeytarStatus'),
  },
};

contextBridge.exposeInMainWorld('desktop', desktopApi);

export type DesktopApi = typeof desktopApi;
