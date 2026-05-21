import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => {
    console.log('CONSOLE:', msg.text());
  });

  page.on('pageerror', err => {
    console.log('UNCAUGHT EXCEPTION:', err.toString());
  });

  console.log("Navigating to App...");
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1000));

  console.log("Clicking Retraining...");
  await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('a'));
    const retrain = links.find(l => l.innerText.includes('Retraining'));
    if (retrain) retrain.click();
  });
  
  await new Promise(r => setTimeout(r, 2000));
  
  // Check for Vite error overlay
  const overlayText = await page.evaluate(() => {
    const overlay = document.querySelector('vite-error-overlay');
    if (overlay && overlay.shadowRoot) {
      return overlay.shadowRoot.textContent;
    }
    return document.body.innerText.substring(0, 1000);
  });
  
  console.log("PAGE DOM CONTENT OR ERROR:", overlayText);

  await browser.close();
})();
