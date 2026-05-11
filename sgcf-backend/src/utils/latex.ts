import os from "node:os";
import path from "node:path";

import { v4 as uuidv4 } from "uuid";

import { AppError, ValidationError } from "./errors";

const FRENCH_MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre"
];

function formatFrenchDate(d: Date): string {
  const day = d.getUTCDate();
  const month = FRENCH_MONTHS[d.getUTCMonth()] ?? "";
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function extractLatex(raw: string): string {
  let s = raw.trim();

  if (s.toLowerCase().startsWith("```latex")) {
    s = s.slice("```latex".length).trimStart();
  } else if (s.startsWith("```")) {
    s = s.slice(3).trimStart();
  }

  if (s.endsWith("```")) {
    s = s.slice(0, -3).trimEnd();
  }

  s = s.trim();

  const docClassIdx = s.indexOf("\\documentclass");
  if (docClassIdx >= 0) {
    s = s.slice(docClassIdx);
  }

  if (!s.includes("\\documentclass")) {
    throw new AppError(
      "LLM did not return valid LaTeX. The response did not contain \\documentclass.",
      422
    );
  }

  return s.trim();
}

export function validateLatexBasic(latex: string): void {
  if (!latex.includes("\\documentclass")) {
    throw new ValidationError("LaTeX must contain \\documentclass");
  }
  const beginDoc = latex.indexOf("\\begin{document}");
  const endDoc = latex.indexOf("\\end{document}");
  const docClass = latex.indexOf("\\documentclass");

  if (beginDoc < 0) {
    throw new ValidationError("LaTeX must contain \\begin{document}");
  }
  if (endDoc < 0) {
    throw new ValidationError("LaTeX must contain \\end{document}");
  }
  if (beginDoc <= docClass) {
    throw new ValidationError("\\begin{document} must appear after \\documentclass");
  }
  if (endDoc <= beginDoc) {
    throw new ValidationError("\\end{document} must appear after \\begin{document}");
  }
}

export function buildInvoiceLatexPrompt(invoice: {
  invoiceNumber: string;
  issuedAt: Date;
  dueAt: Date;
  client: { firstName: string; lastName: string; email: string };
  company: { name: string };
  items: Array<{ label: string; amount: number }>;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  notes?: string;
}): string {
  const fmt = (n: number): string => n.toFixed(2);
  const lines: string[] = [
    "Create an invoice document with the following details:",
    "",
    `Invoice Number: ${invoice.invoiceNumber}`,
    `Issue Date: ${formatFrenchDate(invoice.issuedAt)}`,
    `Due Date: ${formatFrenchDate(invoice.dueAt)}`,
    "",
    "Bill To:",
    `${invoice.client.firstName} ${invoice.client.lastName}`,
    invoice.client.email,
    "",
    `Company: ${invoice.company.name}`,
    "",
    "Items:"
  ];

  invoice.items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.label} - ${fmt(it.amount)} DT`);
  });

  lines.push(
    "",
    `Subtotal: ${fmt(invoice.subtotal)} DT`,
    `TVA (${invoice.taxRate}%): ${fmt(invoice.taxAmount)} DT`,
    `TOTAL: ${fmt(invoice.total)} DT`,
    ""
  );

  if (invoice.notes !== undefined && invoice.notes.trim().length > 0) {
    lines.push(`Notes: ${invoice.notes.trim()}`, "");
  }

  lines.push("Accounting Firm: Cabinet Comptable SGCF");

  return lines.join("\n");
}

export function getTempDir(prefix: string): string {
  return path.join(os.tmpdir(), `${prefix}-${uuidv4()}`);
}
