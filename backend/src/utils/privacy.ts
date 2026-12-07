export function maskReporterName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '***';

  return parts
    .map((part) =>
      part.length <= 2
        ? `${part[0]}*`
        : `${part[0]}${'*'.repeat(part.length - 2)}${part[part.length - 1]}`
    )
    .join(' ');
}
// Contoh: "Rozin Gunagraha" -> "R***n G*******a"
