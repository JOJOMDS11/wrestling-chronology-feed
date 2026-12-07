# JOJO Library — CAGEMATCH Statistics Top 100 PPV ratings

This installer adds a read-only scan of CAGEMATCH's own public Events Database statistics page:

- Source: https://www.cagematch.net/?id=1&view=statistics&page=4
- Data: event title, promotion (when exposed in the row), date, community average rating, vote count and CAGEMATCH event URL.
- Limit: the page is a Top 100 PPV index. An event missing from this index is NOT classified as unrated on CAGEMATCH.
- Matching: exact calendar date, promotion alias and title similarity. Ambiguous candidates are sent to manual review.
- Import: nothing is imported automatically. An administrator must open the CAGEMATCH event, check the rating and votes, tick the confirmation box and submit through the existing JOJO Library action.

## Safe installation on Oracle X3

1. Extract this ZIP on Oracle X3.
2. From the extracted folder, run the install script.
3. The installer first probes the CAGEMATCH page as user ubuntu. If Sucuri/anti-bot blocks the request or the table cannot be parsed, the installer stops before modifying the running Oracle modules.
4. If the probe succeeds, it installs a separate module, adds two read-only community actions, compiles the module, restarts jojo-okru-control-api.service and verifies that it is active.

## Scope and safeguards

- No api.py change.
- No SQLite schema or row changes.
- No changes to existing WON/CAGEMATCH approvals.
- The previous WrestleFile module is left untouched; the admin panel now calls the CAGEMATCH statistics integration instead.
- Audit JSON is stored in /var/lib/jojo-okru-control/cagematch_event_statistics_audit.json, under the ubuntu-owned private folder.
- The scanner reads one public CAGEMATCH statistics page per scan and accepts at most 20 local PPV candidates.
- Each candidate is checked against the Top 100. Non-matches are labeled "outside Top 100", not "no rating".
