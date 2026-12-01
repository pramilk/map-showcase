// Splits delimited text into rows, with quoted fields as in RFC 4180.
import { err, ok, type ToolResult } from './toolResult';

export function parseCsv(text: string, delimiter = ','): ToolResult<string[][]> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const char = text[i]!;

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }

    if (char === '"') {
      if (field !== '') {
        return err(
          `A " appears in the middle of an unquoted field near position ${i} — quotes are only valid at the start of a field.`,
        );
      }
      inQuotes = true;
      i += 1;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (char === '\r') {
      i += 1;
      continue;
    }
    if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += char;
    i += 1;
  }

  if (inQuotes) return err('Unterminated quoted field — a closing " is missing.');

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return ok(rows);
}
