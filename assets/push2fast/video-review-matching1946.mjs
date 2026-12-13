// Pure metadata interpretation for the Confirmar fonte de vídeo workflow.
// Publication timestamps are intentionally not used as event dates.
const COMPANY_PATTERNS = [
  ['cmll', /\bcmll\b|consejo mundial de lucha libre/],
  ['stardom', /world wonder ring stardom|\bstardom\b|スターダム/],
  ['aew', /all elite wrestling|\baew\b/],
  ['roh', /ring of honor|\broh\b|honorclub/],
  ['njpw', /new japan pro.?wrestling|\bnjpw\b/],
  ['wcw', /\bwcw\b|world championship wrestling/],
  ['ecw', /\becw\b|extreme championship wrestling/],
  ['lucha', /lucha underground/],
  ['tna', /\btna\b|impact wrestling/],
  ['nxt', /\bnxt\b/],
  ['wwe', /\bwwe\b|\bwwf\b|world wrestling entertainment|smackdown|smack down|\braw\b|wrestlemania|crown jewel/],
  ['noah', /\bnoah\b|pro wrestling noah/],
  ['ajpw', /\bajpw\b|all japan pro wrestling/],
  ['ddt', /\bddt\b|dramatic dream team/],
  ['dragongate', /dragon gate/],
  ['tjpw', /\btjpw\b|tokyo joshi/],
  ['sendaigirls', /sendai girls/],
  ['seadlinnng', /seadlinnng/],
  ['bjw', /\bbjw\b|big japan/],
  ['gleat', /\bgleat\b/],
  ['marvelous', /marvelous/],
  ['basara', /\bbasara\b/],
  ['ganbare', /ganbare/],
  ['marigold', /marigold/]
];

export function detectCompanies1946(candidate = {}) {
  const text = [candidate.title, candidate.description, candidate.profileName,
    candidate.author, candidate.uploader, candidate.origin, candidate.platform, candidate.company]
    .filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[._-]+/g, ' ');
  return COMPANY_PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([code]) => code);
}

export function detectCompany1946(candidate = {}) {
  return detectCompanies1946(candidate)[0] || '';
}

