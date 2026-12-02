// A CSV reader for GTFS files (RFC 4180: quoted fields, doubled quotes, CRLF or LF). Rows are handed over one at a
// time, so a timetable of a million rows is never held as objects.

/** Calls `onRow` with each row after the header, as a function that gives a column's value by name. */
export function readCsv(text: string, onRow: (get: (column: string) => string) => void): void {
  let header: Map<string, number> | null = null;
  let row: string[] = [];
  const get = (column: string) => {
    const index = header?.get(column);
    return index === undefined ? '' : (row[index] ?? '');
  };
  const finish = (fields: string[]) => {
    if (fields.length === 1 && fields[0] === '') return;
    if (!header) {
      header = new Map(fields.map((name, index) => [name.trim(), index]));
      return;
    }
    row = fields;
    onRow(get);
  };

  let fields: string[] = [];
  let field = '';
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      fields.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      fields.push(field);
      finish(fields);
      fields = [];
      field = '';
    } else field += char;
  }
  if (field !== '' || fields.length > 0) {
    fields.push(field);
    finish(fields);
  }
}

/** Every row as an object; for the small files only. */
export function csvRows(text: string, columns: readonly string[]): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  readCsv(text, (get) => rows.push(Object.fromEntries(columns.map((column) => [column, get(column)]))));
  return rows;
}
