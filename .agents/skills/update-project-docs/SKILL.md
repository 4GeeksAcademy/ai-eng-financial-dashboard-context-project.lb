---
name: update-project-docs
description: Keep verificar.md, hallazgos.md and the memory-bank in sync after a fix or a new finding. Use after resolving a mismatch (X*), an unverified point (U*) or a finding (A*, N*, E*, T*, D*), or when the project state changes.
---

# Skill: update-project-docs

The repository keeps three context documents that must not drift from the code:

| File | Purpose |
|---|---|
| [verificar.md](../../../verificar.md) | Audit trail: ✅ verified (V*), ❌ corrected (X*), ❓ unverified (U*) |
| [hallazgos.md](../../../hallazgos.md) | Findings with IDs (A*, N*, E*, T*, D*) and the rule derived from each one |
| [memory-bank/](../../../memory-bank) | `productContext`, `techContext`, `systemPatterns`, `progress` |

## Steps
1. **Gather evidence first.** Every statement cites a real path, a symbol or the output of a command run in this session (`pytest`, `curl`, `npm run build`...). If something cannot be checked (e.g. a file excluded by the content policy), say so explicitly and mark it ❓ or blocked; never infer its content.
2. **verificar.md**
   - Do not delete rows: append the outcome to the existing row, following the existing style: `**✅ Resuelto:** <what changed> ([file](./path))`, `**✅ Resuelto parcialmente:** ...` or `**⛔ Bloqueado:** <reason>`.
   - Update counts and facts that changed (number of tests, rules, chunk size...).
3. **memory-bank/progress.md**
   - Move fixed items from "Deuda técnica" to "Qué funciona" / corrected list.
   - Refresh the "Qué funciona (comprobado)" table with the results you just obtained and the date.
   - Re-order "Prioridades inmediatas".
4. **memory-bank/techContext.md / systemPatterns.md** — update only if stack, Docker, env vars, endpoints or data flow changed.
5. **README.md + README.es.md** — update both in the same commit when ports, variables, commands or endpoints change (see [dev-environment.md](../../rules/dev-environment.md) §6).
6. **Commit** following [git-workflow.md](../../rules/git-workflow.md): code and its docs together, e.g. `fix(backend): validate date range (closes E5)`.

## Language
Documents are written in Spanish, keeping code identifiers, commands and UI texts verbatim.
