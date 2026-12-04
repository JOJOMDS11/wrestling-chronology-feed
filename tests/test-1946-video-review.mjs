import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCompany1946, parseEventDate1946, normalizeVideoTitle1946, classifyVideo1946
} from '../assets/push2fast/video-review-matching1946.mjs';

const realVideoFixtures = [
  {
    platform: 'bilibili',
    videoId: '4801330102410240',
    title: 'ARENA COLISEO 10-17-26 : CMLL',
    company: 'cmll',
    eventDate: '2026-10-17'
  },
  {
    platform: 'bilibili',
    videoId: '4801338788813312',
    title: "PATHBOF THUNDER '26 : STARDOM",
    company: 'stardom',
    eventDate: ''
  }
];

test('real Bilibili fixture: CMLL alias and US month-day-year date', () => {
  const video = realVideoFixtures[0];
  assert.equal(detectCompany1946(video), 'cmll');
  assert.equal(parseEventDate1946(video.title), '2026-10-17');
  assert.equal(classifyVideo1946(video), 'uncertain');
});

test('real Bilibili fixture: STARDOM and PATHOF alias; no invented event date', () => {
  const video = realVideoFixtures[1];
  assert.equal(detectCompany1946(video), 'stardom');
  assert.match(normalizeVideoTitle1946(video.title), /PATH OF THUNDER 2026/i);
  assert.match(normalizeVideoTitle1946("PATHOF THUNDER '26"), /PATH OF THUNDER 2026/i);
  assert.equal(parseEventDate1946(video.title), '');
  assert.equal(classifyVideo1946(video), 'ppv');
});

test('recognizes the requested date formats', () => {
  for (const title of [
    'Show 10-17-26',
    'Show 17-10-2026',
    'Show 2026-10-17',
    'Show 17 Oct 2026',
    'Show October 17, 2026',
    'Show 17/10/26',
    'Show 10-17-2026'
  ]) assert.equal(parseEventDate1946(title), '2026-10-17', title);
});

test('does not silently guess ambiguous numeric dates', () => {
  assert.equal(parseEventDate1946('Show 10/11/26'), '');
  assert.equal(parseEventDate1946('Show 11-12-2026'), '');
});

test('company aliases include complete names and unknown is not WWE', () => {
  assert.equal(detectCompany1946({title:'World Wonder Ring Stardom'}), 'stardom');
  assert.equal(detectCompany1946({title:'Consejo Mundial de Lucha Libre'}), 'cmll');
  assert.equal(detectCompany1946({title:'All Elite Wrestling'}), 'aew');
  assert.equal(detectCompany1946({title:'New Japan Pro-Wrestling'}), 'njpw');
  assert.equal(detectCompany1946({title:'ROH on HonorClub'}), 'roh');
  assert.equal(detectCompany1946({title:'Video sem empresa identificada'}), '');
});

test('classifies a clearly individual match separately from a full show', () => {
  assert.equal(classifyVideo1946({title:'Hanan vs. Hina - Full Match'}), 'match');
  assert.equal(classifyVideo1946({title:'Complete Show - Arena Coliseo'}), 'full_show');
  assert.equal(classifyVideo1946({title:'Best Highlights'}), 'highlights');
});
