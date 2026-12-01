import { mkdirSync, statSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

mkdirSync('screenshots', { recursive: true });
const browser = await openBrowser();
try {
  await browser.navigate('?capture=1');
  const scenes = [
    ['day', 'screenshots/01-day-gather.jpg'],
    ['night', 'screenshots/02-night-wolves.jpg'],
    ['crafting', 'screenshots/03-crafting.jpg'],
    ['threat', 'screenshots/04-threat.jpg'],
  ];
  for (const [scene, filename] of scenes) {
    console.log(await browser.evaluate(`window.emberfall.stage(${JSON.stringify(scene)})`));
    await browser.screenshot(filename);
    const bytes = statSync(filename).size;
    if (bytes > 262144) throw new Error(`${filename} exceeds 256 KiB: ${bytes}`);
    console.log(`${filename} · 1200 × 750 · ${bytes} bytes · unedited browser render`);
  }
  if (process.argv.includes('--previews')) {
    mkdirSync('tools/previews', { recursive: true });
    await browser.call('Emulation.setDeviceMetricsOverride', { width: 768, height: 480, deviceScaleFactor: 1, mobile: false });
    for (const [scene, filename] of scenes) {
      await browser.evaluate(`window.dispatchEvent(new Event('resize')); window.emberfall.stage(${JSON.stringify(scene)})`);
      const bounds = await browser.evaluate(`(() => { const bounds = document.getElementById('game-shell').getBoundingClientRect(); return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }; })()`);
      if (Math.abs(bounds.x) > .5 || Math.abs(bounds.y) > .5 || Math.abs(bounds.width - 768) > .5 || Math.abs(bounds.height - 480) > .5) throw new Error(`Preview is cropped: ${JSON.stringify(bounds)}`);
      await browser.screenshot(filename.replace('screenshots/', 'tools/previews/'));
    }
    console.log('Four additional, real 768 × 480 browser previews saved under tools/previews/.');
  }
  if (browser.errors.length) throw new Error(browser.errors.join('\n'));
  const external = browser.requests.filter(url => !url.startsWith('file:') && !url.startsWith('data:'));
  if (external.length) throw new Error(`Unexpected external requests: ${external.join(', ')}`);
  console.log(`Capture complete. ${browser.errors.length} browser errors; no external requests.`);
} finally {
  await browser.close();
}