export function normalizeVideoTitle1946(title = '') {
  return String(title)
    .replace(/['’]([0-9]{2})(?![0-9])/g, (_, n) => ' ' + (Number(n) >= 70 ? '19' : '20') + n)
    .replace(/[_]+/g, ' ')
    .replace(/\bpathbof\b/ig, 'path of')
    .replace(/\bpathof\b/ig, 'path of')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseEventDate1946(title = '') {
  const text = String(title || '').replace(/_/g, ' ');
  function valid(y, m, d) {
    y = Number(y); m = Number(m); d = Number(d);
    if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const value = new Date(Date.UTC(y, m - 1, d));
    return value.getUTCFullYear() === y && value.getUTCMonth() === m - 1 && value.getUTCDate() === d
      ? String(y) + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') : '';
  }
  let m = text.match(/\b(20\d{2}|19\d{2})[.\/-](0?[1-9]|1[0-2])[.\/-](0?[1-9]|[12]\d|3[01])\b/);
  if (m) return valid(m[1], m[2], m[3]);
  m = text.match(/\b(0?[1-9]|1[0-2])[.\/-](0?[1-9]|[12]\d|3[01])[.\/-](20\d{2}|19\d{2})\b/);
  if (m) {
    const month = Number(m[1]), day = Number(m[2]);
    if (day > 12) return valid(m[3], month, day);
    if (month > 12) return valid(m[3], day, month);
    return '';
  }
  m = text.match(/\b(0?[1-9]|[12]\d|3[01])[.\/-](0?[1-9]|1[0-2])[.\/-](20\d{2}|19\d{2})\b/);
  if (m) {
    const day = Number(m[1]), month = Number(m[2]);
    return day > 12 ? valid(m[3], month, day) : '';
  }
  // Two-digit US month-day-year is accepted only when day > 12; the
  // reverse day-month-year is accepted only when day > 12. Otherwise ambiguous.
  m = text.match(/\b(0?[1-9]|1[0-2])[-.\/](0?[1-9]|[12]\d|3[01])[-.\/](\d{2})\b/);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]), y = Number(m[3]);
    if (a <= 12 && b > 12) return valid(y >= 70 ? 1900 + y : 2000 + y, a, b);
    if (a > 12 && b <= 12) return valid(y >= 70 ? 1900 + y : 2000 + y, b, a);
    return '';
  }
  m = text.match(/\b(0?[1-9]|[12]\d|3[01])[-.\/](0?[1-9]|1[0-2])[-.\/](\d{2})\b/);
  if (m) {
    const day = Number(m[1]), month = Number(m[2]), year = Number(m[3]);
    return day > 12 ? valid(year >= 70 ? 1900 + year : 2000 + year, month, day) : '';
  }
  const months = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  m = text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(19\d{2}|20\d{2})\b/i);
  if (m) return valid(m[3], months[m[1].toLowerCase()], m[2]);
  m = text.match(/\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(19\d{2}|20\d{2})\b/i);
  if (m) {
    const map = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    return valid(m[3], map[m[2].toLowerCase().slice(0, 3)], m[1]);
  }
  // Spanish and Portuguese dates: 22 de noviembre de 2026.
  m = text.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(19\d{2}|20\d{2})\b/i);
  if (m) {
    const map = { enero:1, febrero:2, marzo:3, abril:4, mayo:5, junio:6, julio:7,
      agosto:8, septiembre:9, setiembre:9, octubre:10, noviembre:11, diciembre:12 };
    return valid(m[3], map[m[2].toLowerCase()], m[1]);
  }
  m = text.match(/\b(\d{1,2})\s+(jan(?:eiro)?|fev(?:ereiro)?|mar(?:ço|co)?|abr(?:il)?|mai(?:o)?|jun(?:ho)?|jul(?:ho)?|ago(?:sto)?|set(?:embro)?|out(?:ubro)?|nov(?:embro)?|dez(?:embro)?)\s+(19\d{2}|20\d{2})\b/i);
  if (m) {
    const map = { jan:1, fev:2, mar:3, abr:4, mai:5, jun:6, jul:7, ago:8, set:9, out:10, nov:11, dez:12 };
    return valid(m[3], map[m[2].toLowerCase().slice(0,3)], m[1]);
  }
  // Japanese official schedules: 2026年11月8日.
  m = text.match(/(19\d{2}|20\d{2})年\s*(\d{1,2})月\s*(\d{1,2})日/);
  if (m) return valid(m[1], m[2], m[3]);
  return '';
}


const VERIFIED_EVENT_HINTS_1946 = [
  {
    company: 'cmll', date: '2026-10-17',
    title: 'CMLL Sábados De Coliseo',
    aliases: ['Arena Coliseo', 'Sábados de Coliseo', 'CMLL Sabados De Coliseo'],
    show: 'Arena Coliseo', eventType: 'full_show',
    category: 'CMLL / Arena Coliseo',
    cagematchId: '465294',
    cagematchUrl: 'https://www.cagematch.net/?id=1&nr=465294'
  },
  {
    id: 'reference:cmll:2026-11-16:lucha-kingdom',
    company: 'cmll',
    coPromotions: ['njpw'],
    requiresCoPromotions: ['cmll', 'njpw'],
    matchByAlias: true,
    year: 2026,
    date: '2026-11-16',
    title: 'CMLL/NJPW Lucha Kingdom',
    aliases: ['LUCHA KINGDOM', 'LUCHA KINGDOM 2026', "LUCHA KINGDOM '26",
      'CMLL x NJPW Lucha Kingdom', 'NJPW x CMLL Lucha Kingdom'],
    show: 'PPVs / Eventos especiais',
    eventType: 'ppv',
    category: 'CMLL / NJPW',
    description: 'Evento conjunto de CMLL e NJPW realizado em 16/11/2026 na Arena México, Cidade do México.',
    cagematchId: '456516',
    cagematchUrl: 'https://www.cagematch.net/?id=1&nr=456516',
    officialUrl: 'https://cmll.com/luchas/luchakingdom/'
  }
];

