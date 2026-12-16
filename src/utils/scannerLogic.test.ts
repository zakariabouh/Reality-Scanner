import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SCANS } from '../data/demoScans';
import {
  clampNormalized,
  filterScanHistory,
  normalizeSeverity,
  parseDataUrlImage,
  sanitizeConfidence,
  validateComponent,
  validateConditionAssessment,
  validateInternalsSchematic,
  validateObjectAnalysis,
} from './scannerLogic';

test('clampNormalized accepts valid [0,1] coordinates and rejects out-of-range values', () => {
  assert.equal(clampNormalized(0.45), 0.45);
  assert.equal(clampNormalized(0), 0);
  assert.equal(clampNormalized(1), 1);
  assert.equal(clampNormalized(-0.1), null);
  assert.equal(clampNormalized(1.2), null);
  assert.equal(clampNormalized(Number.NaN), null);
});

test('sanitizeConfidence normalizes both 0-1 and 0-100 scales', () => {
  assert.equal(sanitizeConfidence(0.94), 0.94);
  assert.equal(sanitizeConfidence(92), 0.92);
  assert.equal(sanitizeConfidence(1.5), 1);
  assert.equal(sanitizeConfidence(-2), 0);
});

test('validateComponent drops invalid coordinates instead of inventing them', () => {
  const valid = validateComponent(
    {
      id: 'c1',
      name: 'Alternator',
      approximatePosition: { x: 0.34, y: 0.64 },
      identificationConfidence: 0.95,
    },
    0,
  );
  assert.ok(valid);
  assert.deepEqual(valid.approximatePosition, { x: 0.34, y: 0.64 });

  const badCoords = validateComponent(
    {
      name: 'Hidden Sensor',
      approximatePosition: { x: 2.5, y: -0.4 },
    },
    1,
  );
  assert.ok(badCoords);
  assert.equal(badCoords.id, 'component_02');
  assert.equal(badCoords.approximatePosition, null);
});

test('validateObjectAnalysis enforces uncertainty flag when confidence is very low', () => {
  const result = validateObjectAnalysis({
    isUnclear: false,
    object: {
      name: 'Blurry Gear',
      category: 'Machinery',
      confidence: 0.15,
    },
  });
  assert.equal(result.isUnclear, true);
  assert.ok(result.clarificationPrompt && result.clarificationPrompt.length > 10);
});

test('validateConditionAssessment normalizes severity levels and sets safety notice', () => {
  assert.equal(normalizeSeverity('CRITICAL'), 'Severe');
  assert.equal(normalizeSeverity('low'), 'Minor');
  assert.equal(normalizeSeverity('unknown_level'), 'Unknown');

  const assessment = validateConditionAssessment({
    overallCondition: 'Fair',
    findings: [
      {
        issue: 'Surface rust',
        severity: 'moderate',
        description: 'Oxidation around bolt flange.',
        confidence: 0.82,
      },
    ],
  });
  assert.equal(assessment.findings[0].severity, 'Moderate');
  assert.equal(assessment.professionalInspectionRecommended, true);
  assert.ok(assessment.safetyNotice.length > 20);
});

test('validateInternalsSchematic preserves illustrative disclaimer', () => {
  const schematic = validateInternalsSchematic(
    {
      parts: [{ name: 'Rotor Core', layer: 'Core Mechanism', role: 'Rotates', howItWorks: 'Induces current' }],
    },
    'Electric Motor',
  );
  assert.ok(schematic.disclaimer.toLowerCase().includes('cannot see'));
  assert.equal(schematic.parts.length, 1);
});

test('filterScanHistory filters by query, category, and favorites', () => {
  const engineMatches = filterScanHistory(DEMO_SCANS, 'alternator', 'All', false);
  assert.equal(engineMatches.length, 1);
  assert.equal(engineMatches[0].id, 'demo-car-engine');

  const favorites = filterScanHistory(DEMO_SCANS, '', 'All', true);
  assert.equal(favorites.length, 2);

  const natureOnly = filterScanHistory(DEMO_SCANS, '', 'Nature', false);
  assert.equal(natureOnly.length, 1);
  assert.equal(natureOnly[0].id, 'demo-monstera-plant');
});

test('parseDataUrlImage validates MIME types and base64 format', () => {
  const parsed = parseDataUrlImage('data:image/jpeg;base64,ABC123==');
  assert.deepEqual(parsed, { mimeType: 'image/jpeg', base64: 'ABC123==' });
  assert.equal(parseDataUrlImage('https://example.com/test.jpg'), null);
  assert.equal(parseDataUrlImage('data:text/plain;base64,SGVsbG8='), null);
});
