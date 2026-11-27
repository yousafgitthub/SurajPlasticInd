/// <reference types="vite/client" />

import type { ReactNode } from "react";

declare module "@inertiajs/core" {
  interface PageProps {
    id?: string;
    person?: string;
    tab?: string;
    order?: string;
    invoice?: string;
    batch?: string;
    dashboard?: string;
    [key: string]: unknown;
  }
}

declare module "react" {
  interface FunctionComponent {
    layout?: (page: ReactNode) => ReactNode;
  }
}