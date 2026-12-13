'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
async function build() {
  const output = path.join(__dirname, '..', 'demo-dist');
  await fs.mkdir(output, { recursive: true });
  for (const file of ['index.html', 'app.js', 'style.css']) await fs.copyFile(path.join(__dirname, file), path.join(output, file));
  console.log(`Static demo built in ${output}`);
}
build().catch(error => { console.error(error.message); process.exitCode = 1; });
