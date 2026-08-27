import {app, BrowserWindow, Menu} from 'electron'

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null)

function createWindow() {
    var width = 1280
    var height = 720
    
    const win = new BrowserWindow({
        width: width,
        height: height,
        webPreferences: {
            nodeIntegration: true
        },
    });

    win.loadURL("http://localhost:3000/");
    win.webContents.openDevTools();
}

app.whenReady().then(() => {
    createWindow();
});

app.on('window-all-closed', () => {
    app.quit();
});