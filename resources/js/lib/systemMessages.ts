import { t, type LabelKey } from "@/lib/labels";
import { readUiLanguage } from "@/lib/uiLanguage";

const TYPE_KEYS: Record<string, LabelKey> = {
  "Dana Purchase": "danaPurchase",
  "Supplier Payment": "supplierPayment",
  "Waste Purchase": "wastePurchase",
  "Dana Sale": "danaSale",
  "Sale (Bags + Dana)": "saleBagsDana",
  "Bag Sale": "bagSale",
  "Customer Payment": "customerPayment",
  Payroll: "payroll",
  "Payroll Payment": "payrollPayment",
  Sale: "sale",
  Purchase: "purchase",
};

const EXACT: Record<string, LabelKey> = {
  "A sale is not cash until the customer pays in cash. Only cash receipts and cash received on the invoice are counted.": "dailyNoteSaleCash",
  "Bank, JazzCash, EasyPaisa and other non-cash payments stay on the Bank Account closing, not Factory Cash.": "dailyNoteBankMethods",
  "A supplier bill is not cash until it is paid. Cash paid on a receipt or purchase is counted as Factory Cash.": "dailyNoteSupplierCash",
  "Payroll cash is the amount paid, not the unpaid wage. Unpaid expenses are not counted.": "dailyNotePayrollCash",
  "This is the bank book, not counted cash in the factory. Do not mix it with Factory Cash.": "dailyNoteBankBook",
  "No previous closing. Enter the opening cash for this account before the first close, or leave zero if the till starts empty.": "openingMissingHelp",
  "No previous closing. Using the configured opening cash of this account.": "openingConfiguredHelp",
  "Sales revenue is posted invoice totals. Customer receipts are not extra revenue.": "profitNoteSales",
  "Raw plastic purchases sitting in stock are inventory, not an expense. Only KG consumed in posted Dana production is costed, using each lot’s avg_rate.": "profitNoteRaw",
  "Manufactured Dana and finished bags do not store a unit cost (avg_rate stays 0). Manufactured Dana consumed in bag making is not costed again, to avoid double-counting raw material.": "profitNoteDana",
  "Dana production cost on this report is purchased Dana consumed in bag making. Machine conversion cost is not stored on Dana batches.": "profitNoteDanaCost",
  "Bag conversion cost is not stored on bag batches, so bag production cost is 0. Labour appears only under payroll.": "profitNoteBag",
  "Gross profit uses material consumed in production this period, not cost of goods sold. Unsold finished bags are not deducted from that material cost because finished-lot cost is not stored.": "profitNoteGross",
  "Closing inventory values below are current stock, not a reconstructed month-end snapshot.": "profitNoteInventory",
  "Supplier payments and customer payments are cash movements. They do not change this profit figure.": "profitNotePayments",
  "Please select a category.": "selectCategoryError",
  "Please select a color for this material.": "selectColorError",
  "Factory name is required.": "factoryNameRequired",
  "Choose English or Urdu for receipts.": "chooseReceiptLanguage",
  "KG per bag must be greater than zero, or leave blank to disable Bags mode.": "kgPerBagRequired",
  "Select an expense category.": "selectExpenseCategory",
  "Enter the expense amount.": "enterExpenseAmount",
  "Amount must be greater than zero.": "amountGreaterThanZero",
  "Paid amount cannot be negative.": "paidCannotBeNegative",
  "Paid amount cannot be more than the expense total.": "paidCannotExceedExpense",
  "Select a valid expense item.": "selectValidExpenseItem",
  "Expense item does not belong to the selected category.": "expenseItemWrongCategory",
  "Select an expense category for this item.": "selectExpenseCategoryForItem",
  "Enter an expense item name.": "enterExpenseItemName",
  "Please enter your name.": "pleaseEnterName",
  "Please enter a contact number.": "pleaseEnterPhone",
  "Please enter a message.": "pleaseEnterMessage",
  "Enter a valid email address, or leave it blank.": "validEmailOrBlank",
  "Select a bag type or describe the requirement.": "selectBagTypeOrDescribe",
  "Please select a worker.": "pleaseSelectWorker",
  "Enter the payroll amount.": "enterPayrollAmount",
  "Select at least one role.": "selectAtLeastOneRole",
  "Please select an unsorted stock lot.": "pleaseSelectUnsortedLot",
  "Please select a supplier.": "pleaseSelectSupplier",
  "Add at least one material line.": "addAtLeastOneMaterialLine",
  "This category is inactive or invalid.": "categoryInactiveOrInvalid",
  "This color is invalid.": "colorInvalid",
  "Enter KG for each line.": "enterKgEachLine",
  "KG must be greater than zero.": "kgGreaterThanZero",
  "Enter rate per KG.": "enterRatePerKg",
  "Please select a color for this output line.": "selectColorForOutput",
  "This account is inactive. Contact an administrator.": "accountInactive",
  "Could not save because of a database error. Please try again.": "databaseSaveFailed",
  "Something went wrong. Please try again or contact an administrator.": "somethingWentWrong",
  "Could not complete this operation. Please check your entries and try again.": "couldNotCompleteCheckEntries",
  "This transaction has already been posted or cannot be edited.": "alreadyPostedOrLocked",
  "This transaction has already been posted.": "alreadyPosted",
  "There is not enough stock to complete this operation.": "notEnoughStock",
  "Select an active expense category.": "selectExpenseCategory",
  "If that email address is in our system, we will send a password reset link shortly.": "passwordResetSent",
  "Your password has been reset. Please sign in.": "passwordResetDone",
  "This reset link is invalid or has expired. Request a new one.": "resetLinkInvalid",
  "Your password has been changed.": "passwordChanged",
  "The password is incorrect.": "currentPasswordWrong",
  "The password field must be at least 8 characters.": "passwordTooShort",
  "The password field confirmation does not match.": "passwordsDoNotMatch",
};

