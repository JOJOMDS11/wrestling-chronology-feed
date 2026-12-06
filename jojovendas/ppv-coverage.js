function normalizeKey(value) {
  return String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function safeText(value, max = 220) {
  return String(value || '').trim().slice(0, max);
}

function eventKind(event) {
  const explicit = normalizeKey(event?.event_type || event?.event_kind || '');
  if (['ppv', 'ple', 'premium live event'].includes(explicit)) return 'ppv';
  if (['special', 'especial', 'special event'].includes(explicit)) return 'special';
  const haystack = normalizeKey([event?.show_name, event?.title].join(' '));
  if (/\\b(ppv|pay per view|premium live event|ple)\\b/.test(haystack)) return 'ppv';
  if (/\\b(special|especiais|especial)\\b/.test(haystack)) return 'special';
  return 'weekly';
}

function coverageRules(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).flatMap(rule => {
    if (!rule || typeof rule !== 'object') return [];
    const type = String(rule.type || '');
    if (type === 'company') {
      const company = safeText(rule.company || rule.value, 60).toLowerCase();
      return company ? [{ type, company }] : [];
    }
    if (type === 'show') {
      const company = safeText(rule.company, 60).toLowerCase();
      const show_name = safeText(rule.show_name || rule.show, 160);
      return company && show_name ? [{ type, company, show_name }] : [];
    }
    if (type === 'event_kind') {
      const event_type = ['weekly', 'ppv', 'special'].includes(String(rule.event_type || rule.value)) ? String(rule.event_type || rule.value) : '';
      const company = safeText(rule.company || '', 60).toLowerCase();
      return event_type ? [{ type, event_type, ...(company ? { company } : {}) }] : [];
    }
    if (type === 'event' || type === 'exclude_event') {
      const event_id = safeText(rule.event_id, 220);
      return event_id ? [{ type, event_id }] : [];
    }
    return [];
  });
}

function coverageMatches(event, rules) {
  const company = normalizeKey(event?.company);
  const show = normalizeKey(event?.show_name);
  const kind = eventKind(event);
  const eventId = String(event?.event_id || '');
  const normalized = coverageRules(rules);
  if (normalized.some(rule => rule.type === 'exclude_event' && rule.event_id === eventId)) return false;
  return normalized.some(rule => {
    if (rule.type === 'company') return company === normalizeKey(rule.company);
    if (rule.type === 'show') return company === normalizeKey(rule.company) && show === normalizeKey(rule.show_name);
    if (rule.type === 'event_kind') return kind === rule.event_type && (!rule.company || company === normalizeKey(rule.company));
    if (rule.type === 'event') return eventId === rule.event_id;
    return false;
  });
}

function entitlementCoversEvent(entitlement, event) {
  const rules = coverageRules(entitlement?.coverage_rules);
  const eventId = String(event?.event_id || '');
  if (rules.some(rule => rule.type === 'exclude_event' && rule.event_id === eventId)) return false;
  if (rules.some(rule => rule.type === 'event' && rule.event_id === eventId)) return true;
  const hasBroadRules = rules.some(rule => ['company', 'show', 'event_kind'].includes(rule.type));
  if (hasBroadRules) return coverageMatches(event, rules);
  const key = normalizeKey(entitlement?.scope_key);
  const company = normalizeKey(event?.company);
  const show = normalizeKey(event?.show_name);
  if (entitlement?.scope_type === 'event') return String(entitlement?.event_id || '') === eventId;
  if (entitlement?.scope_type === 'company') return key === company;
  if (['show', 'team'].includes(String(entitlement?.scope_type || ''))) {
    return key === normalizeKey(String(event?.company || '') + ':' + String(event?.show_name || '')) || key === show;
  }
  return false;
}

module.exports = { normalizeKey, eventKind, coverageRules, coverageMatches, entitlementCoversEvent };
