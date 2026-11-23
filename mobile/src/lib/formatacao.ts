// Mesmas funções do site (frontend/js/app.js)

export function formatarNumero(n: unknown): string {
  const v = Number(n) || 0;
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return String(v);
}

// A IA às vezes responde com emojis. Aqui eles são removidos antes de mostrar e de salvar.
// A regex é montada em tempo de execução: se o motor JS do aparelho não suportar
// "\p{...}", usa faixas Unicode equivalentes em vez de travar o app.
const REGEX_EMOJI: RegExp = (() => {
  try {
    return new RegExp(
      '(?:(?:[\\p{Extended_Pictographic}\\p{Regional_Indicator}]|[0-9#*]\\uFE0F?\\u20E3)[\\uFE0F\\u200D\\u20E3\\u{1F3FB}-\\u{1F3FF}]*[ \\t]*)+',
      'gu'
    );
  } catch {
    return /(?:(?:[☀-➿⬀-⯿⌀-⏿]|[\uD83C-\uD83E][\uDC00-\uDFFF]|[0-9#*]️?⃣)[️‍⃣]*[ \t]*)+/g;
  }
})();

export function removerEmojis(texto: unknown): string {
  return String(texto || '')
    .replace(REGEX_EMOJI, (m) => (/^[©®™]\s*$/.test(m) ? m : ''))
    .trim();
}

// "2026-11-10 22:03:34" (UTC, vindo do SQLite) -> "10/11/2026 19:03"
export function formatarDataHora(valor: string): string {
  if (!valor) return '';
  const iso = /Z$|[+-]\d\d:?\d\d$/.test(valor) ? valor : valor.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return valor;
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

let contador = 0;
export function novoId(): string {
  contador += 1;
  return `${Date.now()}-${contador}`;
}
