import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeJobCatalog, jobStageLabel } from '../src/services/jobPipeline.js';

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
