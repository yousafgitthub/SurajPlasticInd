export type PersonRole = "raw_supplier" | "dana_supplier" | "customer" | "worker";

export type Person = {
  id: string;
  name: string;
  phone: string;
  roles: PersonRole[];
  notes: string;
  createdAt: string;
};

export type MaterialCategory = {
  id: string;
  name: string;
  /** Mixed / unsorted arrivals. Sorting later splits these lots. */
  isUnsortedBucket: boolean;
  active: boolean;
};

export type SortedState = "sorted" | "unsorted";

export type DocStatus = "draft" | "posted" | "cancelled";

export type ReceiptLine = {
  id: string;
  categoryId: string;
  colorId?: string;
  color: string;
  qtyKg: number;
  ratePerKg: number;
  amount: number;
  sortedState: SortedState;
};

export type PlasticReceipt = {
  id: string;
  number: string;
  date: string;
  personId: string;
  vehicleRef: string;
  notes: string;
  lines: ReceiptLine[];
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type SortingOutputLine = {
  id: string;
  categoryId: string;
  colorId?: string;
  color: string;
  qtyKg: number;
};

export type SortingBatch = {
  id: string;
  number: string;
  date: string;
  sourceReceiptId: string;
  sourceLotId: string;
  hall: string;
  operator: string;
  notes: string;
  inputKg: number;
  outputs: SortingOutputLine[];
  unsortedRemainderKg: number;
  status: DocStatus;
  createdAt: string;
  updatedAt: string;
  postedAt?: string;
};

export type StockLot = {
  id: string;
  personId: string;
  sourceReceiptId: string;
  categoryId: string;
  color: string;
  sortedState: SortedState;
  availableKg: number;
  avgRate: number;
  lastMovementAt: string;
};

export type MovementType =
  | "receipt_in"
  | "sorting_out"
  | "sorting_in"
  | "sorting_remainder"
  | "production_out"
  | "adjustment";

export type StockMovement = {
  id: string;
  lotId: string;
  type: MovementType;
  qtyKg: number;
  at: string;
  referenceType: "receipt" | "sorting" | "dana_production";
  referenceId: string;
  note: string;
};

export type KhataEntryType = "payable" | "payment" | "receivable" | "receipt";

export type KhataEntry = {
  id: string;
  personId: string;
  date: string;
  type: KhataEntryType;
  amount: number;
  referenceType:
    | "plastic_receipt"
    | "dana_purchase"
    | "sales_invoice"
    | "payment_doc"
    | "theka"
    | "payroll";
  referenceId: string;
  note: string;
  createdAt: string;
};

export type RawPlasticState = {
  people: Person[];
  categories: MaterialCategory[];
  receipts: PlasticReceipt[];
  sortings: SortingBatch[];
  lots: StockLot[];
  movements: StockMovement[];
  khata: KhataEntry[];
  counters: {
    receipt: number;
    sorting: number;
    danaBatch: number;
    danaPurchase: number;
    bagBatch: number;
    customerOrder: number;
    salesInvoice: number;
    paymentDoc: number;
    theka: number;
    payroll: number;
    expense: number;
  };
};
