const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

let mainWindow;
let server;

function startServer() {
  return new Promise((resolve) => {
    const express = require('express');
    const expressApp = express();

    // 미들웨어
    expressApp.use(express.json());
    expressApp.use(express.static(path.join(__dirname, 'public')));

    // API 라우트
    expressApp.use('/api/categories', require('./routes/categories'));
    expressApp.use('/api/transactions', require('./routes/transactions'));
    expressApp.use('/api/budgets', require('./routes/budgets'));
    expressApp.use('/api/statistics', require('./routes/statistics'));
    expressApp.use('/api/recurring', require('./routes/recurring'));

    // SPA 폴백
    expressApp.get('/{*path}', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });

    server = expressApp.listen(0, () => {
      const port = server.address().port;
      console.log(`내장 서버 시작: http://localhost:${port}`);
      resolve(port);
    });
  });
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 400,
    minHeight: 600,
    title: '가계부',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
    show: false,
  });

  mainWindow.loadURL(`http://localhost:${port}`);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // 외부 링크는 기본 브라우저에서 열기
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  const port = await startServer();
  createWindow(port);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(port);
    }
  });
});

app.on('window-all-closed', () => {
  if (server) server.close();
  app.quit();
});
