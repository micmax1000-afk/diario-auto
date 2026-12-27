import type { ExpenseCategory } from "../types";
import { italianNumber } from "./voiceFuel";

/**
 * Spese e scadenze dette a voce (in italiano), esempi:
 * "spesa bollo 180 euro", "pagato assicurazione 420 euro",
 * "revisione il 15 marzo", "scadenza bollo 31 gennaio 2027".
 * Riusa il riconoscimento e la conferma del foglio voce esistente:
 * nulla viene salvato senza il tocco su "Controlla e salva".
 */
export type VoiceEntry =
  | { kind: "expense"; category: ExpenseCategory; description: string; amount: number }
  | { kind: "reminder"; label: string; dueDate: string };

const MONTHS: Record<string, number> = {
  gennaio: 0, febbraio: 1, marzo: 2, aprile: 3, maggio: 4, giugno: 5,
  luglio: 6, agosto: 7, settembre: 8, ottobre: 9, novembre: 10, dicembre: 11,
};

const EXPENSE_WORDS: [RegExp, ExpenseCategory, string][] = [
  [/\bbollo\b/, "bollo", "Bollo"],
  [/\bassicurazione\b/, "assicurazione", "Assicurazione"],
  [/\bmulta\b/, "multa", "Multa"],
  [/\bdocumenti?\b|\bpatente\b|\blibretto\b/, "documenti", "Documenti"],
  [/\bpedaggio\b/, "altro", "Pedaggio"],
  [/\bparcheggio\b/, "altro", "Parcheggio"],
];

const REMINDER_WORDS: [RegExp, string][] = [
  [/\brevisione\b/, "Revisione"],
  [/\bbollo\b/, "Bollo"],
  [/\bassicurazione\b/, "Assicurazione"],
  [/\btagliando\b/, "Tagliando"],
  [/\bgomme\b|\bpneumatici\b/, "Cambio gomme"],
  [/\bolio\b/, "Cambio olio"],
];

function normalize(text: string): string {
  const s = ` ${text.toLowerCase().replace(/€/g, " euro ")} `;
  return s
    .split(" ")
    .map((w) => {
      const n = italianNumber(w);
      return n === null ? w : String(n);
    })
    .join(" ")
    .replace(/(\d+) virgola (\d+)/g, "$1,$2")
    .replace(/\s+/g, " ");
}

function parseAmount(s: string): number | undefined {
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*euro\b/) ?? s.match(/\beuro\s*(\d+(?:[.,]\d+)?)\b/);
  if (!m) return undefined;
  const amount = Number(m[1].replace(",", "."));
  return amount > 0 && amount <= 100_000 ? amount : undefined;
}

function parseDate(s: string, today = new Date()): string | undefined {
  const named = s.match(/\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)(?:\s+(\d{4}))?\b/);
  const numeric = s.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/);
  let day: number, month: number, year: number | undefined;
  if (named) {
    day = Number(named[1]);
    month = MONTHS[named[2]];
    year = named[3] ? Number(named[3]) : undefined;
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]) - 1;
    year = numeric[3] ? Number(numeric[3]) : undefined;
  } else {
    return undefined;
  }
  if (day < 1 || day > 31 || month < 0 || month > 11) return undefined;
  const due = new Date(year ?? today.getFullYear(), month, day, 9, 0, 0);
  if (due.getDate() !== day) return undefined; // es. 31 febbraio
  // Senza anno, una data già passata è quella dell'anno prossimo.
  if (!year && due.getTime() < today.getTime() - 24 * 3600_000) due.setFullYear(due.getFullYear() + 1);
  return due.toISOString();
}

/** Interpreta la frase come spesa o scadenza; null se è un rifornimento o non si capisce. */
export function parseVoiceEntry(text: string, today = new Date()): VoiceEntry | null {
  const s = normalize(text);
  // Frasi da rifornimento/ricarica: le gestisce parseVoiceFuel.
  if (/\b(litro|litri|pieno|kwh|colonnina|ricarica)\b/.test(s)) return null;

  const amount = parseAmount(s);
  const dueDate = parseDate(s, today);
  const expenseWord = EXPENSE_WORDS.find(([re]) => re.test(s));
  const reminderWord = REMINDER_WORDS.find(([re]) => re.test(s));
  const saysExpense = /\b(spesa|pagato|pagata|costato|costata)\b/.test(s);
  const saysReminder = /\b(scadenza|scade|ricordami|promemoria)\b/.test(s);

  // Con una data è una scadenza; con un importo è una spesa.
  if (dueDate && (reminderWord || saysReminder) && !amount) {
    return { kind: "reminder", label: reminderWord?.[1] ?? "Scadenza", dueDate };
  }
  if (amount && (expenseWord || saysExpense)) {
    return {
      kind: "expense",
      category: expenseWord?.[1] ?? "altro",
      description: expenseWord?.[2] ?? "",
      amount,
    };
  }
  if (dueDate && reminderWord) {
    return { kind: "reminder", label: reminderWord[1], dueDate };
  }
  return null;
}
