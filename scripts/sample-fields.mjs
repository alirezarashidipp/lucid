const money = new Intl.NumberFormat('en-US', {
  style: 'decimal',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const day = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatValue(raw, dataType = 'text') {
  if (raw === null || raw === undefined || raw === '') return 'Not available';
  if (dataType === 'money' && Number.isFinite(Number(raw))) return 'USD ' + money.format(Number(raw));
  if (dataType === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(raw)))
    return day.format(new Date(raw));
  if (dataType === 'percentage') return raw + '%';
  return String(raw);
}
