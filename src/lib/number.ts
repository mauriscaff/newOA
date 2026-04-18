const INT_FORMATTER = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

interface ExactFormatOptions {
  maxFractionDigits?: number;
  trimTrailingZeros?: boolean;
}

export function formatDecimalExact(value: number, options: ExactFormatOptions = {}) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return "0";
  }

  const { maxFractionDigits = 2, trimTrailingZeros = false } = options;

  const sign = numeric < 0 ? "-" : "";
  const absValue = Math.abs(numeric);
  const [intPartRaw, fractionRaw = ""] = absValue.toString().split(".");

  const intPart = INT_FORMATTER.format(Number(intPartRaw));

  if (!fractionRaw) {
    if (!trimTrailingZeros && maxFractionDigits > 0) {
      return `${sign}${intPart},${"0".repeat(maxFractionDigits)}`;
    }

    return `${sign}${intPart}`;
  }

  let fraction = fractionRaw;

  if (maxFractionDigits >= 0 && fraction.length > maxFractionDigits) {
    // Truncate instead of rounding to preserve raw order of magnitude without forced rounding.
    fraction = fraction.slice(0, maxFractionDigits);
  }

  if (trimTrailingZeros) {
    fraction = fraction.replace(/0+$/, "");
  } else if (maxFractionDigits > 0 && fraction.length < maxFractionDigits) {
    fraction = fraction.padEnd(maxFractionDigits, "0");
  }

  if (!fraction) {
    return `${sign}${intPart}`;
  }

  return `${sign}${intPart},${fraction}`;
}
