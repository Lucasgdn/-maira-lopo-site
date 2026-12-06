/**
 * Conversao entre valor em centavos (inteiro) e texto em reais.
 *
 * Precos de reserva ficam salvos como texto, ex.: "R$ 50,00", "R$ 120,00".
 * Somar dinheiro com ponto flutuante acumula erro; por isso todo calculo
 * de caixa usa centavos inteiros. Nunca espalhe parseFloat pelo codigo.
 */

export function parsePriceToCents(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.round(value * 100) : null;
  }
  if (typeof value !== "string") return null;

  const cleaned = value.replace(/[^\d,.-]/g, "").trim();
  if (!cleaned) return null;

  // Formato brasileiro: "1.234,56" ou "50,00" ou "50"
  let normalized = cleaned;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 100);
}

export function formatCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const reais = Math.floor(abs / 100).toString();
  const centavos = (abs % 100).toString().padStart(2, "0");
  const grouped = reais.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}R$ ${grouped},${centavos}`;
}
