// Two installed browsers, separate temporary profiles, real file download and upload.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const root = await mkdtemp(path.join(tmpdir(), '100bv-migration-'));
const downloads = path.join(root, 'downloads');
await mkdir(downloads);
const fixture = await readFile(new URL('./migration.html', import.meta.url));
const script = await readFile(new URL('../100bv-helper.user.js', import.meta.url));
const server = createServer((req, res) => {
  const route = req.url.split('?')[0];
  if (route === '/100bv') res.writeHead(200, {'Content-Type':'text/html;charset=utf-8'}).end(fixture);
  else if (route === '/100bv-helper.user.js') res.writeHead(200, {'Content-Type':'text/javascript;charset=utf-8'}).end(script);
  else res.writeHead(404).end();
});
await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browsers = [];
async function until(read, description, timeout=20000) {
  const deadline = Date.now() + timeout;
  do {
    const value = await read();
    if (value) return value;
    await sleep(80);
  } while (Date.now() < deadline);
  throw new Error('等待超时：' + description);
}
async function launch(bin, name, suffix) {
  const profile = path.join(root,name);
  await mkdir(profile);
  const child = spawn(bin, ['--headless','--disable-gpu','--disable-background-networking',
    ...(name === 'edge' ? ['--edge-skip-compat-layer-relaunch'] : []),
    '--no-first-run','--disable-extensions','--no-default-browser-check','--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,base+'/100bv'+suffix],
    {windowsHide:true,stdio:'ignore'});
  const closed = once(child,'close');
  closed.catch(() => {});
  browsers.push({child,closed});
  const port = await until(async () => {
    try { return (await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; }
    catch (e) { if (child.exitCode !== null || e.code !== 'ENOENT') throw e; }
  },name);
  const tab = await until(async () => (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json())
    .find(t => t.type === 'page' && t.url.startsWith(base)), '本机测试页');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws,'open');
  let seq = 0;
  const calls = new Map();
  ws.onmessage = ({data}) => {
    const msg = JSON.parse(data);
    const call = calls.get(msg.id);
    if (!call) return;
    calls.delete(msg.id);
    if (msg.error) call.reject(new Error(msg.error.message)); else call.resolve(msg.result);
  };
  function send(method, params={}) {
    return new Promise((resolve,reject) => {
      calls.set(++seq,{resolve,reject});
      ws.send(JSON.stringify({id:seq,method,params}));
    });
  }
  async function evaluate(expression, byValue=true) {
    const r = await send('Runtime.evaluate',{expression,returnByValue:byValue,userGesture:true,awaitPromise:true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return byValue ? r.result.value : r.result.objectId;
  }
  const ui = "document.querySelector('#bv-market-helper')?.shadowRoot";
  const item = selector => ui+'?.querySelector('+JSON.stringify(selector)+')';
  const click = selector => evaluate(item(selector)+'.click()');
  const content = selector => evaluate(item(selector)+'?.textContent');
  async function choose(filename) {
    const objectId = await evaluate(item('input[type=file]'),false);
    await send('DOM.setFileInputFiles',{objectId,files:[filename]});
  }
  await until(() => evaluate('Boolean('+ui+')'),'助手启动');
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  return {send,evaluate,click,content,choose,item};
}
async function downloaded(prefix) {
  return until(async () => {
    const f = (await readdir(downloads)).find(s => s.startsWith(prefix+'-') && s.endsWith('.json'));
    return f && path.join(downloads,f);
  },prefix);
}
const readGame = "localStorage.getItem('laplace:100bv:v1') ?? localStorage.getItem('laplace:100bvtubers:v1')";
async function importFile(tab,file) {
  await tab.choose(file);
  await until(() => tab.evaluate(tab.item('[data-import]')+'?.hidden === false'),'导入预览');
  await tab.evaluate('window.testBeforeReload=true');
  await tab.click('[data-import]');
}
async function waitReport(tab, text, selector='[data-result]') {
  return until(async () => {
    try { return await tab.evaluate('!window.testBeforeReload && ' + tab.item(selector)+'?.textContent.includes('+JSON.stringify(text)+')'); }
    catch (err) { if (!/context|navigat/i.test(err.message)) throw err; }
  }, text);
}
try {
  const chrome = await launch(process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe','chrome','?source');
  const edge = await launch(process.env.EDGE_BIN || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','edge','');
  const src = await chrome.evaluate(readGame), dst = await edge.evaluate(readGame);
  assert.notEqual(src,dst);
  await chrome.click('[data-expand]');
  await chrome.click('[data-toggle]');
  await chrome.evaluate('window.testBeforeReload=true');
  await chrome.send('Page.reload');
  await waitReport(chrome,'暂停','[data-toggle]');
  await chrome.click('[data-toggle]');
  console.log('PASS 运行中的标签页刷新后恢复自动领取');
  await chrome.click('[data-export]');
  const incoming = await downloaded('100bv-save');
  assert.equal(await readFile(incoming,'utf8'),src);

  const badFile = path.join(root,'invalid.json');
  await writeFile(badFile,'{"v":2}');
  await edge.choose(badFile);
  await until(async () => (await edge.content('[data-transfer]')).includes('无法识别'),'拒绝错误版本');
  assert.equal(await edge.evaluate(readGame),dst);
  // Exercise a failed durable backup before permitting a real import.
  await edge.evaluate("window.savedPut=IDBObjectStore.prototype.put; IDBObjectStore.prototype.put=function(){throw new Error('模拟配额不足')}");
  await importFile(edge,incoming);
  await until(async () => (await edge.content('[data-transfer]')).includes('导入未完成'),'备份失败');
  assert.equal(await edge.evaluate(readGame),dst);
  await edge.evaluate('IDBObjectStore.prototype.put=window.savedPut');

  await importFile(edge,incoming);
  await waitReport(edge,'迁移核对通过');
  assert.match(await edge.content('[data-result]'),/库存 13 包，图鉴 3 张，已拆 23 包/);
  assert.equal(await edge.evaluate(readGame),src);
  await edge.click('[data-backup]');
  const backup = await downloaded('100bv-before-import');
  assert.equal(await readFile(backup,'utf8'),dst);
  // Reverse direction, using the target's backup as an ordinary portable file.
  await importFile(chrome,backup);
  await waitReport(chrome,'迁移核对通过');
  assert.equal(await chrome.evaluate(readGame),dst);
  // Use the same DOMStorage interface as the DevTools Application panel,
  // on a fresh document with no userscript and no access to the OS clipboard.
  await chrome.send('Page.navigate',{url:base+'/100bv?plain'});
  await until(() => chrome.evaluate("location.search==='?plain' && document.readyState==='complete' && !document.querySelector('#bv-market-helper')"),'无脚本游戏页');
  await chrome.send('DOMStorage.enable');
  const {entries} = await chrome.send('DOMStorage.getDOMStorageItems',{storageId:{securityOrigin:base,isLocalStorage:true}});
  const values = new Map(entries);
  const plain = path.join(root,'without-userscript.json');
  await writeFile(plain,values.get('laplace:100bv:v1') ?? values.get('laplace:100bvtubers:v1'),'utf8');
  await importFile(edge,plain);
  await waitReport(edge,'迁移核对通过');
  assert.equal(await edge.evaluate(readGame),dst);
  // A page that loaded a different collection must never report success.
  await edge.evaluate("sessionStorage.setItem('fixture.mismatch','yes')");
  await importFile(edge,incoming);
  await waitReport(edge,'迁移核对未通过');
  for (const t of [chrome,edge]) assert.equal(await t.evaluate("sessionStorage.getItem('fixture.opened')"),null);
  console.log('PASS Chrome → Edge 文件迁移，Edge 备份 → Chrome，无油猴存储面板导出再导入，刷新后三项核对，原文一致，异常备份、错误版本与图鉴不符，零开包');
} finally {
  for (const {child} of browsers) child.kill();
  await Promise.allSettled(browsers.map(b => b.closed));
  server.close();
  if (path.dirname(root) === path.resolve(tmpdir()) && path.basename(root).startsWith('100bv-migration-')) {
    await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:250});
  }
}
