import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync('assets/push2fast/admin-mega21.js', 'utf8');
const notes = readFileSync('assets/push2fast/notes-rc6.js', 'utf8');
const entry = readFileSync('assets/push2fast/admin1937.js', 'utf8');
const core = readFileSync('assets/push2fast/core.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const account = readFileSync('assets/push2fast/account.js', 'utf8');

test('CAGEMATCH Top 100 scans the Library first and imports no more than 20 confirmed matches per round', () => {
  const collector = readFileSync('assets/push2fast/cagematch-top100.js', 'utf8');
  assert.match(admin, /mountCagematchTop100\(R,showsPanel\)/);
  assert.match(admin, /cagematch-top100\.js\?v=20261207cagematchfix1/);
  assert.doesNotMatch(admin, /Importação em lote do CAGEMATCH · Top 100 PPVs/);
  assert.doesNotMatch(admin, /buildCagematchSample|scanCagematch|importCagematchBatch/);
  assert.match(collector, /selectCagematchTop100Candidates/);
  assert.match(collector, /community_rc9_ratings_rows/);
  assert.match(collector, /loadCagematchTop100Missing/);
  assert.match(collector, /saveCagematchTop100Missing/);
  assert.match(collector, /Fora do acervo/);
  assert.match(collector, /saveCagematchTop100Missing\(listName,batch\.missingEvents\)/);
  assert.match(collector, /community_mega21_ratings_cagematch_stats_scan/);
  assert.match(collector, /allEvents:eligible/);
  assert.match(collector, /filterPreviouslySavedCagematchEvents/);
  assert.match(collector, /Math\.min\(20/);
  assert.match(collector, /loadCagematchTop100SavedIds/);
  assert.match(collector, /seedPreviouslySavedPageFourBatch/);
  assert.match(collector, /community_sync1928_event_cage_set/);
  assert.match(collector, /reference:item\.sourceUrl/);
  assert.match(collector, /votes:item\.votes/);
  assert.doesNotMatch(collector, /community_notes1929_import/);
  assert.match(collector, /Aprovar e importar todos os shows/);
  assert.match(collector, /state==='found'/);
  assert.match(collector, /records/);
  assert.match(collector, /alreadyRated/);
  assert.match(collector, /Top 100 esgotado/);
  assert.doesNotMatch(collector, /showModal\(/);
  assert.doesNotMatch(collector, /document\.body\.append\(/);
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
  const version = '20261207cagematchfix1';
  assert.ok(entry.includes("admin-mega21.js?v=" + version));
  assert.ok(entry.includes("notes-rc6.js?v=20261208cagematchapproval1"));
  assert.ok(entry.includes("cards-admin-rc7.js?v=20261208cagematchapproval1"));
  assert.ok(core.includes("admin1937.js?v=20261208cagematchapproval1"));
  assert.ok(core.includes("community.js?v=20261208cagematchapproval1"));
  assert.ok(index.includes("core.js?v=20261208cagematchapproval1"));
  assert.ok(core.includes("account.js?v=20261207cagematchfix1"));
  assert.match(account, /community_mega21_ratings_cagematch_stats_scan.*300000/);
});
