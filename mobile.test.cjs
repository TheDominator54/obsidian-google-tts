const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const tick = () => new Promise((resolve) => setImmediate(resolve));
function fixture(selection = '**One.** Two.', text = 'One. Two. Three.') {
  const calls = [],
    notices = [],
    values = new Map(),
    actions = {},
    events = {},
    marks = [];
  function el(tag, opts = {}) {
    return {
      tag,
      textContent: opts.text,
      attrs: opts.attr || {},
      classes: new Set(),
      style: { setProperty() {} },
      createEl: el,
      createDiv: el,
      createSpan: el,
      setText(t) {
        this.textContent = t;
      },
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      addClass(k) {
        this.classes.add(k);
      },
      removeClass(k) {
        this.classes.delete(k);
      },
      toggleClass(k, v) {
        if (v) this.addClass(k);
        else this.removeClass(k);
      },
      remove() {
        this.removed = true;
      },
      addEventListener(k, fn) {
        this[k] = fn;
      },
      querySelectorAll() {
        return [];
      }
    };
  }
  class Audio {
    paused = true;
    currentTime = 0;
    async play() {
      this.paused = false;
      this.ended = false;
    }
    pause() {
      this.paused = true;
    }
    load() {
      this.unloaded = true;
    }
    removeAttribute() {}
  }
  const api = {
    Platform: { isMobile: true },
    Plugin: class {},
    PluginSettingTab: class {},
    FuzzySuggestModal: class {},
    Notice: class {
      constructor(message) {
        notices.push(message);
      }
    },
    setIcon(b, icon) {
      b.icon = icon;
    },
    requestUrl(options) {
      return new Promise((resolve) => calls.push({ options, resolve }));
    }
  };
  const ctx = {
    module: {},
    Intl,
    TextEncoder,
    atob,
    Audio,
    Blob,
    URL,
    clearTimeout,
    setTimeout,
    document: { body: el() },
    window: {},
    navigator: {
      mediaSession: {
        setActionHandler(k, v) {
          actions[k] = v;
        }
      }
    },
    require(name) {
      assert.equal(name, 'obsidian');
      return api;
    }
  };
  vm.runInNewContext(fs.readFileSync(__dirname + '/main.js', 'utf8'), ctx);
  const p = new ctx.module.exports();
  p.loadData = async () => ({ phoneSecret: 'test-id' });
  p.register =
    p.registerEvent =
    p.registerDomEvent =
    p.addSettingTab =
    p.addRibbonIcon =
    p.addCommand =
      () => {};
  const view = {
    file: { path: 'Article.md', basename: 'Article' },
    containerEl: el(),
    getMode: () => 'source',
    editor: {
      getSelection: () => selection,
      getValue: () => text,
      getCursor: () => ({ line: 0 }),
      lastLine: () => 10,
      scrollIntoView: (pos) => marks.push(pos.from.line)
    }
  };
  p.app = {
    secretStorage: { getSecret: () => 'test-only' },
    workspace: { on: (k, fn) => (events[k] = fn), getActiveViewOfType: () => view },
    loadLocalStorage: (k) => values.get(k),
    saveLocalStorage: (k, v) => values.set(k, v)
  };
  return { p, calls, notices, actions, values, view, marks };
}
function ok(seconds = 1) {
  const data = Buffer.alloc(48000 * seconds).toString('base64');
  return {
    status: 200,
    json: {
      candidates: [
        { content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data } }] } }
      ]
    }
  };
}
test('phone uses only Obsidian and web APIs, prefetches one passage and cleans up on unload', async () => {
  const { p, calls, actions, values } = fixture();
  await p.onload();
  await p.read();
  const player = p.player;
  assert.equal(calls.length, 0);
  const started = player.center.click();
  await tick();
  assert.match(calls[0].options.body, /One\./);
  assert.doesNotMatch(calls[0].options.body, /Two|test-only/);
  calls[0].resolve(ok());
  await started;
  assert.equal(player.center.icon, 'pause');
  assert.match(calls[1].options.body, /Two\./);
  assert.equal(calls.length, 2);
  actions.pause();
  assert.equal(player.center.icon, 'play');
  await player.center.click();
  assert.equal(player.center.icon, 'pause');
  player.audio.ended = true;
  const next = player.audio.onended();
  p.onunload();
  calls[1].resolve(ok());
  await next;
  assert.ok(player.audio.unloaded);
  assert.equal(actions.play, null);
  assert.equal(p.player, null);
  assert.equal(values.size, 0);
});
test('no key sends no note and quota errors allow retry', async () => {
  const { p, calls, notices } = fixture();
  await p.onload();
  await p.read();
  p.settings.phoneSecret = '';
  await p.player.toggle();
  assert.equal(calls.length, 0);
  assert.equal(notices.length, 1);
  p.settings.phoneSecret = 'test-id';
  const pending = p.player.toggle();
  calls[0].resolve({ status: 429 });
  await pending;
  assert.match(notices.at(-1), /quota/);
  assert.equal(p.player.center.disabled, false);
  p.onunload();
});
test('skip crosses passages, preserves paused state, and resumes per note', async () => {
  const { p, calls, view, marks } = fixture('', 'One.\n\nTwo.\n\nThree.');
  await p.onload();
  const started = p.launch.click();
  await tick();
  calls[0].resolve(ok(10));
  await started;
  const a = p.player;
  assert.equal(a.center.icon, 'pause');
  a.audio.currentTime = 1;
  a.pause();
  calls[1].resolve(ok(12));
  await a.next.click();
  assert.equal(a.index, 1);
  assert.equal(a.audio.currentTime, 6);
  assert.equal(a.playing, false);
  assert.equal(marks.at(-1), 2);
  await a.back.click();
  assert.equal(a.index, 0);
  assert.equal(a.audio.currentTime, 6);
  a.speed.click();
  assert.equal(a.audio.playbackRate, 1.25);
  a.fold.click();
  assert.ok(a.mini);
  a.close();
  await p.read();
  assert.equal(p.player.offset, 6);
  assert.equal(p.player.rate, 1.25);
  p.player.close();
  view.file.path = 'Other.md';
  await p.read();
  assert.equal(p.player.offset, 0);
  p.onunload();
});
test('scrub maps estimates to true audio length and completion clears bookmark', async () => {
  const { p, calls } = fixture('', 'Word.');
  await p.onload();
  await p.read();
  const a = p.player;
  const pending = a.jump(0.5);
  calls[0].resolve(ok(4));
  await pending;
  assert.equal(a.audio.currentTime, 2);
  assert.equal(a.total.textContent, '0:04');
  await a.toggle();
  a.audio.ended = true;
  a.audio.onended();
  assert.ok(a.finished);
  a.close();
  await p.read();
  assert.equal(p.player.offset, 0);
  p.onunload();
});
