import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_BRIEF, CANDIDATES, SHORTLIST_CUTOFF } from '../src/services/mockData.js';
import { ENV, isSupabaseConfigured } from '../src/services/env.js';
import { runHiddenTests, computeRubricScore } from '../src/services/api.js';
import {
  redactPII,
  createSkillProofToken,
  verifySkillProofToken,
} from '../src/services/proof.js';

const FIXED_SOLUTION = `from fastapi import FastAPI, HTTPException

app = FastAPI()

USERS_DB = {}

@app.get("/users/{user_id}/invoice-summary")
def get_invoice_summary(user_id: str):
    if user_id not in USERS_DB:
        raise HTTPException(status_code=404, detail="User not found")
    invoices = USERS_DB[user_id]
    paid = [inv["amount"] for inv in invoices if inv["status"] == "paid"]
    total_paid = sum(paid)
    average_invoice = total_paid / len(paid) if paid else 0.0
    return {
        "user_id": user_id,
        "paid_count": len(paid),
        "total_paid": round(total_paid, 2),
        "average_invoice": round(average_invoice, 2),
    }
`;

test('starter code fails hidden edge-case tests while fixed solution passes 5/5', async () => {
  const brokenReport = await runHiddenTests({
    taskId: TASK_BRIEF.id,
    code: TASK_BRIEF.starterCode,
    telemetryLogs: { flaggedPastes: 0 },
  });
  assert.ok(brokenReport.passedCount < 5, 'Starter code should not pass all tests');

  const fixedReport = await runHiddenTests({
    taskId: TASK_BRIEF.id,
    code: FIXED_SOLUTION,
    telemetryLogs: { flaggedPastes: 0 },
  });
  assert.equal(fixedReport.passedCount, 5);
  assert.equal(fixedReport.trustSignal, 'verified');
});

test('paste bursts flag trustSignal in runHiddenTests', async () => {
  const report = await runHiddenTests({
    taskId: TASK_BRIEF.id,
    code: FIXED_SOLUTION,
    telemetryLogs: { flaggedPastes: 1 },
  });
  assert.equal(report.trustSignal, 'flagged');
});

test('computeRubricScore combines 70% tests + 30% viva', () => {
  assert.equal(computeRubricScore({ passedCount: 5, totalCount: 5, vivaScore: 30 }), 100);
  assert.equal(computeRubricScore({ passedCount: 5, totalCount: 5, vivaScore: 22 }), 92);
  assert.equal(computeRubricScore({ passedCount: 0, totalCount: 5, vivaScore: 0 }), 0);
});

test('redactPII masks institutions, emails, and phone numbers', () => {
  const raw = 'At IIT Bombay my email is dev@example.com and phone is 9876543210.';
  const cleaned = redactPII(raw);
  assert.ok(!cleaned.includes('IIT'));
  assert.ok(!cleaned.includes('dev@example.com'));
  assert.ok(!cleaned.includes('9876543210'));
  assert.ok(cleaned.includes('[REDACTED-INSTITUTION]'));
  assert.ok(cleaned.includes('[REDACTED-EMAIL]'));
  assert.ok(cleaned.includes('[REDACTED-PHONE]'));
});

test('Skill Proof Card JWS token verifies intact and rejects tampering', async () => {
  const { token } = await createSkillProofToken({
    sub: 'BC-104',
    rubricScore: 92,
    testsPassed: 5,
  });

  const ok = await verifySkillProofToken(token);
  assert.equal(ok.valid, true);
  assert.equal(ok.claims.sub, 'BC-104');

  const parts = token.split('.');
  const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
  const bad = await verifySkillProofToken(tampered);
  assert.equal(bad.valid, false);
});

test('synthetic demo candidates isolate pedigree and preserve cutoff invariants', () => {
  assert.equal(SHORTLIST_CUTOFF, 75);
  assert.equal(CANDIDATES.length, 3);
  const c1 = CANDIDATES.find((c) => c.id === 'BC-101');
  const c2 = CANDIDATES.find((c) => c.id === 'BC-102');
  assert.equal(c1.shortlisted, true);
  assert.equal(c2.shortlisted, false);
  assert.ok(c1.identity.collegeTier === 'Unranked');
  assert.ok(c2.identity.collegeTier === 'Tier-1');
});

test('ENV helper exposes safe defaults when running outside Vite', () => {
  assert.equal(ENV.apiBaseUrl, 'http://localhost:8000/api/v1');
  assert.equal(ENV.useMockApi, true);
  assert.equal(ENV.defaultLang, 'en');
  assert.equal(ENV.shortlistCutoff, 75);
  assert.equal(ENV.pasteFlagThreshold, 40);
  assert.equal(isSupabaseConfigured, false);
});
