# New Suraj Plastic Industry — Cursor Implementation Pack

This folder contains the implementation plan and one detailed Cursor task file per phase for the **Industrial Emerald** factory MIS UI.

## Stack update (2026-11-27)

The application **runtime** is migrating to **Laravel + React + Inertia + Vite** in `D:\laragon\www\SurajPlasticInd`. The original Next.js app remains in `src/` for comparison until QA sign-off. See `docs/MIGRATION-STATUS.md` for commands, routes, and remaining work. Backend business phases (auth, MySQL modules) are **not** started until approved after this foundation.

## Design direction

- **Theme:** Industrial Emerald
- **Sidebar:** Deep Navy `#102A43`
- **Active navigation:** Navy Blue `#1E4668` with Emerald accent
- **Primary:** Emerald `#0D9488`
- **Primary hover:** `#0F766E`
- **Secondary:** Blue `#2563EB`
- **Workspace:** Soft Slate `#F5F7FA`
- **Cards:** White `#FFFFFF`
- **Main text:** `#1E293B`
- **Secondary text:** `#64748B`
- **Borders:** `#E2E8F0`
- **Success:** `#16A34A`
- **Warning:** `#F97316`
- **Danger:** `#DC2626`
- **Font:** Inter
- **Icon library:** Reuse the project's existing icon library; prefer consistent Lucide-style icons.

## How to use

1. Open the existing project in Cursor.
2. Put the generated Industrial Emerald dashboard reference image in:
   `docs/design-reference/industrial-emerald-dashboard.png`
3. Keep this implementation pack in the project, preferably under:
   `docs/cursor-phases/`
4. Open `PHASE-01-DESIGN-SYSTEM-AND-APP-SHELL.md` and ask Cursor to follow it.
5. Complete, run, and visually verify that phase before starting Phase 2.
6. Continue one phase at a time in numerical order.

## Important: project path

The previously discussed project path is `D:\laragon\www\bagFactoryNew`. Verify the actual project folder before making changes. Do not create a new project or overwrite a different project if the path is incorrect.

## Mandatory instructions for every phase

- Inspect the existing project before editing.
- Preserve the current framework, architecture, routes, state management, backend integration, and working features unless a change is necessary and approved.
- Do not rewrite the application or perform broad refactoring.
- Do not replace real business logic with mock implementations.
- Do not introduce dependencies without a clear need. Check whether an equivalent package already exists.
- Do not make destructive database changes. No dropping, truncating, resetting, or recreating databases/tables.
- Do not invent API endpoints, fields, calculations, or business rules. Inspect existing code and document any missing contract.
- Use realistic demo data only where no backend data is available, and visibly identify it as demo data.
- Make every visible button, link, filter, tab, and quick action work. Do not leave dead controls.
- Keep forms clear and fast for factory staff.
- Use reusable components and consistent styles.
- Keep accessibility in mind: labels, keyboard focus, contrast, and semantic controls.
- Test at desktop, tablet, and mobile widths.
- Update the phase status and implementation notes in `IMPLEMENTATION-STATUS.md`.

## Business concepts to preserve

### Raw plastic
People/suppliers bring raw plastic. It may arrive mixed or already separated. Plastic types include Colorful, White, Milky, and configurable additional types. Receiving and sorting are distinct activities. Unsorted stock must remain visible until sorted.

### Dana
The Dana machine consumes raw plastic and can produce Washing Dana (White and Colorful), Self-Waste Dana, and scrap/waste. Actual outputs and waste must be separately recorded. External Dana purchases must remain distinguishable from internally manufactured Dana.

### Bag production
Finished product types include Suraj, Light Start, Abha, and Crystal. A production batch can consume multiple Dana types/colors and records finished KG and waste KG.

### People and Khata
A person may have multiple roles, such as raw plastic supplier, Dana supplier, customer, or worker. Avoid duplicate people records. Material transactions and financial ledger entries are linked but remain distinct concepts.

### People, payroll and expenses
Dana machine labour can be paid per KG (theka) or by other weekly/monthly arrangements. Expenses can be assigned to Hall A, Hall B, Hall C, or General.

### Inventory
KG is the primary quantity unit. Stock must be traceable through movements. Never silently overwrite posted historical transactions. Corrections should be auditable.

## Phase completion rule

A phase is complete only when:
1. Its scope is implemented.
2. Existing functionality still works.
3. Its acceptance criteria pass.
4. No known dead controls or blocking console errors remain.
5. The developer records files changed, tests run, known limitations, and next steps.

Do not start the next phase until the current phase is reviewed and accepted.
