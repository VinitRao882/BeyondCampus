import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeJobCatalog, jobStageLabel, pipelinePhase, isApplicationRequired, applicationRequiredMessage } from '../src/services/jobPipeline.js';

test('job catalog uses current own application state and keeps closed applications visible', () => {
  const open = {id:'a',status:'open'}, closed = {id:'b',status:'closed'};
  const app = {job:closed,stage:'accepted'};
  assert.deepEqual(mergeJobCatalog([open],[app]),[
    {job:open,application:null},{job:closed,application:app},
  ]);
  assert.equal(mergeJobCatalog([{...closed,status:'open'}],[app])[0].job.status,'closed');
});

test('job stages have English and Hindi labels without guessing unknown states', () => {
  for (const stage of ['applied','assessed','shortlisted','not_shortlisted','invited','accepted','declined','expired','assessment_closed']) {
    assert.notEqual(jobStageLabel(stage,'en'),'Status unavailable');
    assert.match(jobStageLabel(stage,'hi'),/[\u0900-\u097f]/u);
  }
  assert.equal(jobStageLabel('unknown','en'),'Status unavailable');
});

test('job clients use online no-store requests without offline/mock application fallback', () => {
  const code=readFileSync(new URL('../src/services/api.js',import.meta.url),'utf8').split('// Private recruitment workflow:')[1];
  assert.equal((code.match(/cache: 'no-store'/g)||[]).length,7);
  assert.doesNotMatch(code,/localStorage|idb-keyval|USE_MOCK_API/);
});

test('paused admissions hide posting while existing recruiter closure remains reachable', () => {
  const code = readFileSync(new URL('../src/components/RecruiterJobs.jsx',import.meta.url),'utf8');
  assert.match(code,/data\?\.admissionsEnabled \? <form/);
  assert.match(code,/New job postings and applications are paused/);
  assert.match(code,/job\.status==='open' && <button[^>]*onClick=\{\(\)=>close\(job\)\}/);
});

test('pipeline failures are terminal for the request and retry or selection invalidates stale applicant results', () => {
  const failure={jobId:'a',refresh:'0:0',status:'error'};
  assert.equal(pipelinePhase(null,'a','0:0'),'loading');
  assert.equal(pipelinePhase(failure,'a','0:0'),'error');
  assert.equal(pipelinePhase(failure,'a','0:1'),'loading');
  assert.equal(pipelinePhase(failure,'b','0:0'),'loading');
  assert.equal(pipelinePhase({jobId:'a',refresh:'0:1',status:'ready'},'a','0:1'),'ready');
  assert.equal(pipelinePhase(failure,'','0:0'),'idle');
  const ui=readFileSync(new URL('../src/components/RecruiterJobs.jsx',import.meta.url),'utf8');
  assert.match(ui,/phase === 'error'/);
  assert.match(ui,/setPipelineRefresh\(n=>n\+1\)/);
  assert.match(ui,/controller\.signal\.aborted/);
});

test('application-required response is not an assessment outage and offers a bilingual recovery path', () => {
  const error=Object.assign(new Error('Apply to this job before starting its assessment'),{status:409});
  assert.equal(isApplicationRequired(error),true);
  assert.equal(isApplicationRequired({status:503,message:error.message}),false);
  assert.equal(isApplicationRequired({status:409,message:'Other conflict'}),false);
  assert.match(applicationRequiredMessage('hi'),/[ऀ-ॿ]/u);
  const api=readFileSync(new URL('../src/services/api.js',import.meta.url),'utf8');
  assert.match(api,/if \(err\?\.status >= 400 && err\.status < 500\) throw err;/);
  assert.match(api,/if \(!task\.jobOnly\) await set/);
  for(const name of ['TaskBrief','Workspace']){
    const page=readFileSync(new URL('../src/pages/candidate/'+name+'.jsx',import.meta.url),'utf8');
    assert.match(page,/applicationRequiredMessage\(lang\)/);
    assert.match(page,/Go to job opportunities/);
  }
});

test('live assessment client preserves 409 status and does not prefix it as an outage', async () => {
  const { ENV }=await import('../src/services/env.js');
  const previousMode=ENV.useMockApi, originalFetch=globalThis.fetch;
  ENV.useMockApi=false;
  try {
    const {runHiddenTests}=await import('../src/services/api.js?jobAccessRegression');
    const detail='Apply to this job before starting its assessment';
    globalThis.fetch=async()=>new Response(JSON.stringify({detail}),{status:409,headers:{'content-type':'application/json'}});
    await assert.rejects(runHiddenTests({taskId:'synthetic',code:'print(6)',telemetryLogs:{}}),error=>error.status===409 && error.message===detail);
    globalThis.fetch=async()=>new Response(JSON.stringify({detail:'Evaluator unavailable'}),{status:503,headers:{'content-type':'application/json'}});
    await assert.rejects(runHiddenTests({taskId:'synthetic',code:'print(6)',telemetryLogs:{}}),/Assessment service unavailable: Evaluator unavailable/);
  } finally {
    ENV.useMockApi=previousMode;
    globalThis.fetch=originalFetch;
  }
});
