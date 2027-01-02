/**
 * One CSV cell. Spreadsheets run text that starts with = + - or @ as a formula,
 * so such text gets a leading apostrophe and stays text.
 */
export function csvCell(value: string): string {
  const safe = /^[\s\u0000]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
