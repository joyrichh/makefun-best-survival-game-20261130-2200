import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from '../vendor/makefun-game.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'out');
const digest = contents => createHash('sha256').update(contents).digest('hex');

function manifest(directory, prefix = '') {
  const result = [];
  for (const name of readdirSync(directory).sort()) {
    const relative = prefix + name;
    const pathname = join(directory, name);
    const info = lstatSync(pathname);
    assert.ok(!info.isSymbolicLink(), `Symlink: ${relative}`);
    if (info.isDirectory()) result.push({ path: relative + '/', directory: true }, ...manifest(pathname, relative + '/'));
    else {
      assert.ok(info.isFile(), `Not a plain file: ${relative}`);
      result.push({ path: relative, bytes: info.size, sha256: digest(readFileSync(pathname)) });
    }
  }
  return result;
}

const caps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 };
const run = () => new Promise((resolveRun, reject) => {
  const processRun = spawn(process.execPath, ['main.ts'], { cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: 'out' }, stdio: 'inherit', timeout: 10000 });
  processRun.once('error', reject);
  processRun.once('exit', code => { if (code === 0) resolveRun(); else reject(new Error(`main.ts exited with code ${code}`)); });
});

await run();
const firstManifest = manifest(output);
const firstDossier = readFileSync(join(output, 'dossier.json'));
await run();
const secondManifest = manifest(output);
assert.deepEqual(secondManifest, firstManifest, 'Output files differ between runs.');
assert.ok(firstDossier.equals(readFileSync(join(output, 'dossier.json'))), 'Dossier bytes differ between runs.');
assert.ok(firstDossier.equals(Buffer.from(buildDossier(output, caps))), 'Independently rebuilt dossier differs.');
assert.ok(firstDossier.length <= 1572864, 'Dossier exceeds 1.5 MiB.');

const shots = readdirSync(join(output, 'screenshots')).sort();
assert.equal(shots.length, 4);
for (const filename of shots) {
  assert.match(filename, /^[a-zA-Z0-9][a-zA-Z0-9._ -]{0,127}$/);
  const bytes = readFileSync(join(output, 'screenshots', filename));
  assert.ok(bytes.length <= 262144, `${filename} exceeds 256 KiB.`);
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
  let position = 2;
  let dimensions = null;
  while (position < bytes.length - 4) {
    assert.equal(bytes[position], 0xff);
    const marker = bytes[position + 1];
    const length = bytes.readUInt16BE(position + 2);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      dimensions = { width: bytes.readUInt16BE(position + 7), height: bytes.readUInt16BE(position + 5) };
      break;
    }
    position += length + 2;
  }
  assert.ok(dimensions, `No JPEG dimensions: ${filename}`);
  assert.ok(Math.max(dimensions.width, dimensions.height) <= 1280 && Math.min(dimensions.width, dimensions.height) >= 480);
  console.log(`${filename}: ${dimensions.width} × ${dimensions.height}, ${bytes.length} bytes`);
}

const gameManifest = manifest(join(root, 'game'));
const sources = gameManifest.filter(entry => !entry.directory);
for (const source of sources) {
  const contents = readFileSync(join(root, 'game', source.path), 'utf8');
  if (source.path.endsWith('.js')) {
    assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|Worker)\s*\(/.test(contents), `Runtime network API: ${source.path}`);
    const specifiers = [...contents.matchAll(/\b(?:import|export)\s+(?:[\s\S]*?\sfrom\s*)?['"]([^'"]+)['"]/g)].map(match => match[1]);
    for (const specifier of specifiers) {
      assert.ok(specifier.startsWith('./') || specifier.startsWith('../'), `Nonlocal module: ${specifier}`);
      const target = resolve(root, 'game', dirname(source.path), specifier);
      assert.ok(target.startsWith(join(root, 'game') + '/'));
      assert.ok(lstatSync(target).isFile(), `Missing module: ${source.path} → ${specifier}`);
    }
  }
  if (source.path.endsWith('.html')) {
    for (const match of contents.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
      const reference = match[1];
      if (reference.startsWith('data:')) continue;
      assert.ok(reference.startsWith('./'), `Nonlocal HTML reference: ${reference}`);
      assert.ok(lstatSync(resolve(root, 'game', dirname(source.path), reference)).isFile());
    }
  }
  if (source.path.endsWith('.css')) assert.ok(!/@import|url\s*\(/.test(contents), 'CSS must not fetch external assets.');
}

assert.ok(gameManifest.length <= 993);
const gameBytes = sources.reduce((total, source) => total + source.bytes, 0);
assert.ok(gameBytes <= 50331648);
assert.ok(firstManifest.length <= 1000);
assert.ok(firstManifest.reduce((total, entry) => total + (entry.bytes || 0), 0) <= 67108864);
const requiredVendorDigest = 'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129';
assert.equal(digest(readFileSync(join(root, 'vendor/makefun-game.ts'))), requiredVendorDigest, 'Required dossier library changed.');

const report = {
  game_files: sources.length,
  game_entries: gameManifest.length,
  game_bytes: gameBytes,
  screenshots: shots,
  dossier_bytes: firstDossier.length,
  dossier_sha256: digest(firstDossier),
  output_entries: firstManifest.length,
  output_byte_identical: true,
  dossier_matches_library: true,
  references_local: true,
  kit_vendor_unchanged: true,
  files: firstManifest,
};
writeFileSync(join(root, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\nVerified two byte-identical runs: ${firstManifest.length} entries; ${gameBytes} game bytes; ${firstDossier.length} dossier bytes.`);
console.log(`Dossier SHA-256: ${report.dossier_sha256}`);
console.log('Local file/reference validation only. No kit check, bundle, repository or submission command was run.');
