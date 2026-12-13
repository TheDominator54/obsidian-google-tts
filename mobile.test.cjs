const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function fixture() {
  const calls = [], sources = [], notices = [];
  const el = () => ({
    createEl: el, createDiv: el, setText(t){this.text=t;}, setAttribute(){}, empty(){},
    addEventListener(_, fn){this.click=fn;}
  });
  const api = {
    Platform: {isMobile: true}, Plugin: class {}, PluginSettingTab: class {},
    FuzzySuggestModal: class {}, Modal: class {
      constructor(app){this.app=app;this.contentEl=el();}
      setTitle(){} open(){this.onOpen();} close(){this.onClose();}
    },
    Notice: class {constructor(t){notices.push(t);}},
    setIcon(button,icon){button.icon=icon;},
    requestUrl(options){return new Promise(resolve=>calls.push({options,resolve}));}
  };
  class AudioContext {
    async resume(){this.state='running';}
    async suspend(){this.state='suspended';}
    async close(){this.state='closed';}
    createBuffer(_,size,rate){assert.equal(rate,24000);return {getChannelData:()=>new Float32Array(size)};}
    createBufferSource(){const s={connect(){},disconnect(){},start(){},stop(){}};sources.push(s);return s;}
  }
  const ctx={module:{},Intl,TextEncoder,atob,AudioContext,require(name){assert.equal(name,'obsidian');return api;}};
  vm.runInNewContext(fs.readFileSync(__dirname+'/main.js','utf8'),ctx);
  const p=new ctx.module.exports();
  p.loadData=async()=>({phoneSecret:'test-id'});
  p.addSettingTab=p.addRibbonIcon=p.addCommand=()=>{};
  p.app={secretStorage:{getSecret:()=> 'test-only'},workspace:{getActiveViewOfType:()=>({
    file:{}, editor:{getSelection:()=> '**One.** Two.'}
  })}};
  return {p,calls,sources,notices};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const ok={status:200,json:{candidates:[{content:{parts:[{inlineData:{mimeType:'audio/L16;codec=pcm;rate=24000',data:'AAABAA=='}}]}}]}};
test('phone runs without Node modules and plays only on explicit request',async()=>{
  const {p,calls,sources}=fixture();
  await p.onload();await p.read();
  const player=p.player;
  assert.equal(calls.length,0);
  const started=player.center.click();await tick();
  assert.match(calls[0].options.body,/One\./);
  assert.doesNotMatch(calls[0].options.body,/Two|test-only/);
  calls[0].resolve(ok);await started;
  assert.equal(player.center.icon,'pause');
  await player.center.click();assert.equal(player.center.icon,'play');
  await player.center.click();assert.equal(player.center.icon,'pause');
  const next=sources[0].onended();await tick();
  assert.match(calls[1].options.body,/Two\./);
  p.onunload();calls[1].resolve(ok);await next;
  assert.equal(sources.length,1);assert.equal(player.context.state,'closed');
});
test('no key sends no note and quota errors allow retry',async()=>{
  const {p,calls,notices}=fixture();await p.onload();await p.read();
  p.settings.phoneSecret='';await p.player.toggle();
  assert.equal(calls.length,0);assert.equal(notices.length,1);
  p.settings.phoneSecret='test-id';
  const pending=p.player.toggle();await tick();calls[0].resolve({status:429});await pending;
  assert.match(p.player.state.text,/quota/);assert.equal(p.player.center.disabled,false);
  p.onunload();
});
