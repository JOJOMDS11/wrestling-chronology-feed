import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWikipediaCardPaste, parseCagematchRatingPaste, matchCagematchRatingsToCard } from '../assets/push2fast/card-admin-rc5.js';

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
  assert.equal(rows[0].duration, undefined);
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
  ].join('\n');
  const [row] = parseWikipediaCardPaste(input);
  assert.equal(row.cageSource, 'https://www.cagematch.net/?id=111&nr=765432');
});

test('full Slammiversary XI clipboard produces nine final matches including No Holds Barred', () => {
  const full = [
    'Name of the event: TNA Slammiversary XI',
    'Date: 02.06.2013',
    'Promotion: Total Nonstop Action Wrestling',
    'Type: Pay Per View',
    'Location: Boston, Massachusetts, USA',
    'Arena: Agganis Arena',
    'Theme: Radioactive (Imagine Dragons)',
    ':::: [**Matchguide Rating: 6.89 based on 37 votes.**](https://www.cagematch.net/?id=111&nr=5599) :: **WON: \*\*\*1/4** ::::',
    'TNA X-Division Title Ultimate X Match',
    'Chris Sabin defeats Kenny King (c) and Suicide (13:38) - **TITLE CHANGE !!!**',
    ':::: [**Matchguide Rating: 5.07 based on 13 votes.**](https://www.cagematch.net/?id=111&nr=48687) ::::',
    'Six Man Tag Team Match',
    'Jeff Hardy, Magnus & Samoa Joe defeat Aces And Eights (Garett Bischoff, Mr. Anderson & Wes Brisco) (10:08)',
    ':::: Not eligible for the matchguide: match length < 5 minutes. ::::',
    'Gut Check Tournament Final Match',
    'Jay Bradley defeats Sam Shaw (3:56)',
    ':::: Not eligible for the matchguide: match length < 5 minutes. ::::',
    'TNA Television Title Match',
    'Devon (w/Knux) (c) defeats Joseph Park by Count Out (0:32)',
    ':::: Not eligible for the matchguide: match length < 5 minutes. ::::',
    'TNA Television Title Match',
    'Abyss defeats Devon (w/Knux) (c) (3:49) - **TITLE CHANGE !!!**',
    ':::: [**Matchguide Rating: 6.14 based on 34 votes. :: WON: \*\*\*1/4**](https://www.cagematch.net/?id=111&nr=5600) ::::',
    'TNA World Tag Team Title Four Way Elimination Match',
    'Gunner & James Storm defeat Chavo Guerrero & Hernandez (c) and Bad Influence (Christopher Daniels & Kazarian) and Austin Aries & Bobby Roode (16:42) - **TITLE CHANGE !!!**',
    '- Bad Influence werden disqualifiziert (11:09)',
    '- Austin Aries eliminates Chavo Guerrero & Hernandez (11:31)',
    '- Gunner eliminates Austin Aries & Bobby Roode',
    ':::: [**Matchguide Rating: 7.81 based on 99 votes. :: WON: \*\*\*1/2**](https://www.cagematch.net/?id=111&nr=5596) ::::',
    'Last Knockout Standing Match',
    'Taryn Terrell defeats Gail Kim (9:20)',
    ':::: [**Matchguide Rating: 7.58 based on 98 votes. :: WON: \*\*\*\***](https://www.cagematch.net/?id=111&nr=5597) ::::',
    'Singles Match',
    'Kurt Angle defeats AJ Styles (15:44)',
    ':::: [**Matchguide Rating: 4.95 based on 19 votes.**](https://www.cagematch.net/?id=111&nr=48892) ::::',
    'TNA World Heavyweight Title No Holds Barred Match',
    'Bully Ray (c) defeats Sting (14:22)'
  ].join('\n');
  const rows = parseWikipediaCardPaste(full);
  assert.equal(rows.length, 9);
  assert.deepEqual(rows.map(row => row.stipulation), [
    'TNA X-Division Title Ultimate X Match',
    'Six Man Tag Team Match',
    'Gut Check Tournament Final Match',
    'TNA Television Title Match',
    'TNA Television Title Match',
    'TNA World Tag Team Title Four Way Elimination Match',
    'Last Knockout Standing Match',
    'Singles Match',
    'TNA World Heavyweight Title No Holds Barred Match'
  ]);
  assert.equal(rows[0].label, 'Chris Sabin vs. Kenny King (c) and Suicide');
  assert.equal(rows[0].stars, 3.25);
  assert.equal(rows[0].cage, 6.89);
  assert.equal(rows[0].cageVotes, 37);
  assert.equal(rows[5].stars, 3.25);
  assert.equal(rows[5].cage, 6.14);
  assert.equal(rows[5].cageVotes, 34);
  assert.equal(rows[8].label, 'Bully Ray (c) vs. Sting');
  assert.equal(rows[8].stipulation, 'TNA World Heavyweight Title No Holds Barred Match');
  assert.equal(rows[8].cage, 4.95);
  assert.equal(rows[8].cageVotes, 19);
  assert.ok(rows.every(row => !/TITLE CHANGE/i.test(row.label)));
});

