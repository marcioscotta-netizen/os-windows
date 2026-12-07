const { app, BrowserWindow, shell } = require("electron");
const path = require("path");
const http = require("http");
const fs = require("fs");

// Porta FIXA: mantem sempre o mesmo endereco interno, para que a senha e os
// dados locais nao se percam a cada vez que o app abre.
const PORT = 38417;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

// Instancia unica: evita dois programas disputando a mesma porta.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  function startServer() {
    return new Promise((resolve) => {
      const root = path.join(__dirname, "app");
      const server = http.createServer((req, res) => {
        let p = decodeURIComponent((req.url || "/").split("?")[0]);
        if (p === "/" || p === "") p = "/index.html";
        const file = path.normalize(path.join(root, p));
        if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
        fs.readFile(file, (err, data) => {
          if (err) { res.writeHead(404); res.end("nao encontrado"); return; }
          res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
          res.end(data);
        });
      });
      server.on("error", () => resolve(PORT)); // ja em uso: usa mesmo assim
      server.listen(PORT, "127.0.0.1", () => resolve(PORT));
    });
  }

  async function createWindow() {
    await startServer();
    const win = new BrowserWindow({
      width: 1100,
      height: 820,
      minWidth: 360,
      autoHideMenuBar: true,
      icon: path.join(__dirname, "build", "icon.ico"),
      webPreferences: { contextIsolation: true, nodeIntegration: false }
    });

    win.loadURL("http://127.0.0.1:" + PORT + "/index.html");

    // Abrir WhatsApp, e-mail e links externos no navegador/programa do Windows.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^blob:|^data:/.test(url)) return { action: "allow" }; // abrir/visualizar o PDF gerado
      if (/^https?:|^mailto:|^tel:/.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e, url) => {
      if (url.indexOf("http://127.0.0.1:" + PORT) === 0) return; // navegacao interna
      if (/^https?:|^mailto:|^tel:/.test(url)) {
        e.preventDefault();
        shell.openExternal(url);
      }
    });
  }

  app.whenReady().then(() => {
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
