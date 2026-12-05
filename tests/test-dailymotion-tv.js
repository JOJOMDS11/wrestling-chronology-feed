'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const scriptPath = path.join(__dirname, '..', 'assets', 'push2fast', 'dailymotion-tv.js');
const cssPath = path.join(__dirname, '..', 'assets', 'push2fast', 'dailymotion-tv.css');
const source = fs.readFileSync(scriptPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');

function makeHarness(userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36', search = '') {
  const timers = new Map();
  const listeners = new Map();
  const documentListeners = new Map();
  let nextTimer = 1;
  let mutationCallback = null;

  class ClassList {
    constructor() { this.values = new Set(); }
    add(value) { this.values.add(value); }
    remove(value) { this.values.delete(value); }
    contains(value) { return this.values.has(value); }
    toggle(value, force) {
      const shouldAdd = force === undefined ? !this.values.has(value) : !!force;
      if (shouldAdd) this.values.add(value); else this.values.delete(value);
      return shouldAdd;
    }
  }

  class FakeElement {
    constructor(tagName, id = '') {
      this.tagName = tagName.toUpperCase();
      this.id = id;
      this.children = [];
      this.parentNode = null;
      this.attributes = {};
      this.dataset = {};
      this.classList = new ClassList();
      this.listeners = new Map();
      this.hidden = false;
      this.disabled = false;
      this.textContent = '';
      this.type = '';
      this._src = '';
    }
    get src() { return this._src; }
    set src(value) { this._src = String(value); this.attributes.src = this._src; }
    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if (name === 'src') this.src = String(value);
    }
    getAttribute(name) { return this.attributes[name] ?? null; }
    removeAttribute(name) {
      delete this.attributes[name];
      if (name === 'src') this._src = '';
    }
    append(...nodes) {
      for (const node of nodes) {
        node.parentNode = this;
        this.children.push(node);
      }
    }
    removeChild(node) {
      this.children = this.children.filter(child => child !== node);
      node.parentNode = null;
      return node;
    }
    addEventListener(name, callback) {
      const rows = this.listeners.get(name) || [];
      rows.push(callback);
      this.listeners.set(name, rows);
    }
    dispatch(name, event = {}) {
      for (const callback of this.listeners.get(name) || []) callback({ target: this, ...event });
    }
    click() { if (!this.disabled) this.dispatch('click', { preventDefault() {}, stopPropagation() {} }); }
    focus() { document.activeElement = this; }
    descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  }

  const stage = new FakeElement('div', 'jwStage');
  const frame = new FakeElement('iframe', 'jwFrame');
  frame.hidden = true;
  const body = new FakeElement('body');
  const document = {
    body,
    activeElement: null,
    fullscreenElement: null,
    webkitFullscreenElement: null,
    getElementById(id) { return id === 'jwStage' ? stage : id === 'jwFrame' ? frame : null; },
    createElement(tag) { return new FakeElement(tag); },
    addEventListener(name, callback) {
      const rows = documentListeners.get(name) || [];
      rows.push(callback);
      documentListeners.set(name, rows);
    },
    async exitFullscreen() {
      this.fullscreenElement = null;
      for (const callback of documentListeners.get('fullscreenchange') || []) callback();
    }
  };
  stage.requestFullscreen = async function () {
    document.fullscreenElement = stage;
    for (const callback of documentListeners.get('fullscreenchange') || []) callback();
  };
  const window = {
    JOJO_DAILYMOTION_TV: {},
    addEventListener(name, callback) {
      const rows = listeners.get(name) || [];
      rows.push(callback);
      listeners.set(name, rows);
    }
  };
  class FakeMutationObserver {
    constructor(callback) { mutationCallback = callback; }
    observe() {}
    disconnect() {}
  }
  const context = {
    window, document, URL, navigator: { userAgent }, location: { href: 'https://jojo.example/watch' + search, search },
    MutationObserver: FakeMutationObserver,
    setTimeout(callback) { const id = nextTimer++; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); },
    console
  };
  vm.runInNewContext(source, context, { filename: scriptPath });
  return {
    stage, frame, body, document, window, timers, listeners,
    inspect() { if (mutationCallback) mutationCallback([]); },
    runTimers() { const rows = [...timers.values()]; timers.clear(); rows.forEach(fn => fn()); },
    key(key, keyCode = 0) {
      let prevented = false;
      const event = { key, keyCode, preventDefault() { prevented = true; }, stopPropagation() {} };
      for (const callback of listeners.get('keydown') || []) callback(event);
      return prevented;
    },
    pointerMove() { for (const callback of listeners.get('pointermove') || []) callback({}); },
    buttons() { return stage.descendants().filter(node => node.tagName === 'BUTTON'); }
  };
}

const desktop = makeHarness();
assert.equal(desktop.window.JOJO_DAILYMOTION_TV.isTvRuntime(), false, 'desktop browser must not enter TV mode');
assert.equal(desktop.body.classList.contains('jw-tv-runtime'), false, 'desktop must retain the PC layout marker');
desktop.frame.hidden = false;
desktop.frame.setAttribute('src', 'https://word.onnext.site/dailymotion/live/player/11/3');
desktop.inspect();
assert.equal(desktop.body.classList.contains('jw-dailymotion-tv'), false, 'desktop keeps the normal PC layout and chat');
assert.equal(desktop.buttons().length, 0, 'desktop does not receive TV remote controls');

const androidChrome = makeHarness('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36');
assert.equal(androidChrome.window.JOJO_DAILYMOTION_TV.isTvRuntime(), false, 'ordinary Android mobile browser must not enter TV mode');
assert.equal(androidChrome.body.classList.contains('jw-tv-runtime'), false, 'ordinary Android mobile must keep the PC layout');

