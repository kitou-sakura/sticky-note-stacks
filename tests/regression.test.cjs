const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

for (const suite of ['public', 'public-motion', 'public-exit', 'public-ribbon', 'public-language']) {
  test(suite, () => {
    const fixture = path.join(__dirname, 'fixtures', 'check-' + suite + '.cjs');
    const result = spawnSync(process.execPath, [fixture], {
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
}
