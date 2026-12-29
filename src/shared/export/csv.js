const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;
const ROW_SEPARATOR = '\r\n';

export function toCsv(columns, rows) {
  const header = columns.map((column) => column.header).join(',');
  const lines = rows.map((row) => columns.map((column) => toCell(column.read(row))).join(','));

  return [header, ...lines].join(ROW_SEPARATOR);
}

function toCell(value) {
  if (value == null) {
    return '';
  }

  if (typeof value === 'number') {
    return String(value);
  }

  const text = FORMULA_TRIGGER.test(value) ? `'${value}` : String(value);

  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
