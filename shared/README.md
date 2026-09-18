# /shared

Plain TypeScript with no framework imports. Holds the pieces the frontend and the
JavaScript backend must agree on:

| File | Contents |
| --- | --- |
| `types.ts` | Domain types + the REST request/response contract |
| `note-formats.ts` | The five note formats and the exact AI instruction text |
| `study-calc.ts` | Study-plan maths (totals, speed, days needed, finish date) |

`/backend/js` imports these directly. `/backend/java` mirrors them by hand
(`dto/` records and `StudyCalcService`) — keep the two in sync when the contract changes.

The frontend keeps its own copies under `src/lib/` because Lovable's hosted build only
bundles files inside `src/`. Those copies are byte-identical in behaviour; change both.