export function findVerifiedEventHint1946(candidate = {}, companyOverride = '') {
  const companies = detectCompanies1946(candidate);
  const company = companyOverride || companies[0] || '';
  const rawTitle = String(candidate.title || '');
  const title = normalizeVideoTitle1946(rawTitle).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const eventDate = parseEventDate1946(rawTitle) ||
    parseEventDate1946(candidate.eventDate || candidate.event_date || '');
  return VERIFIED_EVENT_HINTS_1946.find(h => {
    if (h.matchByAlias) {
      const companyMatch = h.company === company || (h.coPromotions || []).includes(company);
      const promotionsMatch = (h.requiresCoPromotions || []).every(code => companies.includes(code));
      const aliasMatch = (h.aliases || []).some(alias =>
        title.includes(normalizeVideoTitle1946(alias).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      );
      const year = title.match(/\b(19\d{2}|20\d{2})\b/)?.[1] || '';
      const dateMatch = eventDate ? eventDate === h.date : String(h.year || '') === year;
      return companyMatch && promotionsMatch && aliasMatch && dateMatch;
    }
    return h.company === company && h.date === eventDate &&
      (title.includes('arena coliseo') || title.includes('sabados de coliseo'));
  }) || null;
}


/**
 * Titles that describe clips/editorial compilations or one individual bout,
 * never a complete weekly show. Checked before persisted quality overrides.
 */
export function isNonShowContentTitle1946(value = '') {
  const text = String(value || '').normalize('NFKC').replace(/[_]+/g, ' ').toLowerCase();
  return /(?:\\b(?:highlights?|preview|trailer|teaser|recap|clips?|shorts?|reaction|review|press\\s+conference|podcast|interview|promo|compilation|watchalong|top[\\s._-]*\\d+|moments?|best\\s+of(?!\\s+(?:the\\s+)?super\\s+juniors?))\\b|\\bvs\\.?(?=\\s|$)|\\bversus\\b|\\bmatches?\\b|\\bbout\\b|хайлайт[а-яё]*|топ[\\s._-]*\\d+|момент[а-яё]*|нарезк[а-яё]*|обзор[а-яё]*|реакци[а-яё]*|промо[а-яё]*|melhores?\\s+momentos?|mejores?\\s+momentos?|destaques?|resumo|resumen)/i.test(text);
}

export function classifyVideo1946(candidate = {}) {
  const hint = findVerifiedEventHint1946(candidate);
  if (hint) return hint.eventType;
  const text = [candidate.title, candidate.description].filter(Boolean).join(' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\b(full match|vs|versus|single match|match)\b/.test(text)) return 'match';
  if (detectCompanies1946(candidate).includes('cmll') && /domingo familiar|viernes espectacular|sabados? de coliseo|arena coliseo/.test(text)) return 'full_show';
  if (detectCompanies1946(candidate).includes('tjpw') && /all rise/.test(text)) return 'special';
  if (detectCompanies1946(candidate).includes('noah') && /junior grand prix|jr\.? grand prix|legacy rise/.test(text)) return 'tournament';
  if (/\b(interview|press conference)\b/.test(text)) return 'interview';
  if (/\b(highlights?|best moments|recap)\b/.test(text)) return 'highlights';
  if (/\b(compilation|collection of matches|match collection)\b/.test(text)) return 'match_compilation';
  if (/\btournament|cup|league\b/.test(text)) return 'tournament';
  if (/\bpathbof\s+thunder\b|\bpathof\s+thunder\b|\bpath of thunder\b/.test(text) && /\bstardom\b/.test(text)) return 'ppv';
  if (/\bppv|pay per view\b/.test(text)) return 'ppv';
  if (/\bspecial|supershow\b/.test(text)) return 'special';
  if (/\b(full show|complete show|entire show)\b/.test(text)) return 'full_show';
  return 'uncertain';
}