test('final import preview renders stipulation, CAGEMATCH votes, WON and editable ratings', async () => {
  const source = await import('node:fs/promises');
  const js = await source.readFile(new URL('../assets/push2fast/card-admin-rc5.js', import.meta.url), 'utf8');
  assert.match(js, /Prévia final do card — confira lutas, estipulações e notas/);
  assert.match(js, /Estipulação: '\+match\.stipulation/);
  assert.match(js, /CAGEMATCH '\+Number\(match\.cage\)\.toFixed\(2\)/);
  assert.match(js, /Votos CAGEMATCH/);
  assert.match(js, /Estrelas WON/);
});

test('TITLE CHANGE text is never retained in the imported match name', () => {
  const rows = parseWikipediaCardPaste(tnaPaste);
  assert.ok(rows.every(row => !/title change/i.test(row.label)));
});


test('full linked CAGEMATCH result paste applies ratings to an already linked plain-text card', () => {
  const paste = [
    ':::: [**Matchguide Rating: 6.43 based on 693 votes.**](https://www.cagematch.net/?id=111&nr=146195) :: **WON: \\*\\*\\*1/2** ::::',
    '**[AEW World Trios Title](https://www.cagematch.net/?id=5&nr=5548) Trios Roulette Royale Match**',
    '[Swerve Strickland](https://www.cagematch.net/?id=2&nr=12703&name=Swerve+Strickland) & [The New Level](https://www.cagematch.net/?id=28&nr=9622&name=The+New+Level) ([Austin Creed](https://www.cagematch.net/?id=2&nr=4955&name=Austin+Creed) & [Kofi](https://www.cagematch.net/?id=2&nr=3687&name=Kofi)) defeat [Adam Page](https://www.cagematch.net/?id=2&nr=11161&name=Adam+Page) & [Brodido](https://www.cagematch.net/?id=28&nr=13860&name=Brodido) ([Bandido](https://www.cagematch.net/?id=2&nr=16339&name=Bandido) & [Brody King](https://www.cagematch.net/?id=2&nr=18672&name=Brody+King)) (39:04) - **TITLE CHANGE !!!**',
    ':::: [**Matchguide Rating: 9.68 based on 1283 votes.**](https://www.cagematch.net/?id=111&nr=146211) :: **WON: \\*\\*\\*\\*\\*\\*1/2** ::::',
    '**[AEW World Title](https://www.cagematch.net/?id=5&nr=4331) Match**',
    '[Will Ospreay](https://www.cagematch.net/?id=2&nr=14028&name=Will+Ospreay) defeats [Kenny Omega](https://www.cagematch.net/?id=2&nr=2906&name=Kenny+Omega) (34:25) - **TITLE CHANGE !!!**'
  ].join('\n');
  const notes = parseWikipediaCardPaste(paste);
  assert.equal(notes.length, 2);
  assert.deepEqual(notes.map(row => row.cage), [6.43, 9.68]);
  assert.deepEqual(notes.map(row => row.cageVotes), [693, 1283]);
  assert.deepEqual(notes.map(row => row.stars), [3.5, 6.5]);
  assert.ok(notes.every(row => !/TITLE CHANGE|defeats/i.test(row.label)));

  const linkedCard = [
    { label: 'Swerve Strickland & The New Level (Austin Creed & Kofi) vs. Adam Page & Brodido (Bandido & Brody King)' },
    { label: 'Will Ospreay vs. Kenny Omega' }
  ];
  const applied = matchCagematchRatingsToCard(linkedCard, notes);
  assert.equal(applied.matched, 2);
  assert.equal(applied.unmatched, 0);
  assert.deepEqual(applied.matches.map(row => row.cage), [6.43, 9.68]);
  assert.deepEqual(applied.matches.map(row => row.stars), [3.5, 6.5]);
});


test('plain-text CAGEMATCH paste reads ratings after each result and matches the linked card', () => {
  const paste = [
    'AEW Continental Title Continental Challenge Cup Final Match',
    'Jon Moxley (c) defeats Nigel McGuinness (17:12)',
    ':::: Matchguide Rating: 8.53 based on 876 votes. :: WON: ****1/2 ::::',
    'AEW International Title Three Way Match',
    'Kazuchika Okada defeats Kyle Fletcher (c) and Konosuke Takeshita (13:13) - TITLE CHANGE !!!',
    ':::: Matchguide Rating: 7.07 based on 749 votes. :: WON: ****3/4 ::::'
  ].join('\n');

  const notes = parseCagematchRatingPaste(paste);
  assert.equal(notes.length, 2);
  assert.deepEqual(notes.map(row => row.cage), [8.53, 7.07]);
  assert.deepEqual(notes.map(row => row.cageVotes), [876, 749]);
  assert.deepEqual(notes.map(row => row.stars), [4.5, 4.75]);
  assert.ok(notes.every(row => row._participantKeys.length === 0));
  assert.ok(notes[1].label.includes('vs.'));
  assert.doesNotMatch(notes[1].label, /TITLE CHANGE|13:13/);

  const linkedCard = [
    { label: 'Jon Moxley vs. Nigel McGuinness' },
    { label: 'Kazuchika Okada vs. Kyle Fletcher vs. Konosuke Takeshita' }
  ];
  const applied = matchCagematchRatingsToCard(linkedCard, notes);
  assert.equal(applied.matched, 2);
  assert.equal(applied.unmatched, 0);
  assert.deepEqual(applied.matches.map(row => row.cage), [8.53, 7.07]);
  assert.deepEqual(applied.matches.map(row => row.stars), [4.5, 4.75]);
});


test('plain-text CAGEMATCH paste also supports ratings before the next result', () => {
  const paste = [
    ':::: Matchguide Rating: 8.53 based on 876 votes. :: WON: ****1/2 ::::',
    'AEW Continental Title Continental Challenge Cup Final Match',
    'Jon Moxley (c) defeats Nigel McGuinness (17:12)',
    ':::: Matchguide Rating: 7.07 based on 749 votes. :: WON: ****3/4 ::::',
    'AEW International Title Three Way Match',
    'Kazuchika Okada defeats Kyle Fletcher (c) and Konosuke Takeshita (13:13) - TITLE CHANGE !!!'
  ].join('\n');

  const notes = parseCagematchRatingPaste(paste);
  assert.equal(notes.length, 2);
  assert.deepEqual(notes.map(row => row.cage), [8.53, 7.07]);
  assert.deepEqual(notes.map(row => row.cageVotes), [876, 749]);
  assert.deepEqual(notes.map(row => row.stars), [4.5, 4.75]);

  const applied = matchCagematchRatingsToCard([
    { label: 'Jon Moxley vs. Nigel McGuinness' },
    { label: 'Kazuchika Okada vs. Kyle Fletcher vs. Konosuke Takeshita' }
  ], notes);
  assert.equal(applied.matched, 2);
  assert.deepEqual(applied.matches.map(row => row.cage), [8.53, 7.07]);
});


test('rich CAGEMATCH clipboard keeps the individual Matchguide link instead of choosing unlinked plain text', () => {
  const plain = [
    'Matchguide Rating: 8.53 based on 876 votes. :: WON: ****1/2',
    'AEW Continental Title Continental Challenge Cup Final Match',
    'Jon Moxley defeats Nigel McGuinness (17:12)'
  ].join('\n');
  const html = [
    '<p><a href="https://www.cagematch.net/?id=111&amp;nr=146194">Matchguide Rating: 8.53 based on 876 votes.</a> :: WON: ****1/2</p>',
    '<p>AEW Continental Title Continental Challenge Cup Final Match</p>',
    '<p><a href="https://www.cagematch.net/?id=2&amp;nr=3940">Jon Moxley</a> defeats <a href="https://www.cagematch.net/?id=2&amp;nr=484">Nigel McGuinness</a> (17:12)</p>'
  ].join('');

  const notes = parseCagematchRatingPaste(plain, html);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].cage, 8.53);
  assert.equal(notes[0].cageVotes, 876);
  assert.equal(notes[0].stars, 4.5);
  assert.equal(notes[0].cageSource, 'https://www.cagematch.net/?id=111&nr=146194');
  assert.equal(notes[0].source, 'https://www.cagematch.net/?id=111&nr=146194');

  const applied = matchCagematchRatingsToCard([
    { label: 'Jon Moxley vs. Nigel McGuinness' }
  ], notes);
  assert.equal(applied.matched, 1);
  assert.equal(applied.matches[0].cageSource, 'https://www.cagematch.net/?id=111&nr=146194');
  assert.equal(applied.matches[0].source, 'https://www.cagematch.net/?id=111&nr=146194');
});