const DESC_PREFIXES: Array<[RegExp, LabelKey]> = [
  [/^Payment on Dana purchase\b/i, "paymentOnDanaPurchase"],
  [/^Payment on waste purchase\b/i, "paymentOnWastePurchase"],
  [/^Dana purchase\b/i, "danaPurchaseDesc"],
  [/^Waste \/ plastic purchase\b/i, "wastePlasticPurchase"],
  [/^Dana sale invoice\b/i, "danaSaleInvoice"],
  [/^Sale invoice \(bags \+ Dana\)/i, "saleInvoiceBagsDana"],
  [/^Bag sale invoice\b/i, "bagSaleInvoice"],
  [/^Receipt on sale\b/i, "receiptOnSale"],
  [/^Receipt on\b/i, "receiptOn"],
  [/^Customer payment\b/i, "customerPayment"],
  [/^Supplier payment\b/i, "supplierPayment"],
  [/^Payroll payment\b/i, "payrollPayment"],
  [/^Payroll\b/i, "payroll"],
  [/^Receivable for\b/i, "receivableFor"],
  [/^Payable for\b/i, "payableFor"],
  [/^Receivable\b/i, "receivable"],
  [/^Payable\b/i, "payable"],
  [/^Payment on\b/i, "paymentOn"],
  [/^Payment\b/i, "paymentWord"],
];

export function khataTypeLabel(label: string): string {
  const key = TYPE_KEYS[label.trim()];
  return key ? t(key) : label;
}

export function khataEntryTypeLabel(type: string): string {
  const key = type.trim().toLowerCase();
  if (key === "payable") return t("payable");
  if (key === "receivable") return t("receivable");
  if (key === "payment") return t("paymentWord");
  if (key === "receipt") return t("receipt");
  return khataTypeLabel(type);
}

export function stockMoveTypeLabel(type: string): string {
  const key = type.trim().toLowerCase();
  if (key === "purchase_in") return t("purchaseIn");
  if (key === "production_in") return t("productionIn");
  if (key === "production_out") return t("productionOut");
  if (key === "sale_out") return t("saleOut");
  if (key === "receipt_in") return t("receiptIn");
  if (key === "bag_out") return t("bagOut");
  if (key === "sorting_out") return t("sortingOut");
  if (key === "sorting_in") return t("sortingIn");
  if (key === "sorting_remainder") return t("sortingRemainder");
  const spaced = key.replace(/[_-]+/g, " ");
  if (spaced === "in" || spaced === "receipt" || spaced === "purchase") return t("stockIn");
  if (spaced === "out" || spaced === "sale" || spaced === "issue") return t("stockOut");
  if (spaced === "consume" || spaced === "consumption") return t("consumed");
  if (spaced === "produce" || spaced === "production") return t("produced");
  return type;
}

