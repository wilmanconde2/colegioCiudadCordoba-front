// netlify/functions/_chatbot/local-answer.js

import {
  COORDINATORS,
  DEFAULT_ANSWER,
  GROUP_DIRECTORS,
  KNOWLEDGE_ENTRIES,
  PSYCHOLOGISTS,
  TEACHERS,
} from './colegio-knowledge.js';
import {
  ADMISSIONS_2027,
  ENROLLMENT_2026,
  ENROLLMENT_2027,
  TUITION_FEES_2026,
  TUITION_GROUPS_2027,
  TUITION_PAYMENT_WINDOWS_2027,
} from '../../../src/shared/institutional-data.js';

const normalize = (value = '') =>
  value
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const compact = (value = '') => normalize(value).replace(/[\s-]+/g, '');

const formatBulletList = (items) => items.map((item) => `- ${item}`).join('\n');

const buildAdmissionsAvailabilityAnswer = () =>
  `La información de Inscripciones 2027 ya está disponible en la sección Inscripciones de la página web (${ADMISSIONS_2027.pagePath}). Allí puedes consultar el proceso, los requisitos y las condiciones publicadas. El valor de la inscripción publicado es ${ADMISSIONS_2027.enrollmentFee}.`;

const buildAdmissionsRequirementsAnswer = () => `Requisitos publicados para Inscripciones 2027:
${formatBulletList(ADMISSIONS_2027.requirements)}
Valoración:
${formatBulletList(ADMISSIONS_2027.assessment)}`;

const containsPhrase = (text, phrase) => {
  const cleanText = ` ${normalize(text).replace(/-/g, ' ')} `;
  const cleanPhrase = normalize(phrase).replace(/-/g, ' ');
  return cleanPhrase ? cleanText.includes(` ${cleanPhrase} `) : false;
};

const hasAny = (text, phrases = []) => phrases.some((phrase) => containsPhrase(text, phrase));

const GRADE_ALIASES = {
  jardin: ['jardin', 'prejardin', 'preescolar'],
  transicion: ['transicion'],
  primero: ['primero', '1ro'],
  segundo: ['segundo', '2do'],
  tercero: ['tercero', '3ro'],
  cuarto: ['cuarto', '4to'],
  quinto: ['quinto', '5to'],
  sexto: ['sexto', '6to'],
  septimo: ['septimo', '7mo'],
  octavo: ['octavo', '8vo'],
  noveno: ['noveno', '9no'],
  decimo: ['decimo'],
  once: ['once'],
};

const NUMBER_TO_GRADE = {
  1: 'primero',
  2: 'segundo',
  3: 'tercero',
  4: 'cuarto',
  5: 'quinto',
  6: 'sexto',
  7: 'septimo',
  8: 'octavo',
  9: 'noveno',
  10: 'decimo',
  11: 'once',
};

const GRADE_TO_NUMBER = Object.fromEntries(
  Object.entries(NUMBER_TO_GRADE).map(([number, grade]) => [grade, Number(number)])
);

const getGradeKeyFromText = (text = '') => {
  for (const [grade, aliases] of Object.entries(GRADE_ALIASES)) {
    if (aliases.some((alias) => containsPhrase(text, alias))) return grade;
  }

  return null;
};

const getModality = (text = '') => {
  if (hasAny(text, ['com', 'comercial'])) return 'com';
  if (hasAny(text, ['ind', 'industrial'])) return 'ind';
  return null;
};

const extractRequestedCourse = (text = '') => {
  const raw = text.toString().toLowerCase();
  const clean = normalize(text).replace(/-/g, ' ');
  const labeledNumbers = clean.match(/\b(?:grado|curso|grupo|salon)\s+(1[01]|[1-9])\s+([1-5])\b/);

  if (labeledNumbers) {
    const gradeNumber = Number(labeledNumbers[1]);
    return {
      grade: NUMBER_TO_GRADE[gradeNumber],
      gradeNumber,
      section: String(Number(labeledNumbers[2])),
      modality: getModality(text),
    };
  }

  const separatedNumbers = raw.match(/\b(1[01]|[1-9])\s*(?:[.-]|[°º]\s*)\s*([1-5])\b/);

  if (separatedNumbers) {
    const gradeNumber = Number(separatedNumbers[1]);
    return {
      grade: NUMBER_TO_GRADE[gradeNumber],
      gradeNumber,
      section: String(Number(separatedNumbers[2])),
      modality: getModality(text),
    };
  }

  const grade = getGradeKeyFromText(text);

  if (!grade) return null;

  const aliases = GRADE_ALIASES[grade].map(normalize).join('|');
  const sectionMatch = clean.match(new RegExp(`\\b(?:${aliases})\\s+([1-5a-c])\\b`));

  return {
    grade,
    gradeNumber: GRADE_TO_NUMBER[grade] || null,
    section: sectionMatch ? sectionMatch[1] : null,
    modality: getModality(text),
  };
};

