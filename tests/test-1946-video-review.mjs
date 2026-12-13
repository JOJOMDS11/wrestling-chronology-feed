import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  detectCompany1946, detectCompanies1946, parseEventDate1946, normalizeVideoTitle1946, classifyVideo1946, findVerifiedEventHint1946, isNonShowContentTitle1946
} from '../assets/push2fast/video-review-matching1946.mjs';

const realVideoFixtures = [
  {
    platform: 'bilibili',
    videoId: '4801330102410240',
    title: 'ARENA COLISEO 10-17-26 : CMLL',
    company: 'cmll',
    eventDate: '2026-10-17',
    publishedAt: '2026-10-19'
  },
  {
    platform: 'bilibili',
    videoId: '4801338788813312',
    title: "PATHBOF THUNDER '26 : STARDOM",
    company: 'stardom',
    eventDate: '',
    publishedAt: '2026-10-20'
  }
];

test('real Bilibili fixture: CMLL alias and US month-day-year date', () => {
  const video = realVideoFixtures[0];
  assert.equal(detectCompany1946(video), 'cmll');
  assert.equal(parseEventDate1946(video.title), '2026-10-17');
  const hint = findVerifiedEventHint1946(video);
  assert.equal(hint.title, 'CMLL Sábados De Coliseo');
  assert.equal(hint.cagematchId, '465294');
  assert.equal(hint.show, 'Arena Coliseo');
  assert.equal(classifyVideo1946(video), 'full_show');
});


test('real Bilibili fixture: CMLL x NJPW Lucha Kingdom uses the verified local event date', () => {
  const video = {
    platform: 'bilibili',
    videoId: '4801661830306305',
    title: "LUCHA KINGDOM '26 : CMLL x NJPW",
    thumbnailUrl: 'https://pic.bstarstatic.com/ugc/525bd3b1159c320a9ab2fdf297b25657.jpg@720w_405h_1e_1c_90q'
  };
  assert.deepEqual(detectCompanies1946(video), ['cmll', 'njpw']);
  assert.equal(detectCompany1946(video), 'cmll');
  assert.equal(parseEventDate1946(video.title), '', 'a year alone must not be guessed as a calendar date');
  const hint = findVerifiedEventHint1946(video);
  assert.ok(hint);
  assert.equal(hint.id, 'reference:cmll:2026-11-16:lucha-kingdom');
  assert.equal(hint.date, '2026-11-16');
  assert.equal(hint.show, 'PPVs / Eventos especiais');
  assert.equal(hint.eventType, 'ppv');
  assert.equal(hint.cagematchId, '456516');
  assert.equal(classifyVideo1946(video), 'ppv');
  assert.equal(findVerifiedEventHint1946(video, 'njpw').date, '2026-11-16');
});

