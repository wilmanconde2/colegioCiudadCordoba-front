import {
  ACADEMIC_CALENDAR_2026,
  ADMISSIONS_2027,
} from '../../../../src/shared/institutional-data.js';
import { COORDINATORS, PSYCHOLOGISTS } from './people.js';

const formatList = (items) => items.map((item) => `- ${item}`).join('\n');

export const buildAdmissionsKnowledge = () => `Inscripciones 2027:
- La información ya está disponible en la sección Inscripciones de la página web (${ADMISSIONS_2027.pagePath}).
- Valor de la inscripción: ${ADMISSIONS_2027.enrollmentFee}.
- Documentos publicados:\n${formatList(ADMISSIONS_2027.requirements)}
- Valoración:\n${formatList(ADMISSIONS_2027.assessment)}
- Resultados: ${ADMISSIONS_2027.resultInstructions[0]}`;

export const buildCalendarKnowledge = () => `${ACADEMIC_CALENDAR_2026.title}:
${formatList(ACADEMIC_CALENDAR_2026.entries)}`;

export const buildCoordinationKnowledge = () => `Coordinación 2026:
${Object.values(COORDINATORS)
    .map(({ area, name, schedules }) => `${name} - ${area}:\n${formatList(schedules)}`)
    .join('\n\n')}`;

export const buildPsychologyKnowledge = () => `Psicología 2026:
${PSYCHOLOGISTS.map(({ name, schedules }) => `${name}:\n${formatList(schedules)}`).join('\n\n')}
WhatsApp psicología: ${PSYCHOLOGISTS[0].whatsapp}.`;
