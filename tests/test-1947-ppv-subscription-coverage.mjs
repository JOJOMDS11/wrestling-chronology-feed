import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { coverageMatches, entitlementCoversEvent } = require('../jojovendas/ppv-coverage.js');

const smackdown = { event_id: 'sd-2027-01-01', company: 'wwe', show_name: 'SmackDown', event_type: 'weekly' };
const raw = { event_id: 'raw-2027-01-04', company: 'wwe', show_name: 'Monday Night RAW', event_type: 'weekly' };
const rumble = { event_id: 'rumble-2027', company: 'wwe', show_name: 'Royal Rumble', title: 'Royal Rumble 2027', event_type: 'ppv' };
const worldsEnd = { event_id: 'worlds-end-2027', company: 'aew', show_name: 'AEW Worlds End', event_type: 'ppv' };

test('subscription can combine a specific weekly show with PPVs from one company', () => {
  const rules = [
    { type: 'show', company: 'wwe', show_name: 'SmackDown' },
    { type: 'event_kind', company: 'wwe', event_type: 'ppv' }
  ];
  assert.equal(coverageMatches(smackdown, rules), true);
  assert.equal(coverageMatches(rumble, rules), true);
  assert.equal(coverageMatches(raw, rules), false);
  assert.equal(coverageMatches(worldsEnd, rules), false);
});

test('company-wide coverage includes weekly shows and PPVs', () => {
  const entitlement = { scope_type: 'custom', scope_key: 'coverage:custom', coverage_rules: [{ type: 'company', company: 'wwe' }] };
  assert.equal(entitlementCoversEvent(entitlement, smackdown), true);
  assert.equal(entitlementCoversEvent(entitlement, raw), true);
  assert.equal(entitlementCoversEvent(entitlement, rumble), true);
  assert.equal(entitlementCoversEvent(entitlement, worldsEnd), false);
});

test('one event exclusion does not remove the rest of a broad subscription', () => {
  const entitlement = {
    scope_type: 'custom',
    coverage_rules: [
      { type: 'show', company: 'wwe', show_name: 'SmackDown' },
      { type: 'exclude_event', event_id: 'sd-2027-01-01' }
    ]
  };
  assert.equal(entitlementCoversEvent(entitlement, smackdown), false);
  assert.equal(entitlementCoversEvent(entitlement, { ...smackdown, event_id: 'sd-2027-01-08' }), true);
});

test('legacy company and show scopes still work with an event-specific exclusion', () => {
  const companyPlan = { scope_type: 'company', scope_key: 'wwe', coverage_rules: [{ type: 'exclude_event', event_id: 'sd-2027-01-01' }] };
  const showPlan = { scope_type: 'show', scope_key: 'wwe:smackdown', coverage_rules: [{ type: 'exclude_event', event_id: 'sd-2027-01-01' }] };
  assert.equal(entitlementCoversEvent(companyPlan, raw), true);
  assert.equal(entitlementCoversEvent(companyPlan, smackdown), false);
  assert.equal(entitlementCoversEvent(showPlan, smackdown), false);
  assert.equal(entitlementCoversEvent(showPlan, { ...smackdown, event_id: 'sd-2027-01-08' }), true);
});

test('custom subscription with a single event link only covers that event', () => {
  const entitlement = { scope_type: 'custom', coverage_rules: [{ type: 'event', event_id: rumble.event_id }] };
  assert.equal(entitlementCoversEvent(entitlement, rumble), true);
  assert.equal(entitlementCoversEvent(entitlement, smackdown), false);
});
