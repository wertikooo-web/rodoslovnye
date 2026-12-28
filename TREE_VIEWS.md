# Tree views

Approved scope: all connected family, own line retaining partner, selected partner line, close family, custom branches, branch checkboxes, show/hide all, collapse ancestors/descendants, context menu, independent depths, sibling and distant filters, current/former partners, each partner's relatives, kinship type filters, automatic layout, named views including focus/zoom/positions, preserve existing controls, test and deploy.

Implementation order: graph traversal and filters; branch controls; card controls; named views; regression tests and deployment. Visibility never modifies family records. Shared ancestors remain visible through any enabled path. No family data in public repository.

Status: planned; browser acceptance pending.

## Implementation status
Branch modes, depth filters, spouse selection, collapse actions, named local views, collateral traversal, adoptive/spiritual/affinity filters and card menu added in commits 67554d8, 6675c25, 703185e. Browser regression and deployment verification pending. Full graph coverage, shared branch behavior and generation placement require acceptance testing.


## Family-first chart (December 28, 2026)
The four graph modes use the same layout and connector engine: contiguous partner blocks, sibling cohorts, generation-specific lanes and one shared rail per set of documented parents. Overlapping rails get separate lanes; unrelated crossings have a small bridge gap rather than a false junction. Compact cards show a small photo or initial when zoom permits. The archive's original green/ivory palette and branch colors are retained. Old named views keep their settings but regenerate old coordinates in layout v10.

Editors and owners can use the plus on a card to create a relative, link an existing record, edit profile fields, manage existing relationships or archive a person. The database function tree_add_relative creates a new person and relation atomically, rejects duplicate relations and cycles, and does not invent a co-parent or marriage. Viewers can inspect the tree without mutation controls.


## Recorded lateral and declared links
When depth or filters hide the common parents, a person can remain visible through a recorded sibling or declared-kin relationship. In the graph modes these links now use separately colored dashed orthogonal routes. Redundant sibling links are omitted by default to keep the chart readable; the "Все дополнительные связи" toggle displays them all. A visible card with no renderable relationship is marked, without inventing intermediate relatives. Filters continue to govern which links are eligible.
