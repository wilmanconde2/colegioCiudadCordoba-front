const MONTH_NAMES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre';

const normalize = (value = '') =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const makeISODate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
};

export const getAcademicYears = (value = '') => {
  const naturalDatePattern = new RegExp('\\b\\d{1,2}\\s+de\\s+(?:' + MONTH_NAMES + ')\\s+de\\s+20\\d{2}\\b', 'gi');
  const withoutCalendarDates = String(value)
    .replace(naturalDatePattern, ' ')
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/g, ' ');

  return [...new Set(withoutCalendarDates.match(/\b20\d{2}\b/g) ?? [])];
};

export const getRequestedCalendarDate = (value = '') => {
  const raw = String(value);
  const isoDate = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoDate) {
    const [, year, month, day] = isoDate;
    return makeISODate(Number(year), Number(month), Number(day));
  }

  const numericDate = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (numericDate) {
    const [, day, month, year] = numericDate;
    return makeISODate(Number(year), Number(month), Number(day));
  }

  const match = normalize(raw).match(new RegExp('\\b(\\d{1,2})\\s+de\\s+(' + MONTH_NAMES + ')\\s+de\\s+(20\\d{2})\\b'));
  if (!match) return null;

  const months = {
    enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
    julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10,
    noviembre: 11, diciembre: 12,
  };
  return makeISODate(Number(match[3]), months[match[2]], Number(match[1]));
};

export const formatSpanishDate = (isoDate) => {
  const [year, month, day] = isoDate.split('-');
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return String(Number(day)) + ' de ' + months[Number(month) - 1] + ' de ' + year;
};