const explicitTv = makeHarness('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36', '?jojo_tv=1');
assert.equal(explicitTv.window.JOJO_DAILYMOTION_TV.isTvRuntime(), true, 'explicit native TV marker is supported');
assert.equal(explicitTv.body.classList.contains('jw-tv-runtime'), true, 'explicit native TV marker preserves the TV layout');
const smartTv = makeHarness('Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/2.1 TV Safari/537.36');
assert.equal(smartTv.window.JOJO_DAILYMOTION_TV.isTvRuntime(), true, 'Smart TV browser must enter TV mode');
assert.equal(smartTv.body.classList.contains('jw-tv-runtime'), true, 'Smart TV browser must keep the TV layout before a Dailymotion route loads');


const h = makeHarness('Mozilla/5.0 (Linux; Android 12; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36');
assert.equal(h.window.JOJO_DAILYMOTION_TV.isTvRuntime(), true, 'native Android WebView must enter TV mode');
assert.equal(h.body.classList.contains('jw-tv-runtime'), true, 'native Android WebView must use the TV layout');

const first = h.window.JOJO_DAILYMOTION_TV.parseRoute('https://word.onnext.site/dailymotion/live/player/11/3');
assert.ok(first, 'word.onnext.site route must be recognized');
assert.equal(first.channelId, '11');
assert.equal(first.selected, 3);
assert.deepEqual([first.urls[1], first.urls[2], first.urls[3]], [
  'https://word.onnext.site/dailymotion/live/player/11/1',
  'https://word.onnext.site/dailymotion/live/player/11/2',
  'https://word.onnext.site/dailymotion/live/player/11/3'
]);

const second = h.window.JOJO_DAILYMOTION_TV.parseRoute('https://ubuntu.fromthyheart.site/dailymotion/live/player/4/3');
assert.ok(second, 'ubuntu.fromthyheart.site route must be recognized');
assert.equal(second.channelId, '4');
assert.equal(second.selected, 3);
assert.equal(second.urlFor(2), 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/2');

const future = h.window.JOJO_DAILYMOTION_TV.parseRoute('https://any-new-domain.example/dailymotion/live/player/event_204/1?quality=auto');
assert.ok(future, 'future domains/events must work without a host or event allow-list');
assert.equal(future.urlFor(3), 'https://any-new-domain.example/dailymotion/live/player/event_204/3?quality=auto');

for (const invalid of [
  'http://word.onnext.site/dailymotion/live/player/11/3',
  'https://word.onnext.site:8443/dailymotion/live/player/11/3',
  'https://user:pass@word.onnext.site/dailymotion/live/player/11/3',
  'https://word.onnext.site/dailymotion/live/player/11/4',
  'https://word.onnext.site/dailymotion/player/11/3',
  'https://word.onnext.site/dailymotion/live/player/11/3#fragment'
]) assert.equal(h.window.JOJO_DAILYMOTION_TV.parseRoute(invalid), null, 'unsafe/unsupported route rejected: ' + invalid);

h.frame.hidden = false;
h.frame.setAttribute('src', 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/3');
h.inspect();
assert.ok(h.body.classList.contains('jw-dailymotion-tv'), 'TV mode activates for the live player');
assert.equal(h.frame.src, 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/3');

const buttons = h.buttons();
const player1 = buttons.find(button => button.dataset.player === '1');
const player2 = buttons.find(button => button.dataset.player === '2');
assert.ok(player1 && player2, 'Player 1 and Player 2 controls exist');
player1.click();
assert.equal(h.frame.src, 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/1');
h.inspect();
player2.click();
assert.equal(h.frame.src, 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/2');
h.inspect();

assert.equal(h.key('ArrowRight'), true);
assert.equal(h.key('Enter'), true);
assert.equal(h.frame.src, 'https://ubuntu.fromthyheart.site/dailymotion/live/player/4/3');
h.inspect();

assert.equal(h.key('ArrowUp'), true);
assert.equal(h.key('Enter'), true);
assert.equal(h.document.fullscreenElement, h.stage, 'fullscreen control invokes the stage Fullscreen API');

assert.equal(h.key('BrowserBack', 10009), true);
assert.equal(h.document.fullscreenElement, null);
assert.equal(h.stage.dataset.dmControls, 'visible');

h.runTimers();
assert.equal(h.stage.dataset.dmControls, 'hidden', 'controls auto-hide after inactivity');
h.pointerMove();
assert.equal(h.stage.dataset.dmControls, 'visible', 'controls return on pointer activity');

assert.equal([h.frame, ...h.stage.descendants()].filter(node => node.tagName === 'IFRAME').length, 1);
h.frame.hidden = true;
h.inspect();
assert.equal(h.body.classList.contains('jw-dailymotion-tv'), false);
assert.equal(h.body.classList.contains('jw-tv-runtime'), true, 'leaving the Dailymotion route must not remove the generic TV layout marker');
assert.equal(h.stage.children.length, 0);

for (const selector of ['.jw-topbar', '.jw-event-head', '#jwTitleLive', '#jwPlayerChoices', '#jwChatColumn', '.jw-player-tools']) {
  assert.ok(css.includes(selector), 'TV stylesheet hides ' + selector);
}
assert.ok(source.includes("window.addEventListener('keydown', onRemoteKey, true)"));
assert.ok(source.includes('const IDLE_MS = 4500'));
assert.ok(!source.includes('contentDocument') && !source.includes('contentWindow.document'), 'cross-origin iframe internals are never accessed');

console.log('OK: Dailymotion TV global route, three players, remote, fullscreen, auto-hide, and cleanup tests passed.');
