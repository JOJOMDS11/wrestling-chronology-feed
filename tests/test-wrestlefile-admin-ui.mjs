import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync('assets/push2fast/admin-mega21.js', 'utf8');
const notes = readFileSync('assets/push2fast/notes-rc6.js', 'utf8');
const entry = readFileSync('assets/push2fast/admin1937.js', 'utf8');
const core = readFileSync('assets/push2fast/core.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const account = readFileSync('assets/push2fast/account.js', 'utf8');

test('CAGEMATCH Top 100 community ratings research is inline under Admin Notes and limited to 20', () => {
  assert.match(admin, /Importação em lote do CAGEMATCH · Top 100 PPVs/);
  assert.match(admin, /Analisar até 20 PPVs/);
  assert.match(admin, /Importar todas as correspondências seguras/);
  assert.match(admin, /const cagematchFile=E\('input'\)/);
  assert.match(admin, /ratings_cagematch_stats_scan/);
  assert.match(admin, /ratings_cagematch_stats_last/);
  assert.match(admin, /slice\(0,20\)/);
  assert.match(admin, /community_notes1929_import/);
  assert.match(admin, /ratingType:'event'/);
  assert.match(admin, /cageSource:eventUrl/);
  assert.match(admin, /state==='found'/);
  assert.match(admin, /async function importCagematchBatch\(\)/);
  assert.match(admin, /rows,authorized:true/);
  assert.match(admin, /records/);
  assert.doesNotMatch(admin, /function importCagematch\(item,button\)/);
  assert.doesNotMatch(admin, /Conferi empresa, título, data, média e votos no CAGEMATCH/);
  assert.match(admin, /state==='not_in_top100'/);
  assert.match(admin, /cageVotes:Number\(item\.votes\)/);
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

test('all updated entry points use the CAGEMATCH cache token', () => {
  const version = '20261207cardsreviewtop100';
  assert.ok(entry.includes("admin-mega21.js?v=" + version));
  assert.ok(entry.includes("notes-rc6.js?v=" + version));
  assert.ok(core.includes("admin1937.js?v=" + version));
  assert.ok(core.includes("community.js?v=20261207onlineonly52"));
  assert.ok(index.includes("core.js?v=20261207cardsreviewtop100"));
  assert.ok(core.includes("account.js?v=" + version));
  assert.match(account, /community_mega21_ratings_cagematch_stats_scan.*300000/);
});
