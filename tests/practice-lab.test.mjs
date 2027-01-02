import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createPracticeState,
  evaluateAnswer,
  PRACTICE_QUESTIONS,
  practiceReducer,
  validateQuestionBank,
} from '../src/services/practiceLab.js';
import { navigationLabels } from '../src/services/navigationLabels.js';

test('practice question bank has unique IDs, valid answers, and complete English and Hindi text', () => {
  assert.deepEqual(validateQuestionBank(PRACTICE_QUESTIONS), []);

  const duplicateId = PRACTICE_QUESTIONS.map((question) => ({ ...question }));
  duplicateId[1] = { ...duplicateId[1], id: duplicateId[0].id };
  assert.ok(validateQuestionBank(duplicateId).some((error) => error.includes('duplicate ID')));

  const invalidAnswer = PRACTICE_QUESTIONS.map((question) => ({ ...question }));
  invalidAnswer[0] = { ...invalidAnswer[0], correctChoiceId: 'missing' };
  assert.ok(validateQuestionBank(invalidAnswer).some((error) => error.includes('invalid correct choice')));

  const missingTranslation = PRACTICE_QUESTIONS.map((question) => ({ ...question }));
  missingTranslation[0] = { ...missingTranslation[0], explanation: { en: 'Only one language.' } };
  assert.ok(validateQuestionBank(missingTranslation).some((error) => error.includes('missing hi explanation')));
});

test('answer evaluation accepts only the correct choice', () => {
  const [question] = PRACTICE_QUESTIONS;
  assert.equal(evaluateAnswer(question, question.correctChoiceId), true);
  assert.equal(evaluateAnswer(question, question.choices[0].id), false);
  assert.equal(evaluateAnswer(question, 'not-a-choice'), false);
});

test('retry does not count wrong answers and a correct answer advances once', () => {
  const [question, nextQuestion] = PRACTICE_QUESTIONS;
  let state = createPracticeState();
  state = practiceReducer(state, { type: 'select', choiceId: question.choices[0].id });
  state = practiceReducer(state, { type: 'submit' });
  assert.equal(state.feedback, false);
  assert.equal(state.correctCount, 0);
  assert.strictEqual(practiceReducer(state, { type: 'submit' }), state);

  state = practiceReducer(state, { type: 'retry' });
  assert.equal(state.selectedChoiceId, null);
  assert.equal(state.feedback, null);
  state = practiceReducer(state, { type: 'select', choiceId: question.correctChoiceId });
  state = practiceReducer(state, { type: 'submit' });
  assert.equal(state.feedback, true);
  assert.equal(state.correctCount, 1);
  assert.equal(state.results.length, 1);

  state = practiceReducer(state, { type: 'next' });
  assert.equal(state.index, 1);
  assert.equal(state.selectedChoiceId, null);
  assert.strictEqual(practiceReducer(state, { type: 'next' }), state);
  assert.equal(nextQuestion.id, PRACTICE_QUESTIONS[state.index].id);
});

test('completion, review data, and restart are session-local and reset only practice state', () => {
  let state = createPracticeState();
  for (const question of PRACTICE_QUESTIONS) {
    state = practiceReducer(state, { type: 'select', choiceId: question.correctChoiceId });
    state = practiceReducer(state, { type: 'submit' });
    state = practiceReducer(state, { type: 'next' });
  }
  assert.equal(state.complete, true);
  assert.equal(state.correctCount, PRACTICE_QUESTIONS.length);
  assert.equal(state.results.length, PRACTICE_QUESTIONS.length);

  const restarted = practiceReducer(state, { type: 'reset' });
  assert.deepEqual(restarted, createPracticeState());
  assert.notStrictEqual(restarted, state);
});

test('candidate route and sidebar navigation stay candidate-only and searchable in both languages', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const sidebar = readFileSync(new URL('../src/components/Sidebar.jsx', import.meta.url), 'utf8');
  assert.match(app, /path="\/candidate\/practice" element={<ProtectedRoute allowedRoles={\['candidate'\]}><PracticeLab \/><\/ProtectedRoute>} \/>/);
  assert.match(sidebar, /to: '\/candidate\/practice', labelKey: 'practice'/);
  assert.equal(navigationLabels('en').routes['/candidate/practice'], 'Practice Lab');
  assert.equal(navigationLabels('hi').routes['/candidate/practice'], 'अभ्यास लैब');
  assert.equal(navigationLabels('en').navItems.practice, 'Practice Lab');
  assert.equal(navigationLabels('hi').navItems.practice, 'अभ्यास लैब');
  assert.match(sidebar, /items\.filter\(\(item\) => navLabel\(item\)\.toLowerCase\(\)\.includes\(q\)\)/);
});

test('primary button text meets normal-text contrast in light, dark, and hover styles', () => {
  const stylesheet = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  const declarations = (selector) => {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = stylesheet.match(new RegExp(`(?:^|\\n)${escapedSelector}\\s*\\{([^}]*)\\}`));
    assert.ok(match, `missing CSS rule: ${selector}`);
    return Object.fromEntries([...match[1].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
  };
  const luminance = (hex) => {
    const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
    const [red, green, blue] = channels.map((channel) => channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const contrast = (foreground, background) => {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };

  for (const selector of [
    '.lg-pill-primary',
    '.lg-pill-primary:hover',
    'html.dark .lg-pill-primary',
    'html.dark .lg-pill-primary:hover',
  ]) {
    const style = declarations(selector);
    const foreground = style.color || '#fffcf2';
    assert.ok(contrast(foreground, style['background-color']) >= 4.5, `${selector} contrast is too low`);
  }
});

test('completion review includes original code snippets', () => {
  const practiceLab = readFileSync(new URL('../src/pages/candidate/PracticeLab.jsx', import.meta.url), 'utf8');
  const codeQuestions = PRACTICE_QUESTIONS.filter((question) => question.code);
  assert.ok(codeQuestions.length > 0);
  assert.match(practiceLab, /reviewQuestion\.code && \(\s*<pre[\s\S]*?<code>\{reviewQuestion\.code\}<\/code>/);
});
