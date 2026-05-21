import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('PAGE ERROR:', msg.text());
    }
  });

  page.on('pageerror', err => {
    console.log('UNCAUGHT EXCEPTION:', err.toString());
  });

  console.log("Navigating to /dataset...");
  await page.goto('http://localhost:5173/dataset', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1000));

  console.log("Navigating to /retraining...");
  await page.goto('http://localhost:5173/retraining', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1000));

  await browser.close();
})();
