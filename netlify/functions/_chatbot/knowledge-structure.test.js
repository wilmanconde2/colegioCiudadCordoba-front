import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACADEMIC_CALENDAR_2026,
  ADMISSIONS_2027,
} from '../../../src/shared/institutional-data.js';
import * as knowledge from './colegio-knowledge.js';
import {
  buildAdmissionsKnowledge,
  buildCalendarKnowledge,
  buildCoordinationKnowledge,
  buildPsychologyKnowledge,
} from './knowledge/builders.js';
import { retrieveRelevantContext } from './context-retriever.js';

const hash = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

test('preserva exports, orden y contenido completo del knowledge', () => {
  assert.deepEqual(Object.keys(knowledge).sort(), [
    'ACADEMIC_CALENDAR_2026',
    'ADMISSIONS_2027',
    'APPOINTMENT_LINKS',
    'COORDINATORS',
    'DEFAULT_ANSWER',
    'GENERAL_CONTEXT',
    'GROUP_DIRECTORS',
    'KNOWLEDGE_ENTRIES',
    'PSYCHOLOGISTS',
    'SCHOOL_CONTEXT',
    'TEACHERS',
  ]);
  assert.deepEqual(knowledge.KNOWLEDGE_ENTRIES.map(({ id }) => id), [
    'identidad-colegio',
    'contacto',
    'horario-oficina',
    'mision',
    'vision',
    'jornadas',
    'pagos',
    'costos-educativos-2027',
    'inscripciones-2027',
    'cronograma-2026',
    'reuniones-padres-2026',
    'coordinacion',
    'psicologia',
    'servicios-institucionales',
    'deporte-ludica',
    'modalidades',
    'manual-convivencia',
    'evaluacion-promocion',
    'pqrs',
    'perfiles',
    'historia-resumen',
  ]);
  assert.equal(hash(knowledge.TEACHERS), 'b0521b08aaabfdb28da11d156109db7496cfeb894903a365b13e071b6affd287');
  assert.equal(hash(knowledge.GROUP_DIRECTORS), 'c2fbb365bfa65ce64aa103cf49ee442ceeaf02c33317f2013ffe60d6b712d1dc');
});

test('builders puros derivan el contenido desde los datos institucionales compartidos', () => {
  assert.strictEqual(knowledge.ADMISSIONS_2027, ADMISSIONS_2027);
  assert.strictEqual(knowledge.ACADEMIC_CALENDAR_2026, ACADEMIC_CALENDAR_2026);

  assert.equal(
    buildAdmissionsKnowledge(),
    knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'inscripciones-2027').answer,
  );
  assert.equal(
    buildCalendarKnowledge(),
    knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'cronograma-2026').answer,
  );
  assert.equal(
    buildCoordinationKnowledge(),
    knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'coordinacion').answer,
  );
  assert.equal(
    buildPsychologyKnowledge(),
    knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'psicologia').answer,
  );
});

test('retrieval conserva entradas críticas y contenido institucional existente', () => {
  const admissions = retrieveRelevantContext('¿Qué documentos necesito para inscripciones 2027?');
  const calendar = retrieveRelevantContext('¿Cuándo son los grados de grado 11?');

  assert.match(admissions, /Inscripciones 2027/);
  assert.match(admissions, /Registro civil legible/);
  assert.match(calendar, /Grados grado 11: sábado 13 de diciembre\./);
});

test('knowledge mantiene únicamente costos 2027 y el cronograma no financiero 2026', () => {
  const currentCosts = knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'costos-educativos-2027');
  const oldEnrollment = knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'matricula-2026');
  const oldTuition = knowledge.KNOWLEDGE_ENTRIES.filter(({ title }) => /pensión .*2026/i.test(title));
  const calendar = knowledge.KNOWLEDGE_ENTRIES.find(({ id }) => id === 'cronograma-2026');
  const schoolContext = knowledge.SCHOOL_CONTEXT;

  assert.ok(currentCosts);
  assert.equal(oldEnrollment, undefined);
  assert.deepEqual(oldTuition, []);
  assert.doesNotMatch(currentCosts.answer, /los de 2026 son históricos/i);
  assert.ok(calendar);
  assert.match(schoolContext, /Costos educativos 2027/);
  assert.doesNotMatch(schoolContext, /Matrícula 2026|Pensión .*2026/i);
});