test('notes-only import accepts plain text without fight URLs and never borrows the event reference', async () => {
  const fs = await import('node:fs/promises');
  const js = await fs.readFile(new URL('../assets/push2fast/card-admin-rc5.js', import.meta.url), 'utf8');
  assert.match(js, /const sourceUrl=selectedSource\(parsedMatches\)/);
  assert.match(js, /const draft=\{id:event\.id,matches,complete:false,ratingsOnly:true,mode:'ratings_only'\}/);
  assert.doesNotMatch(js, /const sourceUrl=selectedSource\(result\.matches\)/);
  assert.match(js, /some\(item=>!item\.existing\|\|item\.reorder\)/);
  assert.match(js, /if\(isNotesOnly\)\{[\s\S]*?if\(exactRef\)\{match\.cageSource=exactRef;match\.source=exactRef;\}[\s\S]*?return match;/);
  assert.match(js, /sourceValue=sourceUrl\|\|sourceValue/);
  assert.doesNotMatch(js, /missingFightReferences/);
  assert.match(js, /Referência CAGEMATCH desta luta/);
  assert.match(js, /const exactRef=exactCagematchMatchReference\(match\.cageSource\)\|\|exactCagematchMatchReference\(match\.source\)/);

  const notes = parseCagematchRatingPaste([
    ':::: Matchguide Rating: 8.53 based on 876 votes. :: WON: ****1/2 ::::',
    'AEW Continental Title Match',
    'Jon Moxley defeats Nigel McGuinness (17:12)'
  ].join('\n'));
  assert.equal(notes.length, 1);
  assert.equal(notes[0].cage, 8.53);
  assert.equal(notes[0].stars, 4.5);
  assert.equal(notes[0].cageSource, undefined);

  const existingFightReference = 'https://www.cagematch.net/?id=111&nr=146194';
  const applied = matchCagematchRatingsToCard([{
    label: 'Jon Moxley vs. Nigel McGuinness',
    cageSource: existingFightReference,
    source: existingFightReference
  }], notes);
  assert.equal(applied.matched, 1);
  assert.equal(applied.matches[0].cage, 8.53);
  assert.equal(applied.matches[0].stars, 4.5);
  assert.equal(applied.matches[0].cageSource, existingFightReference);
  assert.equal(applied.matches[0].source, existingFightReference);
});


test('full nine-fight CAGEMATCH plain-text paste applies all WON and Matchguide ratings without URLs', () => {
  const resultLines = [
    ['AEW World Trios Title Trios Roulette Royale Match', 'Swerve Strickland & The New Level (Austin Creed & Kofi) (w/Prince Nana) defeat Adam Page & Brodido (Bandido & Brody King) (c) and Bang Bang Gang (Austin Gunn, Colten Gunn & Jay White) and Death Riders (Claudio Castagnoli, PAC & Wheeler Yuta) (w/Marina Shafir) and The Conglomeration (Kyle O\'Reilly, Orange Cassidy & Roderick Strong) and The Demand (Bishop Kaun, Ricochet & Toa Liona) and The Dogs (Clark Connors, David Finlay & Gabe Kidd) (39:04) - TITLE CHANGE !!!'],
    ['AEW Women\'s World Tag Team Title Match', 'The Brawling Birds (Alex Windsor & Jamie Hayter) defeat Divine Dominion (Lena Kross & Megan Bayne) (c) (11:40) - TITLE CHANGE !!!'],
    ['AEW Continental Title Continental Challenge Cup Final Match', 'Jon Moxley (c) defeats Nigel McGuinness (17:12)'],
    ['AEW International Title Three Way Match', 'Kazuchika Okada defeats Kyle Fletcher (c) and Konosuke Takeshita (13:13) - TITLE CHANGE !!!'],
    ['AEW World Title #1 Contendership Casino Gauntlet Match', 'Andrade El Idolo defeats Daniel Garcia and Jack Perry and Jericho and Komander and Mark Davis and Mike Bailey and Mistico and MJF and Nick Wayne and Tommaso Ciampa (21:06)'],
    ['AEW World Tag Team Title Match', 'Cage And Cope (Adam Copeland & Christian Cage) (c) defeat The Young Bucks (Matt Jackson & Nick Jackson) (20:06)'],
    ['AEW TNT Title Falls Count Anywhere Match', 'Darby Allin defeats Kevin Knight (c) (15:48) - TITLE CHANGE !!!'],
    ['AEW Women\'s World Title Match', 'Mercedes Mone defeats Willow Nightingale (c) (21:52) - TITLE CHANGE !!!'],
    ['AEW World Title Match', 'Will Ospreay (w/Callum Newman, Francesco Akira & HENARE) defeats Kenny Omega (w/Brandon Cutler, Matt Jackson, Michael Nakazawa & Nick Jackson) (c) (34:25) - TITLE CHANGE !!!']
  ];
  const ratings = [
    [6.43, 693, 3.5], [6.38, 698, 3.5], [8.03, 832, 4.5],
    [8.53, 876, 4.5], [7.07, 749, 4.75], [7.59, 793, 4.25],
    [7.49, 806, 4.5], [9.32, 1036, 5], [9.68, 1283, 6.5]
  ];
  const paste = [];
  for (let i = 0; i < resultLines.length; i++) {
    const [heading, result] = resultLines[i];
    const [cage, votes, stars] = ratings[i];
    const whole = Math.floor(stars);
    const fraction = stars - whole;
    const won = '*'.repeat(whole) + (fraction === .5 ? '1/2' : fraction === .25 ? '1/4' : fraction === .75 ? '3/4' : '');
    paste.push(':::: Matchguide Rating: ' + cage.toFixed(2) + ' based on ' + votes + ' votes. :: WON: ' + won + ' ::::');
    paste.push(heading);
    paste.push(result);
  }

  const notes = parseCagematchRatingPaste(paste.join('\n'));
  assert.equal(notes.length, 9);
  assert.deepEqual(notes.map(row => [row.cage, row.cageVotes, row.stars]), ratings);
  assert.ok(notes.every(row => !row.cageSource && !row.source));

  const card = notes.map(row => ({ label: row.label }));
  const applied = matchCagematchRatingsToCard(card, notes);
  assert.equal(applied.matched, 9);
  assert.equal(applied.unmatched, 0);
  assert.equal(applied.ambiguous, 0);
  assert.deepEqual(applied.matches.map(row => [row.cage, row.cageVotes, row.stars]), ratings);
  assert.ok(applied.matches.every(row => !row.cageSource && !row.source),
    'the event URL must not be copied into individual fight reference fields');
});


test('Apply Notes 2 performs Oracle preview and approval in the same click', async () => {
  const fs = await import('node:fs/promises');
  const js = await fs.readFile(new URL('../assets/push2fast/card-admin-rc5.js', import.meta.url), 'utf8');
  const start = js.indexOf("const noteConvert=button('Aplicar notas 2'");
  const end = js.indexOf('notesBox.append(notePasteInput,noteConvert,notePasteStatus);', start);
  assert.ok(start >= 0 && end > start);
  const handler = js.slice(start, end);
  assert.doesNotMatch(handler, /selectedSource\(result\.matches\)|source:sourceUrl|fonte HTTPS/);
  assert.match(handler, /const draft=\{id:event\.id,matches,complete:false,ratingsOnly:true,mode:'ratings_only'\}/);
  assert.match(handler, /some\(item=>!item\.existing\|\|item\.reorder\)/);
  assert.match(handler, /R\.jojoAccount\('community_rc5_preview',draft\)/);
  assert.match(handler, /R\.jojoAccount\('community_rc5_approve',\{\.\.\.draft,preview:data\.token,verified:true\}\)/);
  assert.doesNotMatch(handler, /previewBtn\.click\(\)/);
  assert.match(handler, /referências individuais existentes/);
});