const parseStoredCourse = (course = '') => {
  const clean = normalize(course).replace(/-/g, ' ');
  const grade = getGradeKeyFromText(course);
  const numbers = clean.match(/\d+/g)?.map(Number) || [];

  if (grade) {
    const aliases = GRADE_ALIASES[grade].map(normalize).join('|');
    const sectionMatch = clean.match(new RegExp(`\\b(?:${aliases})\\s+([1-5a-c])\\b`));

    return {
      grade,
      gradeNumber: GRADE_TO_NUMBER[grade] || null,
      section: sectionMatch?.[1] || (numbers[0] ? String(numbers[0]) : null),
      modality: getModality(course),
    };
  }

  return {
    grade: NUMBER_TO_GRADE[numbers[0]] || null,
    gradeNumber: numbers[0] || null,
    section: numbers[1] ? String(numbers[1]) : null,
    modality: getModality(course),
  };
};

const courseMatchesQuestion = (course, question) => {
  const requested = extractRequestedCourse(question);

  if (!requested) return compact(question).includes(compact(course));

  const stored = parseStoredCourse(course);

  if (!stored.grade || stored.grade !== requested.grade) return false;
  if (requested.section && stored.section !== requested.section) return false;
  if (requested.modality && stored.modality !== requested.modality) return false;

  return true;
};

const teacherToAnswer = (teacher) => {
  const courses = teacher.courses?.length ? `\nCursos: ${teacher.courses.join(', ')}` : '';
  const subjects = teacher.subjects?.length
    ? `\nAsignaturas: ${teacher.subjects.join(', ')}`
    : '';
  const schedules = teacher.schedules?.length
    ? teacher.schedules.map((schedule) => `- ${schedule}`).join('\n')
    : '- Por ahora no tengo un horario confirmado.';

  return `${teacher.name}${courses}${subjects}\nHorario de atención a padres:\n${schedules}`;
};

const coordinatorToAnswer = (coordinator) =>
  `${coordinator.name} - ${coordinator.area}:\n${coordinator.schedules
    .map((schedule) => `- ${schedule}`)
    .join('\n')}`;

const psychologistToAnswer = (psychologist) =>
  `${psychologist.name} - Psicología:\n${psychologist.schedules
    .map((schedule) => `- ${schedule}`)
    .join('\n')}\nWhatsApp Psicología: ${psychologist.whatsapp}.`;

const findPersonByName = (question, people) => {
  const cleanQuestion = normalize(question);
  const questionTokens = cleanQuestion.split(' ').filter((token) => token.length > 2);
  const scored = people
    .map((person) => {
      const nameTokens = normalize(person.name)
        .split(' ')
        .filter((token) => token.length > 2);
      const score = nameTokens.filter((token) => questionTokens.includes(token)).length;

      return {
        person,
        score,
        exact: compact(question).includes(compact(person.name)),
      };
    })
    .filter((item) => item.exact || item.score > 0)
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score);

  if (!scored.length) return null;
  if (scored[0].exact) return scored[0].person;

  const best = scored.filter((item) => item.score === scored[0].score);
  return best.length === 1 ? best[0].person : null;
};

const findExactPersonByName = (question, people) =>
  people.find((person) => compact(question).includes(compact(person.name))) || null;

const findTeacherByName = (question) => findPersonByName(question, TEACHERS);

const findCoordinatorByName = (question) =>
  findPersonByName(question, Object.values(COORDINATORS));

const findPsychologistByName = (question) => findPersonByName(question, PSYCHOLOGISTS);

const subjectMatchesQuestion = (subject, question) => {
  const words = normalize(subject)
    .replace(/-/g, ' ')
    .split(' ')
    .filter((word) => word.length > 3);

  return words.length > 0 && words.every((word) => containsPhrase(question, word));
};

const questionHasKnownSubject = (question) =>
  TEACHERS.some((teacher) =>
    teacher.subjects?.some((subject) => subjectMatchesQuestion(subject, question))
  );

