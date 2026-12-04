// Run the installed userscript against an isolated, local market in Chromium.
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';

const candidates = [
  process.env.BROWSER_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
];
const browser = candidates.find(candidate => candidate && existsSync(candidate));
if (!browser) throw new Error('请通过 BROWSER_BIN 指定 Chrome 或 Edge 可执行文件。');
const fixture = await readFile(new URL('./market.html', import.meta.url));
const script = await readFile(new URL('../100bv-helper.user.js', import.meta.url));
const server = createServer((req, res) => {
  if (req.url === '/100bv') res.writeHead(200, {'content-type':'text/html; charset=utf-8'}).end(fixture);
  else if (req.url === '/100bv-helper.user.js') res.writeHead(200, {'content-type':'application/javascript; charset=utf-8'}).end(script);
  else res.writeHead(404).end();
});
await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
const profile = await mkdtemp(path.join(tmpdir(), '100bv-test-'));
try {
  const child = spawn(browser, ['--headless', '--disable-gpu', '--disable-background-networking',
    '--disable-extensions', '--no-first-run', '--disable-sync', '--no-default-browser-check',
    '--user-data-dir=' + profile, '--window-size=' + (process.env.TEST_VIEWPORT || '1100,800'),
    '--dump-dom', '--virtual-time-budget=45000', 'http://127.0.0.1:' + server.address().port + '/100bv'],
    {windowsHide:true, stdio:['ignore','pipe','pipe']});
  let output = '', errors = '';
  child.stdout.setEncoding('utf8').on('data', part => { output += part; });
  child.stderr.setEncoding('utf8').on('data', part => { errors += part; });
  const timeout = setTimeout(() => child.kill(), 60_000);
  let code;
  try {
    code = await new Promise((resolve, reject) => child.once('error', reject).once('close', resolve));
  } finally { clearTimeout(timeout); }
  const outcome = output.match(/<pre id="outcome">([^<]*)<\/pre>/)?.[1];
  if (code !== 0 || !outcome?.startsWith('PASS ')) throw new Error(outcome || errors.slice(-1600) || '浏览器未返回测试结果');
  console.log(path.basename(browser), outcome);
} finally {
  server.close();
  if (path.dirname(profile) === path.resolve(tmpdir()) && path.basename(profile).startsWith('100bv-test-')) {
    await rm(profile, {recursive:true, force:true, maxRetries:5, retryDelay:200});
  }
}
