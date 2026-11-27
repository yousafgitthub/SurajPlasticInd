# New Suraj Plastic Industry MIS — Full-Stack Cursor Implementation Prompts

This file stores the full-stack phase prompts supplied for implementation.
Execute **one phase at a time**. Stop after each phase and wait for approval.

Project path: `D:\laragon\www\SurajPlasticInd`

See also: `README.md`, `IMPLEMENTATION-STATUS.md`, and `PHASE-01` … `PHASE-10` documents.

## Global rules (summary)

- Full-stack: frontend + backend + database for each feature unless a phase is UI-only.
- Audit existing structure before coding; reuse conventions.
- No `migrate:fresh` / refresh / DROP / TRUNCATE / destructive resets.
- No invented business rules, rates, or accounting policies.
- Prevent duplicate stock, ledger, payroll, and payment postings.
- Stop after the requested phase.

## Current architecture note (Phase 01 audit)

As of 2026-11-27 the repository is a **Next.js 14 App Router** application with React 18, TypeScript, Tailwind, and a **browser `localStorage` FactoryStore**. There is **no** PHP/Laravel app, **no** Prisma/SQL schema, **no** `.env` database config, and **no** authentication middleware in this project.

Backend stack selection (Next.js Route Handlers + MySQL vs separate Laravel API, auth approach, etc.) is a pending decision before Phases 02–10 can be implemented as true full-stack features.
