// Hosts an online match for friends: starts the match server, the page and a public Cloudflare link.
// Friends only need the link; no port has to be opened. Started by host-match.bat, after the build.
//
//   node tools/host-match.mjs

import { spawn } from 'node:child_process';
import { preview } from 'vite';

const PAGE_PORT = 4173;
const PAGE = `localhost:${PAGE_PORT}`;
const PUBLIC_LINK = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/;

const children = [];

const start = (command, args, stdio) => {
  const child = spawn(command, args, { stdio });
  children.push(child);
  return child;
};

const giveUp = (reason) => {
  console.error(`\n${reason}`);
  children.forEach((child) => child.kill());
  process.exit(1);
};

const startServer = () =>
  start(process.execPath, ['--disable-warning=ExperimentalWarning', 'dist-server/main.js'], 'inherit').on('exit', () =>
    giveUp('Maç sunucusu kapandı. Bu bilgisayarda başka bir maç açık olabilir.'),
  );

const startPage = () =>
  preview({ logLevel: 'error', preview: { port: PAGE_PORT, strictPort: true } }).catch((error) =>
    giveUp(`Oyun sayfası açılamadı: ${error.message}`),
  );

/** The page only answers to its local name, so the tunnel has to use that one. */
const startTunnel = (onLink) => {
  const tunnel = start('cloudflared', ['tunnel', '--url', `http://${PAGE}`, '--http-host-header', PAGE], [
    'ignore',
    'ignore',
    'pipe',
  ]);
  let log = '';
  let hasLink = false;
  tunnel.stderr.setEncoding('utf8').on('data', (text) => {
    if (hasLink) return;
    log += text;
    const link = log.match(PUBLIC_LINK)?.[0];
    if (!link) return;
    hasLink = true;
    onLink(link);
  });
  tunnel.on('error', () =>
    giveUp('cloudflared bulunamadı. Kur: winget install --id Cloudflare.cloudflared -e\nSonra bilgisayarı yeniden başlat.'),
  );
  tunnel.on('exit', () => giveUp(`Tünel kapandı.${hasLink ? '' : `\n${log}`}`));
};

startServer();
await startPage();
startTunnel((link) =>
  console.log(`
  Arkadaşlarına gönder:  ${link}/?online
  Sen buradan gir:       http://${PAGE}/?online&davet=${link}

  Link açılmazsa birkaç saniye bekleyip yenileyin.
  Bu pencere açık kaldığı sürece maç sürer. Bitirmek için pencereyi kapat.
`),
);
