import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
const root = 'crates/football-core';
execFileSync('cargo', ['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown'], {
  cwd: root,
  stdio: 'inherit',
});
copyFileSync(root + '/target/wasm32-unknown-unknown/release/football_core.wasm', 'src/workers/forecast.wasm');
