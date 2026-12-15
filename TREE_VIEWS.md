# Tree views

Approved scope: all connected family, own line retaining partner, selected partner line, close family, custom branches, branch checkboxes, show/hide all, collapse ancestors/descendants, context menu, independent depths, sibling and distant filters, current/former partners, each partner's relatives, kinship type filters, automatic layout, named views including focus/zoom/positions, preserve existing controls, test and deploy.

Implementation order: graph traversal and filters; branch controls; card controls; named views; regression tests and deployment. Visibility never modifies family records. Shared ancestors remain visible through any enabled path. No family data in public repository.

Status: planned; browser acceptance pending.

## Implementation status
Branch modes, depth filters, spouse selection, collapse actions, named local views, collateral traversal, adoptive/spiritual/affinity filters and card menu added in commits 67554d8, 6675c25, 703185e. Browser regression and deployment verification pending. Full graph coverage, shared branch behavior and generation placement require acceptance testing.
