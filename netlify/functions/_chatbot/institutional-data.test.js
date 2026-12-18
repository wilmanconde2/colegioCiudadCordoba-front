import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACADEMIC_CALENDAR_2026,
  ADMISSIONS_2027,
  ADMISSION_STEPS_2027,
  COSTS_2026 as SHARED_COSTS_2026,
} from '../../../src/shared/institutional-data.js';
import { CONDICIONES, COSTOS_2026, PASOS_INSCRIPCION } from '../../../src/constants/inscripciones.js';
import {
  ACADEMIC_CALENDAR_2026 as KNOWLEDGE_CALENDAR,
  ADMISSIONS_2027 as KNOWLEDGE_ADMISSIONS,
  KNOWLEDGE_ENTRIES,
} from './colegio-knowledge.js';
import * as knowledge from './colegio-knowledge.js';
import { buildSystemPrompt } from './prompt.js';

test('el frontend conserva sus datos compartidos y Keyla no exporta tarifas históricas', () => {
  assert.strictEqual(PASOS_INSCRIPCION, ADMISSION_STEPS_2027);
  assert.strictEqual(CONDICIONES, ADMISSIONS_2027.conditions);
  assert.strictEqual(COSTOS_2026, SHARED_COSTS_2026);
  assert.strictEqual(KNOWLEDGE_ADMISSIONS, ADMISSIONS_2027);
  assert.strictEqual(KNOWLEDGE_CALENDAR, ACADEMIC_CALENDAR_2026);
  assert.equal('ENROLLMENT_2026' in knowledge, false);
  assert.equal('TUITION_FEES_2026' in knowledge, false);
});

test('el contexto de admisiones deriva el estado y requisitos publicados', () => {
  const entry = KNOWLEDGE_ENTRIES.find(({ id }) => id === 'inscripciones-2027');
  assert.match(entry.answer, /ya está disponible/i);
  assert.match(entry.answer, new RegExp(ADMISSIONS_2027.pagePath));
  assert.match(entry.answer, /Registro civil legible/i);
  assert.doesNotMatch(entry.answer, /estará disponible/i);
});

test('el prompt prohíbe ofrecer costos de años no confirmados', () => {
  const prompt = buildSystemPrompt('Contexto de prueba');
  assert.match(prompt, /exclusivamente valores confirmados del año lectivo 2027/i);
  assert.match(prompt, /no recuperes, reconstruyas, estimes ni compares tarifas/i);
  assert.match(prompt, /fecha calendario de 2026/i);
});

test('Keyla mantiene la información académica de 2026 que no corresponde a tarifas', () => {
  assert.ok(ACADEMIC_CALENDAR_2026.entries.includes('Grados grado 11: sábado 13 de diciembre.'));
  const entry = KNOWLEDGE_ENTRIES.find(({ id }) => id === 'cronograma-2026');
  assert.ok(entry);
  assert.match(entry.answer, /Cronograma 2026/);
});
