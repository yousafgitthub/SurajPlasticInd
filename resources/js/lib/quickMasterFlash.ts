export type QuickMasterFlash = {
  createdCategoryId?: number;
  createdColorId?: number;
  createdDanaCategoryId?: number;
  createdExpenseCategoryId?: number;
  createdExpenseItemId?: number;
  createdHallId?: number;
  createdOperatorId?: number;
  createdProductId?: number;
  createdMachineId?: number;
  createdPersonId?: number;
};

export function readQuickMasterFlash(page: { props?: { flash?: QuickMasterFlash } }): QuickMasterFlash {
  return page.props?.flash ?? {};
}