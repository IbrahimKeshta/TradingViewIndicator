import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULTS, PRESETS } from '../backtest/ict-engine.mjs';
import { INPUTS, defaultValues, resolveConfig, loadValues, saveValues, isValidValue } from './inputs.mjs';
import { PINE_COLORS, colorNew } from './colors.mjs';
import { fmtPrice, fmtNum } from './format.mjs';

const fakeStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('schema matches every input declared in the Pine', () => {
  const src = fs.readFileSync(new URL('../../src/ict-rsi-ma-indicator.pine', import.meta.url), 'utf8');
  const ids = [...src.matchAll(/^(\w+)\s*=\s*input\./gm)].map((m) => m[1]);
  assert.equal(ids.length, 125);
  assert.deepEqual(INPUTS.map((i) => i.id), ids);
});

test('the Preset input mirrors the Pine options and tooltip', () => {
  const src = fs.readFileSync(new URL('../../src/ict-rsi-ma-indicator.pine', import.meta.url), 'utf8');
  const line = src.split(/\r?\n/).find((l) => l.startsWith('presetInput '));
  const options = JSON.parse(/options = (\[[^\]]*\])/.exec(line)[1]);
  const tooltip = JSON.parse(/tooltip = ("(?:[^"\\]|\\.)*")/.exec(line)[1]);
  const p = INPUTS.find((i) => i.id === 'presetInput');
  assert.deepEqual(p.options, options);
  assert.equal(p.tooltip, tooltip);
  assert.ok(options.includes('EGX Daily · One Position'));
});

test('the four Index Filter inputs are flagged unavailable', () => {
  const idx = INPUTS.filter((i) => i.group === 'Index Filter');
  assert.deepEqual(idx.map((i) => i.id), ['requireIndexTrend', 'indexMode', 'idxRegimeLen', 'idxSlopeLen']);
  for (const i of idx) assert.equal(i.unavailable, 'Not available on ThndrX: the index needs a second data feed.');
  assert.ok(INPUTS.filter((i) => i.group !== 'Index Filter').every((i) => i.unavailable === undefined));
});

test('defaults resolve to engine DEFAULTS', () => {
  const { engineCfg } = resolveConfig(defaultValues());
  let checked = 0;
  for (const [k, v] of Object.entries(engineCfg)) if (k in DEFAULTS && k !== 'killzoneAlwaysEarned') { assert.deepEqual(v, DEFAULTS[k], k); checked++; }
  assert.ok(checked > 80, `only ${checked} engine keys compared`);
  assert.equal(engineCfg.killzoneAlwaysEarned, false);
  assert.equal(engineCfg.testStart, DEFAULTS.testStart); // ms in the form, seconds in the engine
});

test('EGX Daily resolves to the egx-daily preset', () => {
  const { engineCfg, presetTag } = resolveConfig({ ...defaultValues(), presetInput: 'EGX Daily' });
  for (const [k, v] of Object.entries(PRESETS['egx-daily'])) assert.deepEqual(engineCfg[k], v, k);
  assert.equal(engineCfg.trailTier, 'Major');
  assert.equal(engineCfg.minRiskTicks, 10);
  assert.equal(presetTag, ' · EGX DAILY');
  assert.equal(resolveConfig(defaultValues()).presetTag, '');
});

test('Custom preset passes the raw inputs through to the engine keys', () => {
  const { engineCfg } = resolveConfig({ ...defaultValues(), stopOnCloseOnlyIn: true, trailTierInput: 'Major', minRiskTicksIn: 7, maTypeInput: 'SMA' });
  assert.equal(engineCfg.stopOnCloseOnly, true);
  assert.equal(engineCfg.trailTier, 'Major');
  assert.equal(engineCfg.minRiskTicks, 7);
  assert.equal(engineCfg.maType, 'SMA');
  assert.equal(engineCfg.runnerMode, false);
});

test('index filter is forced off', () => {
  assert.equal(resolveConfig({ ...defaultValues(), requireIndexTrend: true }).engineCfg.requireIndexTrend, false);
});

test('display carries show flags, colours and panel settings under their Pine names', () => {
  const { display } = resolveConfig(defaultValues());
  assert.equal(display.showFVG, true);
  assert.equal(display.panelPosInput, 'Bottom Right');
  assert.equal(display.panelPos, 'Bottom Right');
  assert.equal(display.panelBg, 'rgba(54, 58, 69, 0.2)');
  assert.equal(display.panelBgColor, display.panelBg);
  assert.equal(display.majorTagColor, PINE_COLORS.orange);
  assert.equal(display.rsiOverbought, 70);
  assert.equal(display.rsiOversold, 30);
  assert.equal(display.htfSwingLen, 5);
  assert.equal(display.htfBiasTf, '1D');
  assert.equal(display.kumoBullColor, 'rgba(76, 175, 80, 0.15)');
  for (const raw of ['stopOnCloseOnlyIn', 'runnerModeIn', 'trailTierInput', 'minRiskTicksIn', 'testStart']) assert.ok(!(raw in display), raw);
});

