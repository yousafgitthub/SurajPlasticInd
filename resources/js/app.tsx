import "../css/app.css";
import "./lib/preventDuplicateSubmissions";
import { createInertiaApp } from "@inertiajs/react";
import { createRoot } from "react-dom/client";
import { resolvePageComponent } from "laravel-vite-plugin/inertia-helpers";
import type { ComponentType, ReactNode } from "react";
import AppLayout from "./Layouts/AppLayout";
import GuestLayout from "./Layouts/GuestLayout";

const appName = import.meta.env.VITE_APP_NAME ?? "New Suraj Plastic Industry";

createInertiaApp({
  title: (title) => (title ? `${title} · ${appName}` : appName),
  resolve: async (name) => {
    const page = (await resolvePageComponent(
      `./Pages/${name}.tsx`,
      import.meta.glob("./Pages/**/*.tsx"),
    )) as { default: ComponentType & { layout?: (page: ReactNode) => ReactNode } };
    const component = page.default;
    const guestPages = new Set(["Auth/Login", "Auth/Setup", "Auth/ForgotPassword", "Auth/ResetPassword"]);
    if (guestPages.has(name)) {
      component.layout = (pageNode: ReactNode) => <GuestLayout>{pageNode}</GuestLayout>;
    } else {
      component.layout = component.layout ?? ((pageNode: ReactNode) => <AppLayout>{pageNode}</AppLayout>);
    }
    return page;
  },
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
  progress: {
    color: "#0D9488",
  },
});