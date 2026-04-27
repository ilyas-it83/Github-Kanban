/** Returns readable text color (dark/light) for a 6-digit GitHub label hex color. */
export function getReadableLabelTextColor(hex: string): string {
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return 'var(--label-text-light)';
  }

  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return luminance > 0.5 ? 'var(--label-text-dark)' : 'var(--label-text-light)';
}
