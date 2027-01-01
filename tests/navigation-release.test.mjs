import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { DICTIONARY } from '../src/hooks/useI18n.js';
import { ASSESSMENT_STEPS, candidateJourneyGuide } from '../src/services/navigationLabels.js';
import { candidateStageBlock } from '../src/services/workflowRules.js';

test('both languages use the same five labels in landing, rail, sidebar and route titles', () => {
  for (const lang of ['en','hi']) {
    const t = DICTIONARY[lang];
    assert.equal(t.landing.howItWorks.steps.length, 5);
    ASSESSMENT_STEPS.forEach(({key,to}, i) => {
      assert.equal(t.shell.steps[key], t.shell.navItems[key]);
      assert.equal(t.landing.howItWorks.steps[i].title, t.shell.steps[key]);
      if (key !== 'submit') assert.equal(t.shell.routes[to], t.shell.steps[key]);
    });
    assert.equal(t.proof.publishReview, t.shell.steps.submit);
    assert.equal(t.recruiter.dashboardTitle, t.shell.routes['/recruiter/dashboard']);
    assert.equal(t.recruiter.comparisonTitle, t.shell.routes['/recruiter/comparison']);
    assert.equal(t.recruiter.revealTitle, t.shell.routes['/recruiter/reveal']);
    assert.equal(t.viva.title,t.shell.navItems.viva);
    assert.equal(t.proof.pageTitle,t.shell.navItems.proof);
  }
});
test('next-step guide identifies unfinished review and prerequisite links stay gated', () => {
  assert.match(candidateJourneyGuide([true,true,true,true,false]), /not yet visible/);
  assert.match(candidateJourneyGuide([true,true,true,true,true]), /Submitted for review/);
  assert.match(candidateJourneyGuide([true,true,false,false,false]), /speaking or typing/);
  assert.match(candidateStageBlock({}, ASSESSMENT_STEPS[4].to, 'hi'), /पहले/);
});
function harness() {
  const handlers = {}, deleted = [], added = [], puts = [], fetches = [];
  const cache = {addAll:async reqs=>added.push(...reqs),match:async key=>key==='/index.html'?new Response('<script src="/assets/main-test.js"></script>'):undefined,put:async (...args)=>puts.push(args)};
  const self = {location:{origin:'https://example.test'},addEventListener:(n,f)=>handlers[n]=f,clients:{claim:async()=>{} }};
  let offline=false;
  vm.runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,Request,Response,URL,Set,caches:{open:async()=>cache,keys:async()=>['beyondcampus-pwa-v2','draft-cache'],delete:async k=>deleted.push(k)},fetch:async (r,o)=>{fetches.push([r,o]);if(offline)throw Error('offline');return new Response('online')}});
  const life = async name=>{let p;handlers[name]({waitUntil:v=>p=v});await p;};
  const request = async (path,mode='navigate',method='GET')=>{let p;handlers.fetch({request:{url:'https://example.test'+path,mode,method},respondWith:v=>p=v});return p;};
  return {life,request,added,deleted,puts,fetches,setOffline:()=>offline=true};
}
test('worker precaches matching release fresh and only deletes its old shell caches',async()=>{
  const h=harness();await h.life('install');assert.ok(h.added.some(r=>r.url.endsWith('/assets/main-test.js')));
  assert.ok(h.added.every(r=>r.cache==='reload'));
  await h.life('activate');assert.deepEqual(h.deleted,['beyondcampus-pwa-v2']);
});
test('worker checks navigation online, never caches auth routes, and falls back offline',async()=>{
  const h=harness();assert.equal(await (await h.request('/login?token=x')).text(),'online');
  assert.equal(h.fetches[0][1].cache,'no-cache');assert.equal(h.puts.length,0);
  assert.equal(await h.request('/api/v1/profile','cors'),undefined);
  assert.equal(await h.request('/candidate/task','navigate','POST'),undefined);
  h.setOffline();assert.match(await (await h.request('/candidate/task')).text(),/main-test/);
});
