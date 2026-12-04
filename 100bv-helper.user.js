// ==UserScript==
// @name         100BV 市场领包助手
// @namespace    100bv-helper
// @version      1.3.1
// @downloadURL  https://raw.githubusercontent.com/mueasier/100BV-Helper/main/100bv-helper.user.js
// @description  自动领取市场免费卡包，在浏览器之间备份、迁移和核对游戏存档。
// @match        https://laplace.live/100bv*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const onGamePage = () => /^\/100bv\/?$/.test(location.pathname);
  if (!onGamePage() || document.getElementById('bv-market-helper')) return;

  const shelfPeriod = 15 * 60_000;
  const basicPeriod = 5 * 60_000;
  const storageKey = '100bv-helper.tab.v1';
  const lockName = '100bv-helper.market';
  const unlockHint = '请先手动开包升至 2 级，解锁市场后再运行收集工具。';
  const normalize = value => (value || '').replace(/\s+/g, ' ').trim();
  const label = el => normalize(el?.getAttribute('aria-label') || el?.textContent);
  const shown = el => Boolean(el?.isConnected && el.getClientRects().length &&
    !el.closest('[hidden],[inert],[aria-hidden="true"]') && getComputedStyle(el).visibility !== 'hidden');
  const usable = el => shown(el) && !el.matches(':disabled,[aria-disabled="true"]');
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const clock = () => new Date().toLocaleTimeString('zh-CN', {hour12: false});

  const host = document.createElement('aside');
  host.id = 'bv-market-helper';
  document.body.append(host);
  const panel = host.attachShadow({mode: 'open'});
  panel.innerHTML = `
    <style>
      :host{position:fixed;right:max(8px,env(safe-area-inset-right));bottom:max(5.2rem,calc(env(safe-area-inset-bottom) + 4.6rem));z-index:49;font:14px/1.45 system-ui,sans-serif;color:#242132}
      section{max-width:min(18rem,75vw);background:#faf9ff;border:1px solid #bcb5cd;border-radius:12px;padding:8px 10px;box-shadow:0 2px 10px #20172e25}
      header{display:flex;align-items:center;justify-content:space-between;gap:12px}button{font:inherit;min-height:36px;background:#44396a;color:white;border:0;border-radius:7px;padding:0 12px;cursor:pointer}
      [data-expand]{width:44px;height:44px;padding:0;border-radius:50%;box-shadow:0 2px 8px #20172e33}
      [data-minimize]{background:transparent;color:#44396a;padding:0 4px}
      [data-notice]{position:absolute;bottom:100%;right:0;width:max-content;max-width:min(18rem,75vw);margin:0 0 6px;padding:6px 8px;border-radius:8px;background:#faf9ff;box-shadow:0 2px 8px #20172e33;pointer-events:none}
      p{margin:4px 0 0;font-size:12px;overflow-wrap:anywhere}p:empty{display:none}
      details{margin-top:5px}summary{cursor:pointer}details button{margin:4px 3px 0 0;font-size:12px}input{display:block;max-width:100%;margin-top:4px}label{display:block;margin-top:6px}button:disabled{opacity:.55}
    </style>
    <section id="helper-panel" aria-label="市场领包助手" hidden><header><strong>市场领包</strong><button type="button" data-toggle>开始</button><button type="button" data-minimize>收起</button></header>
    <p role="status">已暂停</p><p data-result></p>
    <details><summary>存档迁移</summary>
      <button type="button" data-export>导出当前存档</button><button type="button" data-backup>下载上次目标备份</button>
      <label>选择要导入的 JSON<input type="file" accept=".json,application/json"></label>
      <p data-transfer role="status"></p><a data-download hidden>另存 JSON 文件</a><button type="button" data-import hidden>备份并导入</button>
    </details></section>
    <button type="button" data-expand aria-label="展开已暂停的市场领包助手" title="展开已暂停的市场领包助手" aria-controls="helper-panel" aria-expanded="false">领包</button>
    <p data-notice role="status" hidden></p>`;
  const controls = panel.querySelector('#helper-panel');
  const toggle = panel.querySelector('[data-toggle]');
  const expand = panel.querySelector('[data-expand]');
  const minimize = panel.querySelector('[data-minimize]');
  const notice = panel.querySelector('[data-notice]');
  const status = panel.querySelector('[role=status]');
  const result = panel.querySelector('[data-result]');
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(storageKey)) || {}; } catch { /* Storage is optional. */ }
  let running = false;
  let generation = 0;
  let timer;
  let noticeTimer;
  let activeGeneration = null;
  let pressing = false;
  let quietUntil = 0;
  let pending = saved.pending || null;
  let lastResult = typeof saved.result === 'string' ? saved.result : '';
  result.textContent = lastResult;

  function setMinimized(compact) {
    clearTimeout(noticeTimer);
    notice.hidden = true;
    const moveFocus = panel.activeElement && (compact || panel.activeElement === expand);
    controls.hidden = compact;
    expand.hidden = !compact;
    expand.setAttribute('aria-expanded', String(!compact));
    minimize.hidden = running;
    if (moveFocus) (compact ? expand : toggle).focus({preventScroll: true});
  }
  expand.addEventListener('click', () => setMinimized(false));
  minimize.addEventListener('click', () => setMinimized(true));

  function persist() {
    try { sessionStorage.setItem(storageKey, JSON.stringify({running, pending, result: lastResult})); }
    catch { /* In-memory state still works for this page. */ }
  }
  function report(message) {
    lastResult = clock() + ' ' + message;
    result.textContent = lastResult;
    persist();
  }
  function stop(message, {keepOpen = false} = {}) {
    running = false;
    generation++;
    clearTimeout(timer);
    toggle.textContent = '开始';
    status.textContent = message;
    setMinimized(!keepOpen);
    if (!keepOpen && message !== '已暂停' && onGamePage()) {
      notice.hidden = false;
      notice.textContent = message;
      noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
    }
    persist();
  }

  function navigation() {
    const nav = document.querySelector('main nav[aria-label="游戏导航"]');
    if (!shown(nav)) return null;
    const buttons = [...nav.querySelectorAll('button')].filter(shown);
    const home = buttons.find(b => label(b) === '主页');
    const current = buttons.find(b => b.getAttribute('aria-current') === 'page');
    if (!home || !current) return null;
    return {main: nav.closest('main'), home, current,
      market: buttons.find(b => /^市场\s*\d*$/.test(label(b)))};
  }
  function marketSection(nav) {
    if (!nav?.market || nav.current !== nav.market) return null;
    const heading = [...nav.main.querySelectorAll('section > header h2')].find(h => shown(h) && label(h) === '市场');
    return heading?.closest('section') || null;
  }
  function inventory(nav) {
    if (!nav || nav.current !== nav.home) return null;
    const heading = [...nav.main.querySelectorAll('h2')].find(h => shown(h) && label(h) === '我的卡包');
    const section = heading?.closest('section');
    const opened = section?.textContent.match(/已拆\s*([\d,]+)\s*包/);
    if (!opened) return null;
    const counts = Object.create(null);
    const byKey = Object.create(null);
    for (const item of section.querySelectorAll('button[data-pack-key]')) {
      const match = label(item).match(/^(.+?)\s*·.*[×x]\s*([\d,]+)$/);
      if (!match) return null;
      const name = match[1].trim();
      const amount = Number(match[2].replaceAll(',', ''));
      counts[name] = (counts[name] || 0) + amount;
      if (amount > 0) byKey[item.dataset.packKey] = amount;
    }
    return {opened: Number(opened[1].replaceAll(',', '')), counts, byKey};
  }

  // Only navigate away from a positively identified idle home screen.
  function safeToNavigate(nav) {
    if (pressing || Date.now() < quietUntil) return false;
    if ([...document.querySelectorAll('dialog[open],[role="dialog"],[aria-modal="true"],[role="alertdialog"]')].some(shown)) return false;
    if ([...document.querySelectorAll('button')].some(b => label(b) === '我知道了' && shown(b))) return false;
    if (nav.current !== nav.home) return true;
    if (nav.main.querySelector('[data-opening="true"]')) return false;
    const stage = nav.main.querySelector('[data-vt-shake]');
    if (!shown(stage)) return false;
    const openButton = stage.querySelector('[data-opening="false"] button[aria-label^="打开"]');
    if (usable(openButton) && (openButton.hasAttribute('data-gl') || label(openButton).endsWith('包'))) return true;
    if (stage.querySelector('[data-opening]')) return false;
    if (/没有卡包|暂无卡包|没有可拆|卡包已用完/.test(stage.textContent)) return true;
    return stage.textContent.includes('卡包拆完了') && [...stage.querySelectorAll('button')].some(
      b => usable(b) && label(b) === '去市场领包');
  }
  function countdown(value) {
    const match = value.match(/(\d{1,2}):([0-5]\d)/);
    return match ? (Number(match[1]) * 60 + Number(match[2])) * 1000 : null;
  }
  function shelfRows(section) {
    return [...section.querySelectorAll('article[data-shelf][data-taken]')].filter(shown);
  }
  function rewardCard(section, type, title) {
    const card = section.querySelector('article[data-shelf="' + type + '"][data-ready]:not([data-taken])');
    if (!shown(card) || !title.test(normalize(card.querySelector('h3')?.textContent))) return null;
    const button = card.querySelector('button');
    if (!shown(button) || button.closest('article') !== card || label(button) !== '领取') return null;
    return {ready: card.dataset.ready, button, description: normalize(card.querySelector('p')?.textContent)};
  }
  function basicPack(section) {
    const basic = rewardCard(section, 'basic', /^基础包\s*×\s*5$/);
    const cooling = /^\d{1,2}:[0-5]\d\s*后可再领$/;
    if (basic) {
      if (basic.ready === 'true' && usable(basic.button)) return {button: basic.button};
      return basic.ready === 'false' && basic.button.disabled && cooling.test(basic.description)
        ? {delay: countdown(basic.description)} : null;
    }
    // Older markets placed the five-pack control outside the offer cards.
    for (const button of section.querySelectorAll('button')) {
      if (button.closest('article') || !shown(button)) continue;
      const name = label(button);
      if (name === '领取五个基础包' && usable(button)) return {button};
      if (button.disabled && cooling.test(name)) return {delay: countdown(name)};
    }
    return null;
  }
  function goldReward(section) {
    const gold = rewardCard(section, 'gold', /^黄金真实主播包$/);
    const match = gold?.description.match(/^等级\s*([1-9]\d*0)\s*(奖励|解锁)$/);
    if (!match) return null;
    const level = Number(match[1]);
    if (gold.ready === 'true' && match[2] === '奖励' && usable(gold.button)) return {level, button: gold.button};
    if (gold.ready === 'false' && match[2] === '解锁' && gold.button.disabled) return {level};
    return null;
  }
  function nextOffer(section) {
    for (const row of shelfRows(section)) {
      const name = normalize(row.querySelector('h3')?.textContent);
      const button = [...row.querySelectorAll('button')].find(b => usable(b) && label(b) === '领取');
      if (name && row.dataset.taken === 'false' && button) return {name, amount: 1, button, row};
    }
    const button = basicPack(section)?.button;
    if (button) return {name: '基础包', amount: 5, button};
    const gold = goldReward(section);
    return gold?.button ? {name: '黄金真实主播包', amount: 1, button: gold.button, goldLevel: gold.level} : null;
  }
  function nextDelay(section) {
    const shelf = countdown(section.querySelector('header')?.textContent || '');
    return 1000 + Math.min(shelf ?? 15_000, shelfPeriod, basicPack(section)?.delay ?? 15_000, basicPeriod);
  }

  // The journal is written before each claim. A reload or pause reconciles it
  // against inventory before any further claim is allowed.
  function reconcile(after) {
    const {before, expected} = pending;
    const names = new Set([...Object.keys(before.counts), ...Object.keys(expected), ...Object.keys(after.counts)]);
    const correct = before.opened === after.opened && [...names].every(name =>
      (after.counts[name] || 0) - (before.counts[name] || 0) === (expected[name] || 0));
    pending = null;
    if (!correct) {
      report('库存变化与本轮不符，请核对「我的卡包」。');
      stop('已暂停，核对库存后可重新开始。');
      return false;
    }
    report('已入库：' + Object.entries(expected).map(([name, n]) => name + ' ×' + n).join('、'));
    return true;
  }

  const cancelled = Symbol('cancelled');
  const blocked = Symbol('interaction');
  function guard(token) {
    if (!running || token !== generation || !onGamePage()) throw cancelled;
    const nav = navigation();
    if (!nav || !safeToNavigate(nav)) throw blocked;
    return nav;
  }
  async function waitFor(read, token, reason) {
    const until = Date.now() + 4000;
    do {
      if (!running || token !== generation || !onGamePage()) throw cancelled;
      const value = read();
      if (value) return value;
      await sleep(100);
    } while (Date.now() < until);
    throw new Error(reason);
  }
  async function go(where, token) {
    const nav = guard(token);
    const target = nav[where];
    if (!usable(target)) throw blocked;
    if (nav.current !== target) target.click();
    return waitFor(() => {
      const current = navigation();
      return where === 'home' ? inventory(current) : marketSection(current);
    }, token, '页面尚未就绪');
  }
  async function check(token) {
    let nav = navigation();
    if (!nav) {
      status.textContent = '等待中文游戏导航加载';
      return 1500;
    }
    if (!nav.market) {
      // The site renders a temporary navigation bar while loading the save.
      await sleep(1500);
      if (token !== generation || !onGamePage()) throw cancelled;
      nav = navigation();
      if (!nav) return 1500;
      if (!nav.market) {
        if (!/已拆\s*\d+\s*包|共\s*\d+\s*个奖杯|图鉴/.test(nav.main.querySelector('section')?.textContent || '')) return 1500;
        stop(unlockHint);
        return 0;
      }
    }
    guard(token);
    let before = inventory(nav);
    if (pending) {
      before = await go('home', token);
      if (!reconcile(before)) return 0;
    }
    let section = marketSection(navigation());
    if (!before && (!section || nextOffer(section))) {
      before = await go('home', token);
    }
    section = await go('market', token);
    let attempts = 0;
    while (attempts < 7) {
      section = marketSection(guard(token));
      if (!section) throw blocked;
      const offer = nextOffer(section);
      if (!offer) break;
      if (!before) return 200;
      pending ??= {before, expected: {}};
      pending.expected[offer.name] = (pending.expected[offer.name] || 0) + offer.amount;
      persist();
      status.textContent = '正在领取' + offer.name;
      // Each click has a market-specific completion signal before the next offer.
      offer.button.click();
      attempts++;
      await waitFor(() => {
        const current = marketSection(guard(token));
        if (!current) throw blocked;
        if (offer.row) return !current.contains(offer.row) || offer.row.dataset.taken === 'true';
        if (offer.goldLevel) return goldReward(current)?.level === offer.goldLevel + 10;
        return basicPack(current)?.delay != null;
      }, token, '领取结果待核对');
      // A replaced shelf is ambiguous. Reconcile inventory before touching it.
      if (offer.row && !section.contains(offer.row)) break;
    }
    const delay = nextOffer(section) ? 1000 : nextDelay(section);
    if (pending) {
      const after = await go('home', token);
      if (!reconcile(after)) return 0;
    }
    status.textContent = '下次检查 ' + new Date(Date.now() + delay).toLocaleTimeString('zh-CN', {hour12:false});
    return delay;
  }

  async function run() {
    if (!running) return;
    if (!onGamePage()) { stop('已离开游戏'); host.hidden = true; return; }
    if (activeGeneration !== null) return;
    clearTimeout(timer);
    const token = generation;
    activeGeneration = token;
    let delay = 1500;
    try {
      if (navigator.locks) {
        await navigator.locks.request(lockName, {ifAvailable:true}, async lock => {
          if (token !== generation) return;
          if (lock) delay = await check(token);
          else { status.textContent = '其他标签页正在检查市场'; delay = 5000; }
        });
      } else delay = await check(token);
    } catch (error) {
      if (token === generation && error !== cancelled) {
        if (error === blocked) status.textContent = '等待游戏操作结束';
        else if (pending) status.textContent = '正在重新核对库存';
        else { status.textContent = '等待页面就绪后重试'; delay = 5000; }
      }
    } finally {
      activeGeneration = null;
      if (running) timer = setTimeout(run, generation === token ? delay : 0);
    }
  }
  function start() {
    running = true;
    setMinimized(false);
    generation++;
    toggle.textContent = '暂停';
    status.textContent = '检查市场中';
    persist();
    run();
  }
  toggle.addEventListener('click', () => running ? stop('已暂停') : start());
  document.addEventListener('pointerdown', e => {
    if (e.isTrusted && e.target.closest?.('main')) pressing = true;
  }, true);
  function release() {
    if (pressing) quietUntil = Date.now() + 1000;
    pressing = false;
  }
  for (const event of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(event, release, true);
  function resume() { if (running && !document.hidden) run(); }
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  // The site's router can leave the game without replacing the document.
  new MutationObserver(() => {
    host.hidden = !onGamePage();
    if (host.hidden && running) stop('已离开游戏');
  }).observe(document.body, {childList:true, subtree:true});
  const gameKey = 'laplace:100bv:v1';
  const legacyKey = 'laplace:100bvtubers:v1';
  const verifyKey = '100bv-helper.verify.v1';
  const importSignal = '100bv-helper.imported.v1';
  const migration = panel.querySelector('details');
  const message = panel.querySelector('[data-transfer]');
  const fileInput = panel.querySelector('input[type=file]');
  const applyFile = panel.querySelector('[data-import]');
  let preview = null;

  function gameSave() {
    return localStorage.getItem(gameKey) ?? localStorage.getItem(legacyKey);
  }
  function parseSave(raw) {
    if (raw === null) throw new Error('此浏览器还没有游戏存档。');
    let s;
    try { s = JSON.parse(raw); } catch { throw new Error('文件不是有效的 JSON。'); }
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const count = n => Number.isSafeInteger(n) && n >= 0;
    if (s?.v !== 1 || !count(s.level) || s.level < 1 || !count(s.packsOpened) ||
        !record(s.inventory) || !Object.values(s.inventory).every(count) ||
        !Array.isArray(s.collection) || !s.collection.every(card => record(card) && ['real','fake'].includes(card.kind))) {
      throw new Error('无法识别 v1 游戏存档的等级、库存、图鉴或已拆包数。');
    }
    return s;
  }
  function summary(s) {
    const total = Object.values(s.inventory).reduce((sum, n) => sum + n, 0);
    return '库存 ' + total + ' 包，图鉴 ' + s.collection.length + ' 张，已拆 ' + s.packsOpened + ' 包';
  }
  function download(raw, prefix) {
    const link = panel.querySelector('[data-download]');
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    const url = URL.createObjectURL(new Blob([raw], {type:'application/json;charset=utf-8'}));
    link.href = url;
    link.download = prefix + '-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    link.hidden = false;
    link.click();
  }

  // IndexedDB has a separate quota from localStorage. Wait for transaction
  // completion so an aborted backup can never authorize overwriting the game.
  async function targetBackup(raw) {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('100bv-helper-backup', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('saves');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const writing = raw !== undefined;
        const tx = db.transaction('saves', writing ? 'readwrite' : 'readonly');
        const store = tx.objectStore('saves');
        if (writing) store.put(raw, 'previous');
        const read = store.get('previous');
        tx.oncomplete = () => resolve(read.result);
        tx.onabort = () => reject(tx.error || new Error('本机备份事务中断。'));
      });
    } finally { db.close(); }
  }
  function canonical(value) {
    return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  }
  async function fingerprint(s) {
    const bytes = new TextEncoder().encode(canonical([s.inventory, s.collection, s.packsOpened]));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  }
  panel.querySelector('[data-export]').onclick = () => {
    try {
      const raw = gameSave();
      const save = parseSave(raw);
      download(raw, '100bv-save');
      message.textContent = '已请求导出。' + summary(save);
    } catch (err) { message.textContent = err.message; }
  };
  panel.querySelector('[data-backup]').onclick = async () => {
    try {
      const raw = await targetBackup();
      if (raw === undefined) throw new Error('此浏览器尚无导入前备份。');
      download(raw, '100bv-before-import');
      message.textContent = '已请求下载导入前的目标存档。';
    } catch (err) { message.textContent = err.message; }
  };
  fileInput.onchange = async () => {
    preview = null;
    applyFile.hidden = true;
    const file = fileInput.files[0];
    if (!file) return;
    stop('迁移期间已暂停', {keepOpen: true});
    try {
      const raw = await file.text();
      if (file !== fileInput.files[0]) return;
      const incoming = parseSave(raw);
      const previous = gameSave();
      let target = '无现有存档';
      if (previous !== null) {
        try { target = summary(parseSave(previous)); }
        catch { target = '已有存档无法解析，将备份原文'; }
      }
      preview = {raw, previous, incoming};
      message.textContent = '本机：' + target + '。文件：' + summary(incoming) + '。确认后覆盖本机进度。';
      applyFile.hidden = false;
    } catch (err) { message.textContent = err.message; }
  };
  applyFile.onclick = async () => {
    if (!preview || applyFile.disabled) return;
    const {raw, previous, incoming} = preview;
    applyFile.disabled = fileInput.disabled = toggle.disabled = true;
    stop('迁移期间已暂停', {keepOpen: true});
    try {
      const expected = await fingerprint(incoming);
      async function commit() {
        const assertCurrent = () => {
          if (!onGamePage() || gameSave() !== previous) throw new Error('目标进度已变化，请重新选择文件。');
        };
        assertCurrent();
        if (previous !== null && previous !== raw && await targetBackup(previous) !== previous) {
          throw new Error('导入前备份回读失败。');
        }
        assertCurrent();
        // Record the expected result before writing. A reload can verify even
        // if this document disappears immediately after setItem succeeds.
        sessionStorage.setItem(verifyKey, expected);
        try {
          localStorage.setItem(importSignal, crypto.randomUUID());
          localStorage.setItem(gameKey, raw);
        } catch (err) {
          sessionStorage.removeItem(verifyKey);
          throw err;
        }
        if (localStorage.getItem(gameKey) !== raw) throw new Error('写入后原文不一致，请核对目标备份。');
        pending = null;
        lastResult = '';
        persist();
        location.reload();
      }
      if (navigator.locks) await navigator.locks.request(lockName, commit);
      else await commit();
    } catch (err) {
      message.textContent = '导入未完成：' + err.message;
      fileInput.value = '';
      preview = null;
      applyFile.hidden = true;
      applyFile.disabled = fileInput.disabled = toggle.disabled = false;
    }
  };
  window.addEventListener('storage', e => {
    if (e.key === importSignal) {
      pending = null;
      stop('其他标签页正在导入存档，自动领取已暂停');
    }
  });

  async function verifyImport(expected) {
    migration.open = true;
    toggle.disabled = fileInput.disabled = true;
    stop('导入后核对中', {keepOpen: true});
    try {
      const save = parseSave(gameSave());
      if (await fingerprint(save) !== expected) throw new Error('刷新后库存、图鉴内容或已拆数与文件不一致。');
      // A pending reveal is user-owned. In that case only verify saved data.
      if (save.pending?.opened) {
        report('已核对存档三项数据。开包进行中，跳过页面切换。' + summary(save));
        return;
      }
      const token = generation;
      async function observe(read) {
        for (let i = 0; i < 80 && generation === token && onGamePage(); i++) {
          const value = read();
          if (value) return value;
          await sleep(100);
        }
        throw new Error('游戏页面未显示匹配的数据，请检查简体中文主页和图鉴。');
      }
      const nav = await observe(navigation);
      if (nav.current !== nav.home && usable(nav.home)) nav.home.click();
      await observe(() => {
        const stock = inventory(navigation());
        const activePacks = Object.fromEntries(Object.entries(save.inventory).filter(([,n]) => n > 0));
        return stock && stock.opened === save.packsOpened && canonical(stock.byKey) === canonical(activePacks);
      });
      const current = navigation();
      const gallery = [...current.home.closest('nav').querySelectorAll('button')].find(b => label(b) === '图鉴');
      if (!usable(gallery) || pressing || current.main.querySelector('[data-opening="true"]') ||
          [...document.querySelectorAll('dialog[open],[role=dialog],[aria-modal=true]')].some(shown)) {
        throw new Error('请在游戏空闲时核对图鉴。');
      }
      gallery.click();
      await observe(() => {
        const n = navigation();
        if (label(n?.current) !== '图鉴') return false;
        const m = n.main.querySelector('section')?.textContent.match(/已集齐\s*([\d,]+)\s*张/);
        return m && Number(m[1].replaceAll(',', '')) === save.collection.length;
      });
      if (await fingerprint(parseSave(gameSave())) !== expected) throw new Error('页面核对期间游戏存档发生变化。');
      report('迁移核对通过。' + summary(save));
    } catch (err) {
      report('迁移核对未通过。' + err.message + ' 可下载上次目标备份。');
    } finally {
      sessionStorage.removeItem(verifyKey);
      message.textContent = '';
      status.textContent = '已暂停';
      toggle.disabled = fileInput.disabled = false;
    }
  }
  let verification;
  try { verification = sessionStorage.getItem(verifyKey); } catch { /* Normal collecting still works. */ }
  if (verification) {
    pending = null;
    verifyImport(verification);
  } else if (saved.running === true) start();
})();
