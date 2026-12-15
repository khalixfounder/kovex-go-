export function normalizeNumericInput(value: string) {
  const numeric = value.replace(/[^\d.]/g, '');
  const decimalIndex = numeric.indexOf('.');
  if (decimalIndex === -1) return numeric;
  return `${numeric.slice(0, decimalIndex + 1)}${numeric.slice(decimalIndex + 1).replace(/\./g, '')}`;
}

export function formatNumberWithSpaces(value: string | number) {
  const numeric = String(value).replace(/[^\d.-]/g, '');
  if (!numeric || numeric === '-') return numeric;
  const sign = numeric.startsWith('-') ? '-' : '';
  const unsigned = sign ? numeric.slice(1) : numeric;
  const [integer, ...fractionParts] = unsigned.split('.');
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const fraction = fractionParts.join('');
  return `${sign}${groupedInteger}${fractionParts.length ? `.${fraction}` : ''}`;
}

export function formatPriceText(value: string | number) {
  // A space only belongs to the number when another digit follows it (\"2 100 USD\" keeps its space before USD).
  return String(value).replace(/\d(?:[\d,]|\s(?=\d))*(?:\.\d+)?/g, (match) =>
    formatNumberWithSpaces(match.replace(/[\s,]/g, '')),
  );
}
