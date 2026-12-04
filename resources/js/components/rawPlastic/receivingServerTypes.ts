export type ServerCategory = { id: number; name: string; isUnsortedBucket: boolean; isActive?: boolean };
export type ServerColor = { id: number; name: string; colorCode?: string | null; isActive?: boolean };
export type ServerPerson = { id: number; name: string; phone: string };

export type ServerReceiptRow = {
  id: number;
  number: string;
  receipt_date: string;
  person_id: number;
  total_kg: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
  person?: { id: number; name: string };
  lines?: { category_id: number }[];
};

export type ServerReceiptDetail = {
  id: number;
  number: string;
  date: string;
  personId: number;
  personName?: string;
  vehicleRef: string;
  notes: string;
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  lines: {
    id: number;
    categoryId: number;
    categoryName?: string;
    colorId?: number | null;
    color: string;
    qtyKg: number;
    ratePerKg: number;
    amount: number;
    sortedState: string;
  }[];
};

export type LaravelPaginator<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
};