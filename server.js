'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const ROOT = __dirname;
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.bin': 'application/octet-stream',
    '.ico': 'image/x-icon',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.md': 'text/markdown; charset=utf-8'
};

function send(res, code, body, type) {
    res.writeHead(code, {
        'Content-Type': type || 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*'
    });
    res.end(body);
}

const server = http.createServer((req, res) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    } catch (e) {
        return send(res, 400, 'Bad Request');
    }
    if (pathname === '/') pathname = '/index.html';

    const target = path.join(ROOT, path.normalize(pathname).replace(/^([/\\])+/, ''));
    if (!target.startsWith(ROOT)) return send(res, 403, 'Forbidden');

    fs.readFile(target, (err, data) => {
        if (err) return send(res, 404, 'Not Found: ' + pathname);
        send(res, 200, data, MIME[path.extname(target).toLowerCase()] || 'application/octet-stream');
    });
});

function openBrowser(url) {
    const cmd = process.platform === 'win32'
        ? `start "" "${url}"`
        : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(cmd, () => {});
}

function listen(port, attempt) {
    server.once('error', err => {
        if (err.code === 'EADDRINUSE' && attempt < 20) return listen(port + 1, attempt + 1);
        console.error('启动失败：', err.message);
        process.exit(1);
    });
    server.listen(port, '127.0.0.1', () => {
        const url = `http://127.0.0.1:${port}/`;
        console.log('');
        console.log('  内置修改器补丁机 · 离线版');
        console.log('  ------------------------------------');
        console.log('  地址：' + url);
        console.log('  关闭此窗口即停止服务。');
        console.log('');
        if (!process.env.NO_OPEN) openBrowser(url);
    });
}

listen(Number(process.env.PORT) || 8788, 0);
