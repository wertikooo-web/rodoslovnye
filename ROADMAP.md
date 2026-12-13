# RODOSLOVNYE 1.0

Approved 2026-12-13. No family data or credentials in this public repository.

## Roadmap
- [ ] 1. Foundation: verified independent backup, modular React/TypeScript migration, schema and access audit.
- [ ] 2. Genealogy: family unions separate from parentage, exact kinship, editing, validation and tests.
- [ ] 3. Design: stable branch colors, four card variants, responsive layout, former partners gray.
- [ ] 4. Tree: union junctions, correct child grouping, ancestor/descendant/fan/extended views, zoom and path highlighting.
- [ ] 5. UI: museum and workspace, profile tabs, search, hide unfinished sections.
- [ ] 6. Archive: immutable originals, SHA-256, private media, many-to-many links, transcription.
- [ ] 7. Research: evidence, claims, conflicts, duplicate review, events, places, audit history.
- [ ] 8. Release: GEDCOM, JSON/ZIP, restore drill, role tests, browser tests.

## Audit 2026-12-13
- [x] Read current frontend: monolithic HTML, 25062 characters, unfinished section placeholders.
- [x] Read live database counts and RLS flags: eight public tables, RLS enabled on all, 22 public-schema policies, private originals bucket.
- [ ] Verify policy behavior for anonymous, nonmember, viewer, editor and owner.
- [ ] Create independent private backup including storage objects and verify restore before schema changes.
- [ ] Add automated tests and modularize frontend without breaking deployed version.

## Rules
Never commit family records, original media, credentials or backups to this public repository. Preserve original identifiers and conflicting evidence. No destructive merges without owner approval. Keep parentage independent of marriage. No invented facts. Test changes before production deployment. Record blockers and actual verification results.
