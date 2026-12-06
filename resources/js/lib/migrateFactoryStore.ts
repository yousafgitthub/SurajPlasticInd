import { router } from "@inertiajs/react";

export const FACTORY_STORE_KEY = "suraj-plastic.factory.v6";
const MIGRATION_FLAG = "suraj-plastic.factory.migrated";

type LooseRecord = Record<string, unknown>;

function asArray(value: unknown): LooseRecord[] {
  return Array.isArray(value) ? value.filter((row): row is LooseRecord => !!row && typeof row === "object") : [];
}

function personName(people: LooseRecord[], id: unknown): string {
  const match = people.find((person) => person.id === id);
  return typeof match?.name === "string" ? match.name : "";
}

function categoryName(categories: LooseRecord[], id: unknown): string {
  const match = categories.find((category) => category.id === id);
  return typeof match?.name === "string" ? match.name : "";
}

export function clearFactoryStore() {
  window.localStorage.removeItem(FACTORY_STORE_KEY);
  window.localStorage.setItem(MIGRATION_FLAG, "1");
}

export function migrateFactoryStoreIfNeeded() {
  if (typeof window === "undefined") return;
  if (window.localStorage.getItem(MIGRATION_FLAG) === "1") {
    window.localStorage.removeItem(FACTORY_STORE_KEY);
    return;
  }

  const raw = window.localStorage.getItem(FACTORY_STORE_KEY);
  if (!raw) {
    window.localStorage.setItem(MIGRATION_FLAG, "1");
    return;
  }

  let state: LooseRecord;
  try {
    state = JSON.parse(raw) as LooseRecord;
  } catch {
    clearFactoryStore();
    return;
  }

  const people = asArray(state.people);
  const categories = asArray(state.expenseCategories);
  const expenses = asArray(state.expenses).map((row) => ({
    id: row.id,
    number: row.number,
    date: row.date,
    categoryId: row.categoryId,
    categoryName: categoryName(categories, row.categoryId),
    hallId: row.hallId,
    amount: row.amount,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    description: row.description,
    attachmentName: row.attachmentName,
    status: row.status,
  }));
  const payrolls = asArray(state.payrollDocuments).map((row) => ({
    id: row.id,
    number: row.number,
    date: row.periodEnd ?? row.periodStart ?? row.date,
    personName: personName(people, row.personId),
    amount: row.netPayable ?? row.grossEarning ?? row.amount,
    paidAmount: row.paidAmount,
    paymentMethod: row.paymentMethod,
    status: row.status,
  }));

  if (expenses.length === 0 && payrolls.length === 0) {
    clearFactoryStore();
    return;
  }

  router.post(
    "/mis/factory-store/import",
    { expenses, payrolls },
    {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => clearFactoryStore(),
    },
  );
}