export function paymentMethodLabel(method: string): string {
  const key = method.trim().toLowerCase();
  if (key === "cash") return t("cash");
  if (key === "bank") return t("bank");
  if (key === "other") return t("other");
  if (key === "jazzcash") return "JazzCash";
  if (key === "easypaisa") return "Easypaisa";
  return method;
}

export function paymentTargetTypeLabel(type: string): string {
  if (type === "sales_invoice") return t("salesInvoices");
  if (type === "plastic_receipt") return t("wastePurchase");
  if (type === "dana_purchase") return t("danaPurchase");
  return type;
}

export function paymentTargetLabel(label: string): string {
  return label
    .replace(/\s+\(plastic\)$/i, ` (${t("wastePurchase")})`)
    .replace(/\s+\(dana\)$/i, ` (${t("dana")})`);
}

export function salesProductTypeLabel(label?: string | null, lineType?: string | null): string {
  if (lineType === "dana" || label === "Dana") return t("dana");
  if (lineType === "bag" || label === "Finished Bags" || label === "Finished bags") return t("finishedBags");
  return label ?? "";
}

export function translateStockNote(note: string): string {
  const text = note.trim();
  if (!text) return note;
  const purchased = text.match(/^(\S+)\s+purchased @\s+([\d.]+)\/KG$/i);
  if (purchased) return `${purchased[1]} ${t("purchasedAt")} ${purchased[2]}/${t("kg")}`;
  const soldDana = text.match(/^(\S+)\s+sold Dana\s+(.+)$/i);
  if (soldDana) return `${soldDana[1]} ${t("soldDana")} ${soldDana[2]}`;
  const sold = text.match(/^(\S+)\s+sold\s+(.+)$/i);
  if (sold) return `${sold[1]} ${t("soldItem")} ${sold[2]}`;
  const consumed = text.match(/^(\S+)\s+consumed\s+(.+)$/i);
  if (consumed) return `${consumed[1]} ${t("consumedItem")} ${consumed[2]}`;
  const received = text.match(/^(\S+)\s+received$/i);
  if (received) return `${received[1]} ${t("received")}`;
  const sorted = text.match(/^(\S+)\s+sorted from lot$/i);
  if (sorted) return `${sorted[1]} ${t("sortedFromLot")}`;
  const remainder = text.match(/^(\S+)\s+unsorted remainder$/i);
  if (remainder) return `${remainder[1]} ${t("unsortedRemainderNote")}`;
  const payNote = text.match(/^(\S+)\s+(receipt|payment)\s+\(([^)]+)\)$/i);
  if (payNote) {
    const method = payNote[3].toLowerCase();
    const methodLabel = method === "cash" ? t("cash") : method === "bank" ? t("bank") : method === "other" ? t("other") : payNote[3];
    const kind = payNote[2].toLowerCase() === "receipt" ? t("receipt") : t("paymentWord");
    return `${payNote[1]} ${kind} (${methodLabel})`;
  }
  return translateKhataDescription(text);
}

export function translateKhataDescription(description: string): string {
  const text = description.trim();
  if (!text) return description;
  for (const [pattern, key] of DESC_PREFIXES) {
    if (pattern.test(text)) {
      return text.replace(pattern, t(key));
    }
  }
  return description;
}

export function translateSystemMessage(message?: string | null): string | undefined {
  if (!message) return undefined;
  const text = message.trim();
  if (!text) return undefined;
  const key = EXACT[text];
  if (key) return t(key);
  return text;
}

export function uiErrorMessage(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  const translated = translateSystemMessage(message);
  if (translated && translated !== message) return translated;
  if (readUiLanguage() === "ur" && /[A-Za-z]{3,}/.test(message) && !/[\u0600-\u06FF]/.test(message)) {
    return t("couldNotComplete");
  }
  return translated ?? message;
}

export function formatActivityTitle(title: string): string {
  const match = title.match(/^(Waste purchase|Dana production|Dana purchase|Bag production|Sales invoice|Expense|Payment) · (.+)$/);
  if (!match) return title;
  const labels: Record<string, LabelKey> = {
    "Waste purchase": "activityWastePurchase",
    "Dana production": "danaProduction",
    "Dana purchase": "activityDanaPurchase",
    "Bag production": "bagProduction",
    "Sales invoice": "activitySalesInvoice",
    Expense: "expense",
    Payment: "payment",
  };
  return `${t(labels[match[1]])} · ${match[2]}`;
}
