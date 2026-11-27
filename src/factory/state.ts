import type { BagSlice } from "@/bags/types";
import type { DanaSlice } from "@/dana/types";
import type { PayrollSlice } from "@/payroll/types";
import type { RawPlasticState } from "@/rawPlastic/types";
import type { SalesSlice } from "@/sales/types";

export type FactoryState = RawPlasticState & DanaSlice & BagSlice & SalesSlice & PayrollSlice;
