import type { IDueItem } from "../types";
import type { IPricingOverride } from "../types";

const FRENCH_MONTH_NAMES: readonly string[] = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre"
];

export function getLastDayOfMonth(year: number, month: number): Date {
  if (month < 1 || month > 12) {
    throw new RangeError("month must be between 1 and 12");
  }
  return new Date(year, month, 0, 23, 59, 59, 999);
}

export function getFrenchMonthName(month: number): string {
  if (month < 1 || month > 12) {
    throw new RangeError("month must be between 1 and 12");
  }
  return FRENCH_MONTH_NAMES[month - 1];
}

/**
 * Annual balance is due on the last day of the month that closes the fiscal year.
 * January-start → December 31; July-start → June 30 of the same calendar year label.
 */
export function getBalanceDueDate(fiscalYearStart: number, year: number): Date {
  if (fiscalYearStart < 1 || fiscalYearStart > 12) {
    throw new RangeError("fiscalYearStart must be between 1 and 12");
  }
  const endMonth = fiscalYearStart === 1 ? 12 : fiscalYearStart - 1;
  return getLastDayOfMonth(year, endMonth);
}

export function resolveDeclarationAmount(
  month: number,
  override: IPricingOverride,
  defaultAmount: number
): number {
  if (override.mode === "default") {
    return defaultAmount;
  }
  if (override.mode === "fixed") {
    if (override.fixedMonthlyAmount === undefined) {
      throw new Error("fixedMonthlyAmount is required for fixed pricing mode");
    }
    return override.fixedMonthlyAmount;
  }
  const entry = override.customMonthlyAmounts?.find((m) => m.month === month);
  if (entry === undefined) {
    throw new Error(`Missing custom amount for month ${month}`);
  }
  return entry.amount;
}

export function resolveBalanceAmount(override: IPricingOverride, defaultAmount: number): number {
  if (override.mode === "default") {
    return defaultAmount;
  }
  if (override.fixedAnnualAmount === undefined) {
    throw new Error("fixedAnnualAmount is required for fixed or custom pricing mode");
  }
  return override.fixedAnnualAmount;
}

const roundMoney = (n: number): number => Math.round(n * 100) / 100;

export function buildDueItemsForYear(params: {
  companyId: string;
  clientId: string;
  year: number;
  fiscalYearStart: number;
  pricingOverride: IPricingOverride;
  defaultDeclarationAmount: number;
  defaultBalanceAmount: number;
}): Array<Partial<IDueItem>> {
  const now = new Date();
  const items: Array<Partial<IDueItem>> = [];

  for (let month = 1; month <= 12; month += 1) {
    const amount = roundMoney(
      resolveDeclarationAmount(month, params.pricingOverride, params.defaultDeclarationAmount)
    );
    const dueDate = getLastDayOfMonth(params.year, month);
    const status: IDueItem["status"] = dueDate.getTime() < now.getTime() ? "overdue" : "pending";

    items.push({
      companyId: params.companyId,
      clientId: params.clientId,
      type: "declaration",
      label: `Déclaration ${getFrenchMonthName(month)} ${params.year}`,
      dueDate,
      amount,
      status,
      year: params.year,
      month
    });
  }

  const balanceAmount = roundMoney(
    resolveBalanceAmount(params.pricingOverride, params.defaultBalanceAmount)
  );
  const balanceDueDate = getBalanceDueDate(params.fiscalYearStart, params.year);
  const balanceStatus: IDueItem["status"] =
    balanceDueDate.getTime() < now.getTime() ? "overdue" : "pending";

  items.push({
    companyId: params.companyId,
    clientId: params.clientId,
    type: "balance",
    label: `Bilan Annuel ${params.year}`,
    dueDate: balanceDueDate,
    amount: balanceAmount,
    status: balanceStatus,
    year: params.year,
    month: null
  });

  return items;
}
