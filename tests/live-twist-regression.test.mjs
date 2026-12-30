import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { localizeData } from '../src/hooks/useI18n.js';

test('Live Twist title and prompt returned from API render in EN and HI', () => {
  const spec = {
    twistTitle: { en: 'Live Challenge Twist', hi: 'लाइव चैलेंज' },
    twistPrompt: { en: 'Add discount support.', hi: 'छूट जोड़ें।' },
  };
  for (const lang of ['en', 'hi']) {
    const title = localizeData(spec.twistTitle, lang);
    const prompt = localizeData(spec.twistPrompt, lang);
    assert.equal(title, spec.twistTitle[lang]);
    assert.equal(prompt, spec.twistPrompt[lang]);
    assert.equal(renderToStaticMarkup(createElement('h2', null, title)), '<h2>' + title + '</h2>');
    assert.equal(renderToStaticMarkup(createElement('p', null, prompt)), '<p>' + prompt + '</p>');
  }
});

test('localization tolerates incomplete translations without crashing React', () => {
  assert.equal(localizeData({ en: 'English fallback' }, 'hi'), 'English fallback');
  assert.equal(localizeData({ hi: 'हिंदी' }, 'en'), 'हिंदी');
  assert.equal(localizeData({ en: { invalid: true } }, 'en'), '');
  assert.equal(localizeData('Unknown plain string', 'hi'), 'Unknown plain string');
});