const findTeachersByCourseOrSubject = (question) => {
  const hasRequestedCourse = Boolean(extractRequestedCourse(question));
  const hasRequestedSubject = questionHasKnownSubject(question);

  return TEACHERS.filter((teacher) => {
    const courseMatch = teacher.courses?.some((course) => courseMatchesQuestion(course, question));
    const subjectMatch = teacher.subjects?.some((subject) =>
      subjectMatchesQuestion(subject, question)
    );

    if (hasRequestedCourse && hasRequestedSubject) return courseMatch && subjectMatch;
    if (hasRequestedCourse) return courseMatch;
    if (hasRequestedSubject) return subjectMatch;

    return false;
  });
};

const findTeacherAnswer = (question) => {
  const teacherByName = findTeacherByName(question);
  if (teacherByName) return teacherToAnswer(teacherByName);

  const matchedTeachers = findTeachersByCourseOrSubject(question);
  if (matchedTeachers.length === 1) return teacherToAnswer(matchedTeachers[0]);

  if (matchedTeachers.length > 1) {
    return `Encontré varios docentes relacionados. Indica el nombre del docente o si buscas al director de grupo:\n- ${matchedTeachers
      .map((teacher) => teacher.name)
      .join('\n- ')}`;
  }

  return null;
};

const findDirectorAnswer = (question) => {
  const matched = GROUP_DIRECTORS.filter((director) =>
    courseMatchesQuestion(director.course, question)
  );

  if (matched.length > 1) {
    const requested = extractRequestedCourse(question);
    const modalities = new Set(matched.map((item) => parseStoredCourse(item.course).modality));

    if (requested?.section && modalities.has('com') && modalities.has('ind')) {
      return `Encontré el mismo grupo en las modalidades Comercial e Industrial. Indica la modalidad para darte únicamente el docente y horario correctos.`;
    }

    return `Necesito el grupo completo para identificar al docente exacto. Indica grado y número, por ejemplo: Tercero 3.`;
  }

  if (!matched.length) return null;

  const director = matched[0];
  const teacher = TEACHERS.find(
    (item) => normalize(item.name) === normalize(director.teacher)
  );

  if (!teacher) {
    return `El director o directora de grupo de ${director.course} es ${director.teacher}.`;
  }

  return `Director(a) de grupo de ${director.course}:\n${teacherToAnswer(teacher)}`;
};

const findCoordinatorAnswer = (question) => {
  const namedCoordinator = findCoordinatorByName(question);

  if (namedCoordinator) return coordinatorToAnswer(namedCoordinator);

  if (hasAny(question, ['primaria'])) {
    return coordinatorToAnswer(COORDINATORS.primary);
  }

  if (hasAny(question, ['secundaria', 'bachillerato', 'bto'])) {
    return coordinatorToAnswer(COORDINATORS.secondary);
  }

  return `${coordinatorToAnswer(COORDINATORS.primary)}\n\n${coordinatorToAnswer(
    COORDINATORS.secondary
  )}`;
};

const findPsychologistAnswer = (question) => {
  const namedPsychologist = findPsychologistByName(question);

  if (namedPsychologist) return psychologistToAnswer(namedPsychologist);

  return PSYCHOLOGISTS.map(psychologistToAnswer).join('\n\n');
};

const getTuitionGrade = (question) => {
  const spokenGrade = getGradeKeyFromText(question);
  const numericGrade = question.match(/\b(?:grado\s+|(?:de|para)\s+(?:el\s+)?)(1[01]|[1-9])\b/)
    ?? question.match(/\b(1[01]|[1-9])\s*[°º]/);

  return spokenGrade ?? NUMBER_TO_GRADE[numericGrade?.[1]] ?? null;
};

