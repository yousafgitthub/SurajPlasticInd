# Step 1 — Audit & migration checklist

## Reuse directly (copied to `resources/js/`)

- Domain logic: `factory/`, `rawPlastic/`, `dana/`, `bags/`, `sales/`, `payroll/`, `reports/`
- `store/FactoryStore.tsx`
- `components/**` (UI kit, shell, module screens)
- `lib/navigation.ts`, `lib/format.ts`, `lib/cx.ts`, `data/demoDashboard.ts`
- Industrial Emerald CSS (`resources/css/app.css` from `src/app/globals.css`)

## Converted for Inertia

- All `next/link` → `@inertiajs/react` `Link`
- `useRouter` / `usePathname` / `useSearchParams` → `lib/inertia-navigation.ts`
- App Router `page.tsx` → thin `resources/js/Pages/**/*.tsx` wrappers
- Root layout → `resources/views/app.blade.php` + `resources/js/app.tsx` + `Layouts/AppLayout.tsx`

## Next.js-only (kept in `src/` until verification)

- `src/app/**`, `layout.tsx`, `generateStaticParams`, `metadata` exports
- `next/font`, server components (none used for data; pages were thin wrappers)

## localStorage

- Key: `suraj-plastic.factory.v6`
- Provider: `FactoryStoreProvider` in `AppShell` (unchanged semantics)

## Navigation / routes

- Source of truth: `src/lib/navigation.ts` (mirrored in `resources/js/lib/navigation.ts`)
- Laravel: `routes/web.php` + `PageController`

## Incompatible / not carried to Laravel runtime

- Next.js build (`next build`) as primary deploy path
- App Router file-based routing
- `next dev` HMR (replaced by Vite HMR)

## Implementation checklist

- [x] Audit package.json, app routes, components, store, modules, docs
- [x] Scaffold Laravel 13 into project root (temp scaffold + merge)
- [x] Inertia + React + Vite + TypeScript + Tailwind + Lucide
- [x] Application shell and theme
- [x] Route parity (`web.php`)
- [x] FactoryStore preserved
- [x] `.env.example` MySQL placeholders
- [x] `npm run typecheck` + `npm run build`
- [x] Smoke HTTP 200 + Inertia payload
- [ ] Full manual QA (desktop / tablet / mobile) vs design reference
- [ ] Git checkpoint / backup before removing Next.js
- [ ] Business DB modules (separate approved phases)