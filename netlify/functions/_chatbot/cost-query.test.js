import test from 'node:test';
import assert from 'node:assert/strict';

import { formatSpanishDate, getAcademicYears, getRequestedCalendarDate } from './cost-query.js';

test('distingue años lectivos de años calendario incluidos en fechas', () => {
  assert.deepEqual(getAcademicYears('Matrícula 2027 el 12/12/2026'), ['2027']);
  assert.deepEqual(getAcademicYears('Matrícula 2027 el 2026-12-12'), ['2027']);
  assert.deepEqual(getAcademicYears('Matrícula 2027 el 12 de diciembre de 2026'), ['2027']);
  assert.deepEqual(getAcademicYears('Tarifas 2026 y 2027'), ['2026', '2027']);
});

test('interpreta fechas válidas en formatos ISO, numérico día/mes y natural', () => {
  assert.equal(getRequestedCalendarDate('12/12/2026'), '2026-12-12');
  assert.equal(getRequestedCalendarDate('2026-12-12'), '2026-12-12');
  assert.equal(getRequestedCalendarDate('12 de diciembre de 2026'), '2026-12-12');
  assert.equal(formatSpanishDate('2026-12-12'), '12 de diciembre de 2026');
  assert.equal(getRequestedCalendarDate('31/02/2026'), null);
});
