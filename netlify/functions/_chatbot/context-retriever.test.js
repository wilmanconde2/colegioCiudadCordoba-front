import test from 'node:test';
import assert from 'node:assert/strict';

import { CONTEXT_LIMITS, retrieveRelevantContext } from './context-retriever.js';
import { SCHOOL_CONTEXT } from './colegio-knowledge.js';
import { buildProviderMessages } from './prompt.js';

const getSystemMessage = (message, history = []) =>
  buildProviderMessages(message, history).find((item) => item.role === 'system')?.content || '';

test('recupera el contexto vigente de matrícula sin año explícito', () => {
  const context = retrieveRelevantContext('¿Cuánto cuesta la matrícula?');

  assert.match(context, /Costos educativos 2027/i);
  assert.match(context, /\$407\.000/);
  assert.doesNotMatch(context, /HORARIO DE ATENCIÓN A PADRES|Matrícula 2026/i);
});

test('recupera contexto relevante de una persona sin cargar todos los docentes', () => {
  const context = retrieveRelevantContext('¿Cuándo atiende Lady Rojas Aranda?');

  assert.match(context, /Lady Rojas Aranda/);
  assert.doesNotMatch(context, /Roosevel Lopez/);
  assert.doesNotMatch(context, /Gustavo García/);
});

test('respeta el límite máximo de caracteres del contexto recuperado', () => {
  const context = retrieveRelevantContext(
    'Necesito información sobre matrícula, pensión, pagos, horarios, docentes y cronograma',
    [],
    { maxChars: 1800, maxEntries: 8 }
  );

  assert.ok(context.length <= 1800);
});

test('el prompt no vuelve a incluir SCHOOL_CONTEXT completo ni expone tarifas históricas', () => {
  const system = getSystemMessage('¿Qué menú ofrecen mañana en la cafetería?');
  const historicalSystem = getSystemMessage('¿Cuánto vale la matrícula 2026?');

  assert.ok(system.length < SCHOOL_CONTEXT.length / 2);
  assert.doesNotMatch(system, /DIRECTORES DE GRUPO 2026:/);
  assert.match(system, /No se encontró información institucional relevante/);
  assert.match(historicalSystem, /exclusivamente valores confirmados del año lectivo 2027/i);
  assert.doesNotMatch(historicalSystem, /Matrícula ordinaria|Pensiones 2027|\$\d/);
});

test('el prompt se mantiene ampliamente por debajo del límite gratuito de Groq', () => {
  const history = [
    { role: 'user', text: 'Necesito información general del colegio y sus servicios.' },
    { role: 'assistant', text: 'Claro, dime qué aspecto necesitas.' },
    { role: 'user', text: 'También sobre docentes y horarios.' },
    { role: 'assistant', text: '¿Qué docente o grado necesitas?' },
  ];
  const messages = buildProviderMessages(
    'Explícame costos, pagos, cronograma, docentes y modalidades del colegio',
    history
  );
  const serialized = JSON.stringify(messages);

  assert.ok(serialized.length < 12000, `Prompt demasiado grande: ${serialized.length} caracteres`);
  assert.equal(CONTEXT_LIMITS.maxChars, 6500);
});


test('prioriza propuesta de valor para preguntas persuasivas sin quedarse en identidad y lema', () => {
  const context = retrieveRelevantContext(
    'Redacta una respuesta breve para un padre que pregunta por qué debería considerar este colegio para su hijo.'
  );

  assert.match(context, /Servicios y propuesta institucional/i);
  assert.match(context, /formación académica, deportiva, cultural, artística y en valores/i);
  assert.match(context, /Modalidades Comercial e Industrial|Misión/i);
  assert.doesNotMatch(context, /^Información general del colegio:/i);
});

test('recupera fortalezas académicas y formativas con contexto diverso', () => {
  const context = retrieveRelevantContext(
    'Compara brevemente las principales fortalezas académicas y formativas del colegio.'
  );

  assert.match(context, /Servicios y propuesta institucional/i);
  assert.match(context, /Modalidades Comercial e Industrial/i);
  assert.match(context, /robótica|tecnología/i);
});

test('el prompt de propuesta de valor instruye síntesis factual y mantiene tamaño seguro', () => {
  const system = getSystemMessage(
    'Redacta una respuesta breve para un padre que pregunta por qué debería considerar este colegio para su hijo.'
  );

  assert.match(system, /integra de 2 a 4 hechos institucionales relevantes/i);
  assert.match(system, /No des opiniones ni promesas/i);
  assert.ok(system.length < 10000, `Prompt demasiado grande: ${system.length} caracteres`);
});


