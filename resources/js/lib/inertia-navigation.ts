import { router, usePage } from "@inertiajs/react";
import { useMemo } from "react";

function resolveUrl(url: string): URL {
  const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
  return new URL(url, base);
}

export function useAppPathname(): string {
  const { url } = usePage();
  return resolveUrl(url).pathname;
}

export function useAppSearchParams(): URLSearchParams {
  const { url } = usePage();
  return useMemo(() => new URLSearchParams(resolveUrl(url).search), [url]);
}

export function useAppRouter() {
  return {
    push(href: string) {
      router.visit(href);
    },
    replace(href: string) {
      router.visit(href, { replace: true });
    },
    back() {
      window.history.back();
    },
  };
}