const getRequestedDate = (question = '') => {
  const clean = normalize(question);
  const isoDate = clean.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoDate) {
    const [, year, month, day] = isoDate;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day)) return `${year}-${month}-${day}`;
    return null;
  }
  const match = clean.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(20\d{2})\b/);
  if (!match) return null;

  const months = {
    enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
    julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9,
    noviembre: 10, diciembre: 11,
  };
  const day = Number(match[1]);
  const month = months[match[2]];
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const formatSpanishDate = (isoDate) => {
  const [year, month, day] = isoDate.split('-');
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${Number(day)} de ${months[Number(month) - 1]} de ${year}`;
};

const buildTuitionAnswer = (question, year) => {
  const grade = getTuitionGrade(question);

  if (year === 2027) {
    const groups = grade
      ? [TUITION_GROUPS_2027[(GRADE_TO_NUMBER[grade] ?? 0) >= 7 ? 1 : 0]]
      : TUITION_GROUPS_2027;
    const lines = groups.map(({ label, amounts }) =>
      `- ${label}: ${amounts.map((amount, index) => `${TUITION_PAYMENT_WINDOWS_2027[index]}: ${amount}`).join('; ')}.`
    );
    return `Pensiones 2027 (días calendario):\n${lines.join('\n')}\nFuente: /tesoreria`;
  }

  if (!grade) {
    return `Pensiones 2026:
- Jardín, Transición y 1° a 5°: día 1 al 4 $258.000; día 5 al 8 $260.000; desde el día 9 $265.200.
- 6°: día 1 al 4 $263.000; día 5 al 8 $265.000; desde el día 9 $270.300.
- 7° a 11°: día 1 al 4 $283.000; día 5 al 8 $285.000; desde el día 9 $290.700.`;
  }

  const fee = TUITION_FEES_2026[grade];
  if (!fee) return null;

  return `Pensión 2026 para ${fee.label}:
- Día 1 al 4: ${fee.discount}.
- Día 5 al 8: ${fee.normal}.
- Desde el día 9: ${fee.late}.`;
};

const buildEnrollmentCostAnswer = (year, requestedDate = null, question = '') => {
  if (year === 2027) {
    if (requestedDate) {
      const extraordinary = requestedDate >= ENROLLMENT_2027.extraordinaryFromISO;
      const category = extraordinary ? 'extraordinaria' : 'ordinaria';
      const amount = extraordinary ? ENROLLMENT_2027.extraordinary : ENROLLMENT_2027.ordinary;
      return `Para el ${formatSpanishDate(requestedDate)}, la matrícula 2027 aplicable es ${category}: ${amount}.`;
    }
    if (hasAny(question, ['ordinaria']) && !hasAny(question, ['extraordinaria'])) {
      return `Matrícula ordinaria 2027: ${ENROLLMENT_2027.ordinary}.`;
    }
    if (hasAny(question, ['extraordinaria']) && !hasAny(question, ['ordinaria'])) {
      return `Matrícula extraordinaria 2027: ${ENROLLMENT_2027.extraordinary} desde el ${ENROLLMENT_2027.extraordinaryFrom}.`;
    }
    return `Costos de matrícula 2027:
- Matrícula ordinaria: ${ENROLLMENT_2027.ordinary}.
- Matrícula extraordinaria: ${ENROLLMENT_2027.extraordinary} desde el ${ENROLLMENT_2027.extraordinaryFrom}.
- Incluye el carné estudiantil y la estampilla Procultura.`;
  }

  return `Costos de matrícula 2026:
- Matrícula ordinaria: ${ENROLLMENT_2026.ordinary}.
- Matrícula extraordinaria: ${ENROLLMENT_2026.extraordinary}.
- La matrícula extraordinaria aplica con recargo del 10% a partir del 13 de diciembre de 2025.
- La estampilla Pro-cultura 1,5% y el carné estudiantil están incluidos en el costo de matrícula.`;
};

const findEducationalCostsAnswer = (question) => {
  question = normalize(question)
    .replace(/\bmatrcula\b/g, 'matricula')
    .replace(/\bmatricla\b/g, 'matricula');
  const enrollment = hasAny(question, ['matricula', 'matriculas']);
  const application = hasAny(question, ['inscripcion', 'inscripciones']);
  const tuition = hasAny(question, [
    'pension', 'pensiones', 'mensualidad', 'mensualidades', 'cuota mensual',
  ]);
  const allCosts = hasAny(question, ['costos educativos', 'tarifas educativas']);
  const askingCost = hasAny(question, [
    'cuanto', 'costo', 'costos', 'precio', 'precios', 'valor', 'vale', 'cuesta',
    'tarifa', 'tarifas', 'ordinaria', 'extraordinaria',
  ]);
  const askingIncludedInfo = hasAny(question, ['incluye', 'incluyen', 'incluido', 'incluidos']);
  const otherEnrollmentIntent = hasAny(question, [
    'fecha', 'fechas', 'cuando', 'cronograma', 'calendario',
    'requisito', 'requisitos', 'documento', 'documentos', 'papeles',
  ]);

  if (!allCosts && !tuition && !((enrollment || application) && (askingCost || askingIncludedInfo))) return null;
  // A question about dates or procedure alone should not be treated as a fee quote.
  if (otherEnrollmentIntent && !tuition && !allCosts && !hasAny(question, [
    'cuanto cuesta', 'cuanto vale', 'costo', 'costos', 'precio', 'valor', 'tarifa',
  ])) return null;

  const questionWithoutDates = normalize(question)
    .replace(/\b\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+20\d{2}\b/g, ' ')
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ');
  const years = [...new Set(questionWithoutDates.match(/\b20\d{2}\b/g) ?? [])];
  if (years.length > 1) return '¿Para qué año lectivo quieres consultar los costos? Indícame un solo año.';
  const year = Number(years[0] ?? ADMISSIONS_2027.year);
  if (year !== 2026 && year !== ADMISSIONS_2027.year) {
    return `No tengo costos educativos confirmados para el año lectivo ${year}. Consulta /inscripciones o /tesoreria.`;
  }

  const answers = [];
  if (application || (allCosts && year === ADMISSIONS_2027.year)) {
    answers.push(year === ADMISSIONS_2027.year
      ? `Inscripción 2027: ${ADMISSIONS_2027.enrollmentFee}. Es un trámite distinto de la matrícula. Consulta ${ADMISSIONS_2027.pagePath}.`
      : 'No tengo confirmado el valor de inscripción para 2026.');
  }
  if (enrollment || allCosts) answers.push(buildEnrollmentCostAnswer(year, getRequestedDate(question), question));
  if (tuition || allCosts) answers.push(buildTuitionAnswer(question, year));
  return answers.join('\n\n');
};

const isSynthesisOrRelationshipIntent = (question = '') => {
  const clean = normalize(question);

  // Las consultas directas sobre "qué servicios ofrece" tienen una respuesta local
  // completa y estable; conservarlas localmente evita gastar una llamada al proveedor.
  const directServicesIntent =
    hasAny(clean, ['servicios ofrece', 'servicios del colegio', 'que ofrece el colegio']) &&
    !hasAny(clean, [
      'ventajas',
      'fortalezas',
      'por que',
      'como se relacionan',
      'como se integra',
      'como se integran',
    ]);

  if (directServicesIntent) return false;

  const synthesisIntent =
    hasAny(clean, [
      'resume',
      'resumen',
      'resumir',
      'brevemente',
      'en pocas lineas',
      'principales fortalezas',
      'principales ventajas',
      'ventajas educativas',
      'por que deberia',
      'por que considerar',
      'por que elegir',
    ]);

  const relationshipIntent =
    hasAny(clean, [
      'como se relacionan',
      'como se relaciona',
      'como integra',
      'como integran',
      'como se integra',
      'como se integran',
    ]) &&
    hasAny(clean, [
      'modalidad',
      'modalidades',
      'comercial',
      'industrial',
      'futuro laboral',
      'formacion tecnica',
      'tecnologia',
      'robotica',
    ]);

  return synthesisIntent || relationshipIntent;
};

const findSpecificModalityAnswer = (question = '') => {
  const clean = normalize(question);
  const asksCommercial = hasAny(clean, ['modalidad comercial', 'comercial']);
  const asksIndustrial = hasAny(clean, ['modalidad industrial', 'industrial']);

  // If the user explicitly asks about both modalities, keep the existing
  // combined knowledge entry / synthesis flow.
  if (asksCommercial && asksIndustrial) return null;

  if (asksCommercial) {
    return 'Modalidad Comercial: los estudiantes trabajan contabilidad, técnicas de oficina, legislación laboral, legislación comercial, ciencia y tecnología, y emprendimiento.';
  }

  if (asksIndustrial) {
    return 'Modalidad Industrial: los estudiantes trabajan robótica, electricidad, electrónica, dibujo técnico y emprendimiento.';
  }

  return null;
};

const findKnowledgeAnswer = (question) => {
  const ignoredSingleKeywords = new Set([
    'colegio',
    'nombre',
    'padres',
    'docente',
    'primaria',
    'jardin',
    'transicion',
    'primero',
    'segundo',
    'tercero',
    'cuarto',
    'quinto',
    'sexto',
    'septimo',
    'octavo',
    'noveno',
    'decimo',
    'once',
  ]);

  const questionWithoutDates = normalize(question)
    .replace(/\b\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+20\d{2}\b/g, ' ')
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ');
  const years = [...new Set(questionWithoutDates.match(/\b20\d{2}\b/g) ?? [])];
  const requestedYear = years.length === 1 ? years[0] : null;
  const isCostEntry = (entry) => /costos educativos 2027|matricula 2026|pension .*2026/i.test(entry.title);

  const scored = KNOWLEDGE_ENTRIES
    .filter((entry) => !requestedYear || !isCostEntry(entry) || entry.title.includes(requestedYear))
    .map((entry) => {
      const matches = entry.keywords
        .map(normalize)
        .filter(Boolean)
        .filter((keyword) => {
          const words = keyword.split(' ');
          if (words.length === 1 && ignoredSingleKeywords.has(keyword)) return false;
          return containsPhrase(question, keyword);
        });

      return {
        entry,
        score: matches.reduce((total, keyword) => total + keyword.length, 0),
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) return null;
  if (scored[1] && scored[1].score === scored[0].score) return null;
  return scored[0].entry.answer;
};

const isGreetingOnly = (question) =>
  ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches'].includes(
    normalize(question)
  );

const isReferentialFollowUp = (question) =>
  hasAny(question, [
    'ella',
    'esa persona',
    'ese coordinador',
    'esa coordinadora',
    'con ella',
    'con el',
  ]);

const historyToText = (history = []) =>
  history
    .slice(-6)
    .map((message) => message?.text || '')
    .filter(Boolean)
    .join(' ');

const resolveCostFollowUp = (question, history = []) => {
  const clean = normalize(question);
  const categories = ['matricula', 'matriculas', 'inscripcion', 'inscripciones', 'pension', 'pensiones', 'mensualidad', 'mensualidades'];
  const yearsInQuestion = clean.match(/\b20\d{2}\b/g) ?? [];
  if (yearsInQuestion.length || !hasAny(clean, categories) || clean.split(' ').length > 8) return null;
  if (hasAny(clean, ['requisito', 'requisitos', 'documento', 'documentos', 'fecha', 'fechas', 'procedimiento', 'pagar', 'pagos'])) return null;

  const previousRequests = [...history]
    .reverse()
    .filter((item) => item?.role === 'user' && typeof item.text === 'string')
    .map((item) => item.text.split(/[.!?]/, 1)[0]);
  let previousRequest = null;
  let previous = '';
  for (const request of previousRequests) {
    const cleanRequest = normalize(request)
      .replace(/\b\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+20\d{2}\b/g, ' ');
    const hasPreviousCategory = hasAny(cleanRequest, categories);
    const hasPreviousCostIntent = hasAny(cleanRequest, ['cuanto', 'costo', 'costos', 'precio', 'valor', 'vale', 'cuesta', 'tarifa']);
    if (hasPreviousCategory && hasPreviousCostIntent) {
      previousRequest = request;
      previous = cleanRequest;
      break;
    }
    if (!hasPreviousCategory) break;
  }
  if (!previousRequest) return null;

  const years = [...new Set(previous.match(/\b20\d{2}\b/g) ?? [])];
  const yearContext = years.length ? ` ${years.join(' ')}` : '';
  const gradeMatch = previous.match(/\b(?:grado\s+)?(?:jardin|prejardin|preescolar|transicion|primero|segundo|tercero|cuarto|quinto|sexto|septimo|octavo|noveno|decimo|once|1[01]|[1-9])(?:\s*[°º])?\b/);
  const gradeContext = !getTuitionGrade(question) && gradeMatch ? ` ${gradeMatch[0]}` : '';
  const previousDate = getRequestedDate(previousRequest);
  const dateContext = hasAny(clean, ['matricula', 'matriculas']) && previousDate ? ` ${previousDate}` : '';
  return `${question}${yearContext}${gradeContext}${dateContext}`;
};

const createWhatsAppLink = (number, message) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

const buildAppointmentAnswer = (type, personName = '') => {
  if (type === 'coordination') {
    const message = `Hola, deseo agendar una cita con coordinación${
      personName ? ` (${personName})` : ''
    }.

Nombre completo acudiente:
Nombre del estudiante:
Grado:
Motivo de la cita:
Día y hora, de acuerdo con el horario de atención:
Teléfono de contacto:`;

    return `Puedes solicitar la cita con Coordinación por WhatsApp aquí:\n${createWhatsAppLink(
      '573104280125',
      message
    )}`;
  }

  if (type === 'psychology') {
    const message = `Hola, deseo agendar una cita con Psicología${
      personName ? ` (${personName})` : ''
    }.

Nombre del acudiente:
Nombre del estudiante:
Grado:
Motivo de la consulta:
Día y hora, de acuerdo con el horario de atención:
Teléfono de contacto:`;

    return `Puedes solicitar la cita con Psicología por WhatsApp aquí:\n${createWhatsAppLink(
      '573175016066',
      message
    )}`;
  }

  const message = `Hola, deseo agendar una cita con un profesor o profesora.

Nombre del profesor: ${personName}
Nombre completo acudiente:
Nombre del estudiante:
Grado:
Motivo de la cita:
Día y hora, de acuerdo con el horario de atención:
Teléfono de contacto:`;

  return `Puedes solicitar la cita con el docente por WhatsApp aquí:\n${createWhatsAppLink(
    '573104280125',
    message
  )}`;
};

const findSingleDirectorTeacher = (question) => {
  const matchedDirector = GROUP_DIRECTORS.filter((director) =>
    courseMatchesQuestion(director.course, question)
  );

  if (matchedDirector.length !== 1) return null;

  return TEACHERS.find(
    (teacher) => normalize(teacher.name) === normalize(matchedDirector[0].teacher)
  );
};

export const getLocalAnswer = (question = '', history = []) => {
  if (!normalize(question)) return null;

  if (isGreetingOnly(question)) {
    return 'Hola. Soy Keyla, la asistente virtual del Colegio Ciudad Córdoba. Puedo ayudarte con costos, matrículas, pensiones, horarios, docentes, cronograma, pagos y contacto institucional.';
  }

  const conversationContext = historyToText(history);
  const resolvedQuestion = isReferentialFollowUp(question)
    ? `${question} ${conversationContext}`
    : question;

  const costFollowUp = resolveCostFollowUp(question, history);
  const costsAnswer = findEducationalCostsAnswer(costFollowUp ?? question);
  if (costsAnswer) return costsAnswer;

  const admissions2027Intent =
    containsPhrase(question, '2027') &&
    hasAny(question, [
      'inscripcion',
      'inscripciones',
      'cupo',
      'cupos',
      'ano lectivo',
    ]);

  const enrollmentRequirementsIntent =
    hasAny(question, ['requisito', 'requisitos', 'documento', 'documentos', 'papeles', 'que necesito']) &&
    hasAny(question, ['inscripcion', 'inscripciones']);

  if (enrollmentRequirementsIntent) {
    return buildAdmissionsRequirementsAnswer();
  }

  if (
    hasAny(question, ['matricula', 'matriculas']) &&
    !hasAny(question, ['2026']) &&
    hasAny(question, ['2027', 'cuando', 'fecha', 'fechas', 'requisito', 'requisitos', 'documento', 'documentos', 'papeles', 'que necesito', 'cobertura'])
  ) {
    return 'Para confirmar fechas y documentos de matrícula, consulta el aviso oficial en /tesoreria o comunícate con Secretaría por el WhatsApp institucional 3104280125.';
  }

  if (admissions2027Intent) {
    return buildAdmissionsAvailabilityAnswer();
  }

  const appointmentIntent =
    containsPhrase(question, 'cita') &&
    hasAny(question, [
      'agendar',
      'agendo',
      'sacar',
      'saco',
      'pedir',
      'solicitar',
      'programar',
      'programo',
      'separar',
      'reservar',
      'necesito',
      'quiero',
    ]);

  if (appointmentIntent) {
    const exactCoordinator = findExactPersonByName(
      resolvedQuestion,
      Object.values(COORDINATORS)
    );
    const exactPsychologist = findExactPersonByName(resolvedQuestion, PSYCHOLOGISTS);
    const exactTeacher = findExactPersonByName(resolvedQuestion, TEACHERS);

    if (exactCoordinator) return buildAppointmentAnswer('coordination', exactCoordinator.name);
    if (exactPsychologist) return buildAppointmentAnswer('psychology', exactPsychologist.name);
    if (exactTeacher) return buildAppointmentAnswer('teachers', exactTeacher.name);

    const namedCoordinator = findCoordinatorByName(resolvedQuestion);

    if (hasAny(resolvedQuestion, ['coordinacion', 'coordinador', 'coordinadora'])) {
      return buildAppointmentAnswer('coordination', namedCoordinator?.name);
    }

    const namedPsychologist = findPsychologistByName(resolvedQuestion);

    if (hasAny(resolvedQuestion, ['psicologia', 'psicologa', 'psicologo'])) {
      return buildAppointmentAnswer('psychology', namedPsychologist?.name);
    }

    const namedTeacher = findTeacherByName(resolvedQuestion);
    const directorTeacher = questionHasKnownSubject(resolvedQuestion)
      ? null
      : findSingleDirectorTeacher(resolvedQuestion);
    const matchedTeachers = findTeachersByCourseOrSubject(resolvedQuestion);
    const resolvedTeacher =
      namedTeacher || directorTeacher || (matchedTeachers.length === 1 ? matchedTeachers[0] : null);
    const explicitTeacherType = hasAny(resolvedQuestion, [
      'profesor',
      'profesora',
      'profe',
      'docente',
      'director de grupo',
      'directora de grupo',
    ]);

    if (
      explicitTeacherType ||
      (resolvedTeacher && !namedCoordinator && !namedPsychologist)
    ) {
      return buildAppointmentAnswer('teachers', resolvedTeacher?.name);
    }

    const partialPeople = [namedCoordinator, namedPsychologist, namedTeacher].filter(Boolean);

    if (partialPeople.length === 1 && namedCoordinator) {
      return buildAppointmentAnswer('coordination', namedCoordinator.name);
    }

    if (partialPeople.length === 1 && namedPsychologist) {
      return buildAppointmentAnswer('psychology', namedPsychologist.name);
    }

    if (partialPeople.length > 1) {
      return 'Encontré más de una persona con ese nombre. Indica el nombre completo o si pertenece a Coordinación, Profesores o Psicología.';
    }

    return `Para agendar la cita necesito saber si es con Coordinación, un docente o Psicología.`;
  }

  const schoolTransportIntent =
    hasAny(question, ['ruta escolar', 'transporte escolar', 'bus escolar', 'buseta escolar']) ||
    (containsPhrase(question, 'ruta') &&
      hasAny(question, ['tiene', 'ofrece', 'servicio', 'ninos', 'estudiantes', 'colegio']));

  if (schoolTransportIntent) {
    return 'Por ahora no tengo información confirmada sobre el servicio de ruta o transporte escolar. Para verificar su disponibilidad, comunícate con el colegio al WhatsApp 3104280125.';
  }

  const teacherRoleIntent = hasAny(question, [
    'profesor',
    'profesora',
    'profe',
    'docente',
    'maestro',
    'maestra',
  ]);
  const directorIntent =
    hasAny(question, [
      'director de grupo',
      'directora de grupo',
      'director del grupo',
      'directora del grupo',
      'titular del grupo',
    ]) ||
    (teacherRoleIntent && Boolean(extractRequestedCourse(question)) && !questionHasKnownSubject(question));

  if (directorIntent) {
    const directorAnswer = findDirectorAnswer(question);
    if (directorAnswer) return directorAnswer;
  }

  const coordinatorIntent = hasAny(question, [
    'coordinacion',
    'coordinador',
    'coordinadora',
    'diana diaz',
    'alexander fajardo',
  ]);

  if (coordinatorIntent) return findCoordinatorAnswer(question);

  const psychologyIntent = hasAny(question, [
    'psicologia',
    'psicologa',
    'psicologo',
    'hannyt',
    'kienesberger',
    'angela ceballos',
  ]);

  if (psychologyIntent) return findPsychologistAnswer(question);

  const namedTeacher = findTeacherByName(question);
  if (namedTeacher) return teacherToAnswer(namedTeacher);

  const teacherIntent = teacherRoleIntent || hasAny(question, [
    'quien atiende',
    'cuando atiende',
    'horario del profesor',
    'horario de la profesora',
    'asignatura',
    'materia',
  ]);

  if (teacherIntent) {
    const teacherAnswer = findTeacherAnswer(question);
    if (teacherAnswer) return teacherAnswer;
  }

  const specificModalityAnswer = findSpecificModalityAnswer(question);
  if (specificModalityAnswer) return specificModalityAnswer;

  if (!isSynthesisOrRelationshipIntent(question)) {
    const knowledgeAnswer = findKnowledgeAnswer(question);
    if (knowledgeAnswer) return knowledgeAnswer;
  }

  return null;
};

export { DEFAULT_ANSWER };