test('Lucha Kingdom stays in the CMLL calendar and matching remains separate from video approval', () => {
  const updates = JSON.parse(readFileSync(new URL('../updates.json', import.meta.url), 'utf8'));
  const event = updates.events.find(x => x.id === 'reference:cmll:2026-11-16:lucha-kingdom');
  assert.ok(event);
  assert.equal(event.company, 'cmll');
  assert.equal(event.date, '2026-11-16');
  assert.equal(event.cagematchId, '456516');

  const candidate = {
    platform: 'bilibili',
    videoId: '4801661830306305',
    title: "LUCHA KINGDOM '26 : CMLL x NJPW"
  };
  const hint = findVerifiedEventHint1946(candidate);
  assert.ok(hint);
  assert.equal(hint.id, event.id);
  assert.equal(hint.date, event.date);
  assert.equal(hint.cagematchId, event.cagematchId);
  assert.equal(Object.hasOwn(hint, 'sources'), false, 'matching must not attach a video source');
  assert.equal(Object.hasOwn(hint, 'status'), false, 'matching must not approve the event');
  assert.equal(Object.hasOwn(hint, 'approvedAt'), false, 'matching must not create an approval timestamp');

  const hasReviewedSource = Array.isArray(event.sources) && event.sources.some(source =>
    source.type === 'bilibili' &&
    source.videoId === candidate.videoId &&
    /revis[aã]o administrativa/i.test(source.label || '')
  );
  if (event.status === 'awaiting_video') {
    assert.deepEqual(event.sources, []);
    assert.equal(event.approvedAt, undefined);
  } else {
    assert.equal(event.status, 'video_available');
    assert.ok(event.approvedAt, 'an approved event must retain its approval timestamp');
    assert.ok(hasReviewedSource, 'the linked Bilibili source must be identified as administratively reviewed');
  }

  const panels = readFileSync(new URL('../assets/push2fast/admin-panels.js', import.meta.url), 'utf8');
  assert.ok(panels.includes('Matching is only a suggestion. Never infer an event from upload date or auto-publish.'));
  assert.ok(panels.includes('detectCompanies1946(c)'));
  assert.ok(panels.includes('verifiedHint.id'));
  assert.ok(panels.includes('verifiedHint?verifiedHint.date'));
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

test('review parser recognizes Spanish and Japanese event dates without using upload dates', () => {
  assert.equal(parseEventDate1946('CMLL Domingo Familiar 22 de noviembre de 2026'), '2026-11-22');
  assert.equal(parseEventDate1946('TJPW ALL RISE 2026年11月8日'), '2026-11-08');
  assert.equal(parseEventDate1946('CMLL Viernes Espectacular 20 de noviembre de 2026'), '2026-11-20');
});

test('review classification understands CMLL weekly shows, TJPW specials and NOAH tournaments', () => {
  assert.equal(classifyVideo1946({title:'Domingo Familiar 11 22 720p', company:'cmll'}), 'full_show');
  assert.equal(classifyVideo1946({title:'ALL RISE TJPW'}), 'special');
  assert.equal(classifyVideo1946({title:'NOAH JUNIOR GRAND PRIX 2 ~ LEGACY RISE'}), 'tournament');
});

test('review-create UI has authenticated Google research and only creates after administrator confirmation', () => {
  const panels = readFileSync(new URL('../assets/push2fast/admin-panels.js', import.meta.url), 'utf8');
  assert.ok(panels.includes('reviewCreateResearch'));
  assert.ok(panels.includes('/api/jojo-monitor/events/research'));
  assert.ok(panels.includes('Pesquisar no Google e preencher'));
  assert.ok(panels.includes('reviewCreateVenue'), 'event venue field should be prefilled when a source identifies it');
  assert.ok(panels.includes('researchSources:currentResearch'));
  assert.ok(panels.includes('/api/jojo-monitor/events/create'));
  assert.ok(panels.includes('Aprovação do vídeo continua separada') || panels.includes('R.$(\'reviewRights\').checked=false'));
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

test('STARDOM chronology includes the independently verified Path of Thunder record', () => {
  const doc = JSON.parse(readFileSync(new URL('../stardom.json', import.meta.url), 'utf8'));
  const event = doc.catalogue.episodes.find(x => x.id === 'stardom:2026-10-18:path-of-thunder-2026');
  assert.ok(event);
  assert.equal(event.date, '2026-10-18');
  assert.equal(event.cagematchId, '465612');
  assert.ok(event.aliases.includes('PATHBOF THUNDER'));
  assert.ok(event.aliases.includes('PATHOF THUNDER'));
});

test('CMLL is present in the selective company registry', () => {
  const source = readFileSync(new URL('../assets/push2fast/selective40.js', import.meta.url), 'utf8');
  assert.match(source, /cmll\s*:\s*['"]CMLL['"]/);
});


test('ISO event-feed dates are accepted and the Dec 4 SmackDown keeps its OK.ru source', () => {
  const catalogue = readFileSync(new URL('../assets/push2fast/catalogue.js', import.meta.url), 'utf8');
  const updates = JSON.parse(readFileSync(new URL('../updates.json', import.meta.url), 'utf8'));
  const goodFilter = '/^\\d{4}-\\d{2}-\\d{2}$/';
  const brokenFilter = '/^\\\\d{4}-\\\\d{2}-\\\\d{2}$/';
  assert.ok(catalogue.split(goodFilter).length - 1 >= 2, 'central event and updates loaders must accept ISO dates');
  assert.ok(!catalogue.includes(brokenFilter), 'date filters must not require a literal backslash before the year');
  const smackDown = updates.events.find(event => event.company === 'wwe' && event.date === '2026-12-04' && /smackdown/i.test(event.title || ''));
  assert.ok(smackDown, 'Dec 4 SmackDown must be present in the central updates feed');
  assert.equal(smackDown.provisional, false);
  assert.equal(smackDown.status, 'video_available');
  assert.equal(smackDown.sources?.[0]?.type, 'okru');
  assert.equal(smackDown.sources?.[0]?.videoId, '18430354262624');
});

test('public PPV cards can render product images and recover posters from both event feeds', () => {
  const shop = readFileSync(new URL('../assets/push2fast/ppv.js', import.meta.url), 'utf8');
  assert.ok(shop.includes('product.image_url'), 'product image_url must be rendered by the public shop card');
  assert.ok(shop.includes('/api/library/events/catalog'), 'shop should consult the central event poster catalogue');
  assert.ok(shop.includes("fetch('./updates.json?"), 'shop should recover posters from the updates feed');
  assert.ok(shop.includes('linked?.poster_url') && shop.includes('linked?.poster'), 'shop should use the linked event poster as fallback');
});


test('Top-10, highlights, wrestler best-of reels and individual matches are never full-show suggestions', () => {
  assert.equal(isNonShowContentTitle1946('Top-10 моментов NXT [24.11.2026]'), true);
  assert.equal(isNonShowContentTitle1946('Хайлайты NXT [24.11.2026]'), true);
  assert.equal(isNonShowContentTitle1946('The best of Cruz Montana in NXT'), true);
  assert.equal(isNonShowContentTitle1946('Roxanne Perez vs. Cora Jade - Weapons Wild Match: NXT Halloween Havoc 2022'), true);
  assert.equal(isNonShowContentTitle1946('WWE NXT 2026.11.24 1080p Full Show'), false);
  assert.equal(isNonShowContentTitle1946('NJPW Best of the Super Juniors 2026 Final'), false);

  const panels = readFileSync(new URL('../assets/push2fast/admin-panels.js', import.meta.url), 'utf8');
  assert.ok(panels.includes('isNonShowContentTitle1946([c.title,c.context].filter(Boolean).join'));
  assert.ok(panels.includes('A date/company suggestion is not proof of a complete show'));
  assert.ok(!panels.includes('if(!excluded&&m===0&&suggested&&titleShow&&reviewDateFromTitle(c.title))best=true;'));
});
