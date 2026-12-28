const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

test('release version and standalone installation files', () => {
  assert.equal(manifest.id, 'sticky-note-stacks');
  assert.equal(manifest.isDesktopOnly, true);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('versions.json'))[manifest.version], manifest.minAppVersion);
  for (const file of ['package.json', 'package-lock.json']) assert.equal(JSON.parse(read(file)).version, manifest.version);
  assert.deepEqual(JSON.parse(read('dist/manifest.json')), manifest);
  assert.equal(read('dist/styles.css').trim(), read('styles.css').trim());
  assert.match(read('LICENSE'), /GNU AFFERO GENERAL PUBLIC LICENSE/);
  assert.match(read('NOTICE.md'), /rephila/);
  assert.ok(manifest.description.endsWith('.') && manifest.description.length <= 250);
});

test('production code uses local host interfaces only', () => {
  const source=read('dist/main.js');
  for(const [,name] of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)){
    assert.ok(['obsidian', 'electron', '@electron/remote'].includes(name), name);
  }
  assert.doesNotMatch(source, /\b(?:fetch|eval)\s*\(|new\s+Function\s*\(/);
  assert.doesNotMatch(source, /[A-Z]:\\\\(?:Users|Documents)\\\\/i);
  assert.match(source, /nodeIntegration:false,contextIsolation:true,sandbox:true/);
});
