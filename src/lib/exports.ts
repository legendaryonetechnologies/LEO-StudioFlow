import type { StudioStateData } from '@/types/studio';
import { SCHEMA_VERSION } from '@/lib/constants';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csv = [headerLine, ...dataLines].join('\r\n');
  downloadFile('\uFEFF' + csv, filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv;charset=utf-8;');
}

export function exportToExcelXls(
  filename: string,
  sheetTitle: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escapeHtml = (val: unknown) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
          th { background-color: #141413; color: #F8F6F1; font-weight: bold; border: 1px solid #CFC5B2; padding: 6px 10px; }
          td { border: 1px solid #DDD6C8; padding: 5px 10px; }
        </style>
      </head>
      <body>
        <h3>${escapeHtml(sheetTitle)}</h3>
        <table>
          <thead>
            <tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows
              .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
              .join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;
  const finalName = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  downloadFile(html, finalName, 'application/vnd.ms-excel;charset=utf-8;');
}

export function parseCsvText(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return { headers: [], rows: [] };

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map(parseLine);
  return { headers, rows };
}

export function exportJsonBackup(state: StudioStateData): void {
  const payload = {
    app: 'LEO StudioFlow',
    exportedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    data: state,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadFile(
    JSON.stringify(payload, null, 2),
    `LEO-StudioFlow-Backup-${dateStamp}.json`,
    'application/json'
  );
}

export function validateBackupJson(raw: string): { ok: true; data: StudioStateData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as { schemaVersion?: number; data?: StudioStateData } | StudioStateData;
    const candidate = ('data' in parsed && parsed.data ? parsed.data : parsed) as Partial<StudioStateData>;
    if (!candidate || typeof candidate !== 'object') {
      return { ok: false, error: 'Backup file does not contain a valid JSON object.' };
    }
    const requiredArrays: (keyof StudioStateData)[] = [
      'branches',
      'staff',
      'packages',
      'clients',
      'bookings',
      'projects',
      'gallery',
      'albums',
      'deliveries',
    ];
    for (const key of requiredArrays) {
      if (!Array.isArray(candidate[key])) {
        return { ok: false, error: `Missing or invalid collection: "${key}".` };
      }
    }
    if (!candidate.settings || typeof candidate.settings !== 'object') {
      return { ok: false, error: 'Backup is missing studio settings.' };
    }
    return { ok: true, data: candidate as StudioStateData };
  } catch {
    return { ok: false, error: 'Could not parse JSON file. Please check the file format.' };
  }
}

export function printCurrentPage(): void {
  window.print();
}
