const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const MAX_BYTES = 32 * 1024 * 1024;
const KINDS = {
  project: [{ name: 'MV Design Studio project', extensions: ['mvds'] }],
  open: [{ name: 'MV or LV Design Studio project', extensions: ['mvds', 'lvds'] }],
  package: [{ name: 'Exchange package', extensions: ['json'] }]
};
// The page can write only to files the person chose in a dialog.
const chosen = new Set();
let win;

const fromPage = (event) => {
  if (!win || event.sender !== win.webContents) throw new Error('Unknown sender');
};

ipcMain.handle('file:open', async (event, kind) => {
  fromPage(event);
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: KINDS[kind] ?? KINDS.open });
  if (r.canceled || !r.filePaths[0]) return null;
  const file = r.filePaths[0];
  if ((await fs.stat(file)).size > MAX_BYTES) throw new Error('The file is larger than 32 MB.');
  if (file.endsWith('.mvds')) chosen.add(file);
  return { file, text: await fs.readFile(file, 'utf8') };
});

ipcMain.handle('file:save', async (event, { kind, file, suggested, text }) => {
  fromPage(event);
  if (typeof text !== 'string' || text.length > MAX_BYTES) throw new Error('Nothing to save, or too large.');
  let target = file && chosen.has(file) ? file : undefined;
  if (!target) {
    const r = await dialog.showSaveDialog(win, { defaultPath: String(suggested ?? '').replace(/[\\/:*?"<>|]/g, '-'), filters: KINDS[kind] ?? KINDS.project });
    if (r.canceled || !r.filePath) return null;
    target = r.filePath;
    if (kind === 'project') chosen.add(target);
  }
  // Written beside the file and renamed over it, so a failed write leaves the old file whole.
  const temp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temp, text, { encoding: 'utf8', flag: 'wx' });
  await fs.rename(temp, target);
  return target;
});

// The report is printed in a hidden window with scripts off, from a temporary file that is removed afterwards.
ipcMain.handle('report:pdf', async (event, { html, suggested }) => {
  fromPage(event);
  if (typeof html !== 'string' || html.length > MAX_BYTES) throw new Error('Nothing to print, or too large.');
  const r = await dialog.showSaveDialog(win, { defaultPath: String(suggested ?? '').replace(/[\\/:*?"<>|]/g, '-'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  const folder = await fs.mkdtemp(path.join(app.getPath('temp'), 'mvds-'));
  const page = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    const source = path.join(folder, 'report.html');
    await fs.writeFile(source, html, 'utf8');
    await page.loadFile(source);
    await fs.writeFile(r.filePath, await page.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }));
  } finally {
    page.destroy();
    await fs.rm(folder, { recursive: true, force: true });
  }
  return r.filePath;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640, backgroundColor: '#15171A', title: 'MV Design Studio',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, webviewTag: false }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // The page refuses to unload while there are unsaved changes: ask.
  win.webContents.on('will-prevent-unload', (e) => {
    const leave = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Cancel', 'Close without saving'], defaultId: 0, cancelId: 0, message: 'The project has unsaved changes.' }) === 1;
    if (leave) e.preventDefault();
  });
  win.on('closed', () => { win = undefined; });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
