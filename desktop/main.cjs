// 桌面版外殼（Steam 用）：開一個視窗載入 dist/ 的網頁版，遊戲程式完全共用。
// 遊戲本身不連網：除了自己的檔案，其他請求一律擋掉；來源連結交給系統瀏覽器開。
const { app, BrowserWindow, protocol, session, shell } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.join(__dirname, 'dist');
const ORIGIN = 'app://game';
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// 固定的 app:// 來源，localStorage 存檔才不會因為安裝路徑改變而不見。
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

async function serve(request) {
  const { pathname } = new URL(request.url);
  const file = path.normalize(path.join(ROOT, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)));
  if (!file.startsWith(ROOT + path.sep)) return new Response(null, { status: 403 });
  try {
    return new Response(await readFile(file), { headers: { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
const openOutside = (url) => {
  if (url.startsWith('https://')) void shell.openExternal(url);
};

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 400,
    minHeight: 640,
    backgroundColor: '#e9dcc5',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(`${ORIGIN}/`)) return;
    e.preventDefault();
    openOutside(url);
  });
  // F11 切換全螢幕，Esc 離開全螢幕。
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    else if (input.key === 'Escape' && win.isFullScreen()) win.setFullScreen(false);
    else return;
    e.preventDefault();
  });
  void win.loadURL(`${ORIGIN}/`);
  return win;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    protocol.handle('app', serve);
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(app|devtools|data|blob):/.test(d.url) }));
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    const win = createWindow();
    // 打包後的自我檢查：載入、截圖、關閉。用法：SCAM_HUNTER_SHOT=檔名.png 執行檔
    const shot = process.env.SCAM_HUNTER_SHOT;
    if (shot) {
      win.webContents.once('did-finish-load', () =>
        setTimeout(async () => {
          const image = await win.webContents.capturePage();
          require('node:fs').writeFileSync(shot, image.toPNG());
          app.quit();
        }, 2500),
      );
    }
  });
}
