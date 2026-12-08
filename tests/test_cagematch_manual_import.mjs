import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWikipediaCardPaste } from '../assets/push2fast/card-admin-rc5.js';

const tnaPaste = [
':::: [**Matchguide Rating: 6.89 based on 37 votes. :: WON: ***1/4**](https://www.cagematch.net/?id=111&nr=5599) ::::',
'TNA X-Division Title Ultimate X Match',
'Chris Sabin defeats Kenny King (c) and Suicide (13:38) - TITLE CHANGE !!!',
':::: [**Matchguide Rating: 5.07 based on 13 votes.**](https://www.cagematch.net/?id=111&nr=48687) ::::',
'Six Man Tag Team Match',
'Jeff Hardy, Magnus & Samoa Joe defeat Aces And Eights (Garett Bischoff, Mr. Anderson & Wes Brisco) (10:08)',
':::: [**Matchguide Rating: 6.14 based on 34 votes. :: WON: ***1/4**](https://www.cagematch.net/?id=111&nr=5600) ::::',
'TNA Television Title Match',
'Abyss defeats Devon (w/Knux) (c) (3:49) - TITLE CHANGE !!!',
':::: [**Matchguide Rating: 7.81 based on 99 votes. :: WON: ***1/2**](https://www.cagematch.net/?id=111&nr=5596) ::::',
'TNA World Tag Team Title Four Way Elimination Match',
'Gunner & James Storm defeat Chavo Guerrero & Hernandez (c) and Bad Influence (Christopher Daniels & Kazarian) and Austin Aries & Bobby Roode (16:42) - TITLE CHANGE !!!',
':::: [**Matchguide Rating: 7.58 based on 98 votes. :: WON: ******](https://www.cagematch.net/?id=111&nr=5597) ::::',
'Last Knockout Standing Match',
'Taryn Terrell defeats Gail Kim (9:20)'
].join('\n');

const stardomPaste = [
':::: [**Matchguide Rating: 7.87 based on 76 votes.**](https://www.cagematch.net/?id=111&nr=21654) ::::',
'High Speed Title Match',
'AZM (c) defeats Starlight Kid (11:27)',
':::: [**Matchguide Rating: 5.48 based on 20 votes.**](https://www.cagematch.net/?id=111&nr=21985) ::::',
'Singles Match',
'Mina Shirakawa defeats Hanan (5:07)',
':::: [**Matchguide Rating: 4.65 based on 16 votes.**](https://www.cagematch.net/?id=111&nr=21986) ::::',
'Tag Team Match',
'Riho & Saya Iida defeat Natsu Sumire & Yuna Manase (8:39)'
].join('\n');

test('manual CAGEMATCH import strips TITLE CHANGE and attaches stipulation to participants', () => {
  const rows = parseWikipediaCardPaste(tnaPaste);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].label, 'Chris Sabin vs. Kenny King (c) and Suicide');
  assert.equal(rows[0].stipulation, 'TNA X-Division Title Ultimate X Match');
  assert.equal(rows[0].duration, 13 * 60 + 38);
  assert.equal(rows[0].label.includes('TITLE CHANGE'), false);
  assert.equal(rows[0].cage, 6.89);
  assert.equal(rows[0].cageVotes, 37);
  assert.equal(rows[0].stars, 3.25);
  assert.equal(rows[0].cageSource, 'https://www.cagematch.net/?id=111&nr=5599');
  assert.equal(rows[0].source, rows[0].cageSource);
});

test('Tag Team, Six Man Tag Team and Four Way headings are stipulations, not fake matches', () => {
  const rows = parseWikipediaCardPaste(tnaPaste);
  assert.equal(rows[1].label.startsWith('Jeff Hardy, Magnus & Samoa Joe vs.'), true);
  assert.equal(rows[1].stipulation, 'Six Man Tag Team Match');
  assert.equal(rows[1].label, 'Jeff Hardy, Magnus & Samoa Joe vs. Aces And Eights (Garett Bischoff, Mr. Anderson & Wes Brisco)');
  assert.equal(rows[3].stipulation, 'TNA World Tag Team Title Four Way Elimination Match');
  assert.equal(rows.some(row => row.label === 'Six Man Tag Team Match'), false);
  assert.equal(rows.some(row => row.label === 'TNA World Tag Team Title Four Way Elimination Match'), false);
});

test('CAGEMATCH votes, Matchguide URLs and WON stars stay on the correct match', () => {
  const rows = parseWikipediaCardPaste(tnaPaste);
  assert.deepEqual(rows.map(row => row.cage), [6.89, 5.07, 6.14, 7.81, 7.58]);
  assert.deepEqual(rows.map(row => row.cageVotes), [37, 13, 34, 99, 98]);
  assert.deepEqual(rows.map(row => row.stars ?? null), [3.25, null, 3.25, 3.5, 4]);
  assert.deepEqual(rows.map(row => row.cageSource), [
    'https://www.cagematch.net/?id=111&nr=5599',
    'https://www.cagematch.net/?id=111&nr=48687',
    'https://www.cagematch.net/?id=111&nr=5600',
    'https://www.cagematch.net/?id=111&nr=5596',
    'https://www.cagematch.net/?id=111&nr=5597'
  ]);
});

test('Stardom Singles Match and Tag Team Match headings attach to the participant rows', () => {
  const rows = parseWikipediaCardPaste(stardomPaste);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(row => row.stipulation), [
    'High Speed Title Match',
    'Singles Match',
    'Tag Team Match'
  ]);
  assert.equal(rows[2].label, 'Riho & Saya Iida vs. Natsu Sumire & Yuna Manase');
  assert.equal(rows.some(row => row.label === 'Singles Match'), false);
  assert.equal(rows.some(row => row.label === 'Tag Team Match'), false);
  assert.deepEqual(rows.map(row => row.cage), [7.87, 5.48, 4.65]);
  assert.deepEqual(rows.map(row => row.cageVotes), [76, 20, 16]);
});

test('WON stars survive Markdown bold markers and quarter-star values', () => {
  const input = [
    ':::: [**Matchguide Rating: 8.00 based on 9 votes. :: **WON: ***1/4**](https://www.cagematch.net/?id=111&nr=3333) ::::',
    'Singles Match',
    'A defeats B (12:00)'
  ].join('\n');
  const [row] = parseWikipediaCardPaste(input);
  assert.equal(row.stars, 3.25);
  assert.equal(row.cage, 8);
  assert.equal(row.source, 'https://www.cagematch.net/?id=111&nr=3333');
});

test('localized CAGEMATCH matchguide URLs normalize to the canonical id=111 URL', () => {
  const input = [
    ':::: [**Matchguide Rating: 7.00 based on 10 votes.**](https://www.cagematch.net/en/?id=111&nr=765432) ::::',
    'Singles Match',
    'A defeats B (10:00)'
  ].join('\\n');
  const [row] = parseWikipediaCardPaste(input);
  assert.equal(row.cageSource, 'https://www.cagematch.net/?id=111&nr=765432');
});

test('TITLE CHANGE text is never retained in the imported match name', () => {
  const rows = parseWikipediaCardPaste(tnaPaste);
  assert.ok(rows.every(row => !/title change/i.test(row.label)));
});