test('every colour default is a concrete colour value', () => {
  for (const i of INPUTS.filter((x) => x.type === 'color')) assert.match(i.def, /^(#[0-9A-F]{6}|rgba\(.+\))$/, i.id);
});

test('loadValues repairs storage', () => {
  const s = fakeStorage({ 'thndrx-ict:inputs:v1': JSON.stringify({ minScore: 'x', bogus: 1, rsiLength: 21, presetInput: 'Nope', showFVG: false }) });
  const v = loadValues(s);
  assert.equal(v.minScore, 5);
  assert.ok(!('bogus' in v));
  assert.equal(v.rsiLength, 21);
  assert.equal(v.presetInput, 'Custom');
  assert.equal(v.showFVG, false);
  assert.deepEqual(Object.keys(v), INPUTS.map((i) => i.id));
});

test('loadValues survives missing or corrupt storage', () => {
  assert.deepEqual(loadValues(fakeStorage()), defaultValues());
  assert.deepEqual(loadValues(fakeStorage({ 'thndrx-ict:inputs:v1': '{not json' })), defaultValues());
  assert.deepEqual(loadValues(fakeStorage({ 'thndrx-ict:inputs:v1': '[1]' })), defaultValues());
});

test('saveValues round-trips through loadValues', () => {
  const s = fakeStorage();
  const v = { ...defaultValues(), majorLookback: 30, presetInput: 'EGX Daily', majorTagColor: '#112233' };
  saveValues(s, v);
  assert.deepEqual(loadValues(s), v);
});

test('format', () => {
  assert.equal(fmtPrice(12.3, 0.01), '12.30');
  assert.equal(fmtPrice(12.3, 1), '12');
  assert.equal(fmtPrice(12.3, 0.25), '12.30');
  assert.equal(fmtPrice(1.23456, 0.00001), '1.23456');
  assert.equal(fmtNum(54.1, '#.##'), '54.1');
  assert.equal(fmtNum(54, '#.##'), '54');
  assert.equal(fmtNum(54.126, '#.##'), '54.13');
  assert.equal(fmtNum(-0.04, '0.0'), '-0.0');
  assert.equal(fmtNum(2.5, '0.00'), '2.50');
  assert.equal(fmtNum(7.4, '0'), '7');
  assert.equal(colorNew('#FF9800', 80), 'rgba(255, 152, 0, 0.2)');
  assert.equal(colorNew('#fff', 0), 'rgba(255, 255, 255, 1)');
  assert.equal(colorNew(PINE_COLORS.red, 85), 'rgba(242, 54, 69, 0.15)');
});

test('loadValues accepts only #RRGGBB and rgba(r, g, b, a) colours', () => {
  const load = (c) => loadValues(fakeStorage({ 'thndrx-ict:inputs:v1': JSON.stringify({ majorTagColor: c }) })).majorTagColor;
  const def = INPUTS.find((i) => i.id === 'majorTagColor').def;
  for (const ok of ['#112233', '#AbCdEf', 'rgba(54, 58, 69, 0.2)', 'rgba(0,0,0,1)', 'rgba(255, 255, 255, 0)']) assert.equal(load(ok), ok, ok);
  for (const bad of ['#123', '#1122334', '#11223344', 'rgb(1, 2, 3)', 'rgba(1, 2, 3)', 'rgba(256, 0, 0, 0.5)', 'rgba(1, 2, 3, 1.5)', 'rgba(1, 2, 3, 0.5) x', 'red', 7]) {
    assert.equal(load(bad), def, String(bad));
  }
});

test('loadValues falls back to defaults for malformed sessions and unknown timezones', () => {
  const s = fakeStorage({ 'thndrx-ict:inputs:v1': JSON.stringify({ londonSession: '0300-0600', newYorkSession: '7-10', asiaSession: '2000-0000x', sessionTimezone: 'Mars/Olympus' }) });
  const v = loadValues(s);
  assert.equal(v.londonSession, '0300-0600');
  assert.equal(v.newYorkSession, '0700-1000');
  assert.equal(v.asiaSession, '2000-0000');
  assert.equal(v.sessionTimezone, 'America/New_York');
  const ok = loadValues(fakeStorage({ 'thndrx-ict:inputs:v1': JSON.stringify({ sessionTimezone: 'Africa/Cairo' }) }));
  assert.equal(ok.sessionTimezone, 'Africa/Cairo');
});

test('isValidValue is the check loadValues and saveValues apply', () => {
  const tz = INPUTS.find((i) => i.id === 'sessionTimezone'), rsi = INPUTS.find((i) => i.id === 'rsiLength');
  assert.equal(isValidValue(tz, 'Europe/London'), true);
  assert.equal(isValidValue(tz, ''), false);
  assert.equal(isValidValue(rsi, 0), false);
  assert.equal(isValidValue(rsi, 14), true);
});
