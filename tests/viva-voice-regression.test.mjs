import test from 'node:test';
import assert from 'node:assert/strict';
import { createVivaVoice, speechRecognitionConstructor } from '../src/services/vivaVoice.js';
import { withVivaDeadline, normalizeVivaQuestions } from '../src/services/vivaRequests.js';
import { localizeData } from '../src/hooks/useI18n.js';

function fixture(options = {}) {
  const instances = [], states = [], transcripts = [], errors = [];
  class Recognition {
    constructor() { instances.push(this); }
    start() { if (options.startError) throw options.startError; }
    stop() { this.stopped = true; }
    abort() { this.aborted = true; }
  }
  const voice = createVivaVoice({
    Recognition, onState: (...a) => states.push(a),
    onTranscript: (...a) => transcripts.push(a), onError: e => errors.push(e),
    ...options,
  });
  return { voice, instances, states, transcripts, errors, Recognition };
}
const event = (...texts) => ({ resultIndex: 0, results: texts.map(transcript => Object.assign([{ transcript }], { isFinal: true })) });

test('recognition detects prefixed interface and unsupported browsers', () => {
  const f = fixture();
  assert.equal(speechRecognitionConstructor({webkitSpeechRecognition:f.Recognition}), f.Recognition);
  assert.equal(speechRecognitionConstructor({}), null);
  const unsupported = fixture({Recognition:null});
  unsupported.voice.start('q1','en');
  assert.deepEqual(unsupported.errors, ['unsupported']);
});

test('voice waits for start, preserves final transcript after stop and disallows overlaps', () => {
  const f = fixture();
  f.voice.start('q1', 'hi');
  const rec = f.instances[0];
  assert.equal(rec.lang, 'hi-IN');
  assert.equal(rec.continuous, false);
  assert.deepEqual(f.states.at(-1), ['q1','starting']);
  rec.onstart();
  assert.deepEqual(f.states.at(-1), ['q1','listening']);
  f.voice.stop();
  assert.equal(rec.stopped, true);
  assert.deepEqual(f.states.at(-1), ['q1','stopping']);
  f.voice.start('q2','en');
  assert.equal(f.instances.length, 1);
  rec.onresult(event('मेरा उत्तर'));
  rec.onresult(event('मेरा उत्तर','दूसरा भाग'));
  assert.deepEqual(f.transcripts, [['q1','मेरा उत्तर'],['q1','दूसरा भाग']]);
  rec.onend();
  assert.deepEqual(f.states.at(-1), [null,'idle']);
  assert.deepEqual(f.errors, []);
  f.voice.start('q2','en');
  const next = f.instances[1];
  assert.equal(next.lang, 'en-IN');
  rec.onend();
  rec.onresult(event('stale'));
  assert.deepEqual(f.states.at(-1), ['q2','starting']);
  assert.equal(f.transcripts.length, 2);
  f.voice.dispose();
  assert.equal(next.aborted, true);
});

test('permission, network and no-speech errors surface without blocking retries', () => {
  const f = fixture();
  for (const code of ['not-allowed','audio-capture','network']) {
    f.voice.start('q1','en');
    const rec = f.instances.at(-1);
    rec.onerror({error:code});
    rec.onend();
    assert.equal(f.errors.at(-1), code);
    assert.deepEqual(f.states.at(-1), [null,'idle']);
  }
  f.voice.start('q1','en');
  f.instances.at(-1).onend();
  assert.deepEqual(f.errors, ['not-allowed','audio-capture','network','no-speech']);
});

test('synchronous start failure is recoverable instead of leaving recording stuck', () => {
  const f = fixture({startError: Object.assign(new Error('denied'), {name:'NotAllowedError'})});
  f.voice.start('q1','en');
  assert.deepEqual(f.errors,['not-allowed']);
  assert.deepEqual(f.states.at(-1),[null,'idle']);
});

test('cleanup ignores transcripts from a previous question load or unmounted page', () => {
  const f = fixture();
  f.voice.start('q1','en');
  const rec = f.instances[0];
  f.voice.dispose();
  rec.onresult(event('stale'));
  rec.onerror({error:'network'});
  rec.onend();
  assert.deepEqual(f.transcripts, []);
  assert.deepEqual(f.errors, []);
});

test('hung start and stop recover via bounded timeout', async () => {
  const f = fixture({startTimeout: 5, stopTimeout: 5});
  f.voice.start('q1','en');
  await new Promise(resolve=>setTimeout(resolve, 20));
  assert.equal(f.errors.at(-1), 'start-timeout');
  f.voice.start('q1','en');
  f.instances.at(-1).onstart();
  f.voice.stop();
  await new Promise(resolve=>setTimeout(resolve, 20));
  assert.equal(f.errors.at(-1), 'stop-timeout');
  assert.deepEqual(f.states.at(-1), [null,'idle']);
});

test('Viva deadlines work without AbortSignal.timeout and preserve server errors', async () => {
  assert.equal(await withVivaDeadline(async signal => { assert.equal(signal.aborted,false); return 42; }, 100),42);
  await assert.rejects(withVivaDeadline(async () => { throw new Error('Gemini questions unavailable'); },100), /Gemini questions unavailable/);
  await assert.rejects(withVivaDeadline(async () => { throw new TypeError('Failed to fetch'); },100), /connect to the viva service/);
  await assert.rejects(withVivaDeadline(signal => new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')))),5), /timed out/);
});

test('Viva abort cancels the superseded request without misreporting a network failure', async () => {
  const controller = new AbortController();
  const promise = withVivaDeadline(signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')))),100,controller.signal);
  controller.abort();
  await assert.rejects(promise,{name:'AbortError'});
});

test('Viva question validation preserves canonical IDs and supports both languages', () => {
  const payload = {engine:'gemini', questions:[{id:'vq-1',prompt:{en:'Explain',hi:'समझाएँ'}},{id:'vq-2',prompt:'Edge case?'}]};
  const result = normalizeVivaQuestions(payload);
  assert.equal(localizeData(result.questions[0].prompt,'hi'),'समझाएँ');
  assert.equal(localizeData(result.questions[0].prompt,'en'),'Explain');
  assert.equal(result.questions[1].id,'vq-2');
  assert.throws(()=>normalizeVivaQuestions({questions:[]}),/No viva questions/);
  assert.throws(()=>normalizeVivaQuestions({questions:[{id:'a',prompt:{en:{bad:true}}}]}),/Invalid viva questions/);
  assert.throws(()=>normalizeVivaQuestions({questions:[{id:'a',prompt:'A'},{id:'a',prompt:'B'}]}),/Invalid viva questions/);
});