test('prioriza tecnología, robótica y formación técnica para una explicación específica', () => {
  const context = retrieveRelevantContext(
    'Describe de forma breve cómo se integran la tecnología, la robótica y la formación técnica en la propuesta educativa del colegio.'
  );

  assert.match(context, /Modalidades Comercial e Industrial/i);
  assert.match(context, /robótica|programación|electricidad|ciencia y tecnología/i);
  assert.match(context, /Visión|Misión|Servicios y propuesta institucional/i);
  assert.doesNotMatch(context, /^Información general del colegio:/i);
});

test('prioriza modalidades y competencias laborales cuando preguntan por futuro laboral', () => {
  const context = retrieveRelevantContext(
    'Resume cómo se relacionan las modalidades Comercial e Industrial con la formación para el futuro laboral de los estudiantes.'
  );

  assert.match(context, /Modalidades Comercial e Industrial/i);
  assert.match(context, /competencias laborales|contabilidad|electricidad|electrónica|robótica/i);
  assert.match(context, /Misión|Perfiles COCICOR|Reseña histórica/i);
});

test('el prompt prohíbe inferir convenios, títulos o salidas laborales no afirmadas por la base', () => {
  const system = getSystemMessage(
    'Redacta una respuesta breve para una familia interesada en conocer las principales ventajas educativas del colegio.'
  );

  assert.match(system, /terminología institucional exacta/i);
  assert.match(system, /no deduzcas profesiones, empleos, certificaciones, convenios/i);
  assert.match(system, /explícitamente respaldado/i);
});

test('el prompt exige explicar relaciones y sintetizar cuando el usuario lo pide', () => {
  const system = getSystemMessage(
    'Resume cómo se relacionan las modalidades Comercial e Industrial con la formación para el futuro laboral de los estudiantes.'
  );

  assert.match(system, /sintetiza la respuesta/i);
  assert.match(system, /explica explícitamente la relación/i);
});


test('el prompt evita generalizaciones no respaldadas sobre robótica y formación técnica', () => {
  const system = getSystemMessage(
    '¿Cómo se integra la robótica en la formación de los estudiantes?'
  );

  assert.match(system, /no generalices a otros niveles/i);
  assert.match(system, /forma parte integral del plan de estudios/i);
  assert.match(system, /actividades prácticas/i);
  assert.match(system, /resultados laborales/i);
});


test('el prompt no convierte menciones curriculares en obligatoriedad o proyectos', () => {
  const system = getSystemMessage(
    '¿Cómo se integra la robótica en la formación de los estudiantes?'
  );

  assert.match(system, /no autoriza a afirmar que una asignatura o actividad es obligatoria/i);
  assert.match(system, /práctica, un proyecto, un taller/i);
  assert.match(system, /si el contexto solo dice que un área "se trabaja"/i);
  assert.match(system, /no añadas cómo se desarrolla, su obligatoriedad ni actividades asociadas/i);
});

test('retrieval solo envía costos 2027 y conserva la fecha calendario 2026', () => {
  const current = retrieveRelevantContext('¿Cuánto cuesta la matrícula?');
  const unsupported = retrieveRelevantContext('¿Cuánto cuesta la matrícula y pensión en 2026?');
  const mixed = retrieveRelevantContext('Compara tarifas educativas de 2026 y 2027.');
  const dated = retrieveRelevantContext('¿Cuánto cuesta la matrícula 2027 el 12/12/2026?');

  assert.match(current, /Costos educativos 2027/);
  assert.match(current, /\$407\.000/);
  assert.doesNotMatch(unsupported, /Costos educativos 2027|Matrícula 2026|Pensión .*2026/i);
  assert.doesNotMatch(mixed, /Costos educativos 2027|Matrícula 2026|Pensión .*2026/i);
  assert.match(dated, /Costos educativos 2027/);
  assert.match(dated, /\$407\.000/);
});
test('el prompt excluye turnos financieros históricos, conserva el contexto académico y la política vigente', () => {
  const history = [
    { role: 'user', text: '¿Cuánto valía la matrícula en 2026?' },
    { role: 'assistant', text: 'El valor era $387.000.' },
    { role: 'user', text: '¿Cuál fue el cronograma académico de 2026?' },
    { role: 'assistant', text: 'El calendario incluye varios periodos académicos.' },
  ];
  const serialized = JSON.stringify(buildProviderMessages('¿Qué servicios ofrece el colegio?', history));

  assert.doesNotMatch(serialized, /¿Cuánto valía la matrícula en 2026|\\$387\\.000/);
  assert.match(serialized, /cronograma académico de 2026/);
  assert.match(serialized, /periodos académicos/);
});
