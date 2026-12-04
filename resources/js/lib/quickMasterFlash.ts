export type QuickMasterFlash = {
  createdCategoryId?: number;
  createdColorId?: number;
  createdDanaCategoryId?: number;
};

export function readQuickMasterFlash(page: { props?: { flash?: QuickMasterFlash } }): QuickMasterFlash {
  return page.props?.flash ?? {};
}