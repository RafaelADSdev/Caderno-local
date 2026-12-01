const { contextBridge, ipcRenderer } = require('electron');

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('CadernoDesktopAccount', {
    isAvailable: () => true,
    openAccount: () => ipcRenderer.invoke('caderno:open-online-account'),
  });
}
