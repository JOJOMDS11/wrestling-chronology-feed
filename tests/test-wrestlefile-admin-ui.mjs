import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync('assets/push2fast/admin-mega21.js', 'utf8');
const notes = readFileSync('assets/push2fast/notes-rc6.js', 'utf8');
const entry = readFileSync('assets/push2fast/admin1937.js', 'utf8');
const core = readFileSync('assets/push2fast/core.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const account = readFileSync('assets/push2fast/account.js', 'utf8');

test('WrestleFile batch research is inline under Admin Notes and limited to 20', () => {
  assert.match(admin, /Pesquisa externa de notas de shows · WrestleFile/);
  assert.match(admin, /Testar em 20 shows sem nota/);
  assert.match(admin, /ratings_wrestlefile_scan/);
  assert.match(admin, /ratings_wrestlefile_last/);
  assert.match(admin, /slice\(0,20\)/);
  assert.match(admin, /community_notes1929_import/);
  assert.match(admin, /ratingType:'event'/);
  assert.match(admin, /cageSource:item\.sourceUrl/);
  assert.match(admin, /state==='found'/);
  assert.match(admin, /Conferi empresa, título, data e nota do show/);
  assert.doesNotMatch(admin, /showModal\(/);
  assert.doesNotMatch(admin, /document\.body\.append\(/);
});

test('external event ratings are separated from CAGEMATCH show ratings', () => {
  assert.match(notes, /Shows · outras fontes/);
  assert.match(notes, /otherShowRating/);
  assert.match(notes, /WrestleFile/);
  assert.match(notes, /Nota externa \(0–10\)/);
  assert.match(notes, /community_notes1929_import/);
  assert.match(notes, /CAGEMATCH do evento \(0–10\)/);
});

test('all updated entry points use the WrestleFile cache token', () => {
  const version = '20261207wrestlefileaudit1';
  assert.ok(entry.includes("admin-mega21.js?v=" + version));
  assert.ok(entry.includes("notes-rc6.js?v=" + version));
  assert.ok(core.includes("admin1937.js?v=" + version));
  assert.ok(core.includes("community.js?v=" + version));
  assert.ok(index.includes("core.js?v=" + version));
  assert.ok(core.includes("account.js?v=" + version));
  assert.match(account, /community_mega21_ratings_wrestlefile_scan'?\?300000/);
});
