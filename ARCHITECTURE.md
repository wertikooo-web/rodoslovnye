# Shared genealogy architecture

Status: incremental migration, existing production UI remains operational.

## Boundaries
- core: pure graph, ancestry, kinship, union and timeline logic; no DOM, storage or network.
- adapters: normalize database records, preserve source IDs and uncertainty.
- layout: classic graph and artistic tree use separate layouts over the same graph.
- presentation: existing UI first, React/TypeScript migration after parity tests; no big-bang rewrite.
- archive/security: private originals, hashes, evidence, role checks and verified backups.

## Acceptance gates
1. Document baseline and secure backup (database plus objects; restore into isolated environment).
2. Pure core with synthetic fixtures, cycle detection, shared ancestors, unrelated co-parents, former unions, unknown dates.
3. CI runs tests before deployment; retain current UI until parity established.
4. Replace duplicated algorithms incrementally; verify browser/mobile and role matrix.
5. Timeline and artistic layout: explicit unions, two parents, stable positions, non-kin crossings, 150–500 person stress tests.
6. Merge filters, statistics and saved scenarios; connect real data only after validation.
7. Artistic assets, export and museum features after functional acceptance.

No personal records or backups in public GitHub. Unknown dates remain unknown. Partnership is not parentage; declared and adoptive links must retain their semantics. Never infer genetic percentages from incomplete pedigree. Preserve original source claims. No production schema changes before backup verification.
