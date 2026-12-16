const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch();
  for (const n of [512, 192, 180]) { const p = await b.newPage({ viewport: { width: n, height: n } });
    await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${n}" height="${n}">
<rect width="512" height="512" fill="#1B7A53"/>
<path d="M256 96c-58 84-104 140-104 198a104 104 0 0 0 208 0c0-58-46-114-104-198z" fill="#fff"/>
<text x="256" y="345" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="150" fill="#1B7A53">F</text></svg></body>`);
    await p.screenshot({ path: path.join(__dirname, '..', 'pwa', `icono-${n}.png`) }); }
  await b.close(); })();
