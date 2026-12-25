import assert from "node:assert/strict";
import { permits, restrict } from "./access.mjs";
const grants = [
  { cap: "hours", site: 2, person: 5 },
  { cap: "tasks", site: 3, person: null },
];
assert(permits(grants, "hours", "2", "5"));
assert(!permits(grants, "hours", "2", "6"));
assert(!permits(grants, "hours", "3", "5"));
assert(!permits(grants, "site", "2", "5"));
assert(permits(grants, "tasks", "3", "6"));
const rows = [1, 2, 3, 4].map((id) => ({ id, kind: "Projekti", d: {} }));
for (const id of [5, 6, 7])
  rows.push({
    id,
    kind: "Zadaci",
    d: { Radnik: String(id), Projekt: id === 6 ? "3" : "2" },
  });
const blank = structuredClone(rows);
restrict(blank, { grants: [], team: [] });
assert.equal(blank.length, 0);
restrict(rows, {
  grants,
  me: { id: 7, d: { Projekt: "1" } },
  team: [{ id: 6, site: "3" }],
});
assert.deepEqual(
  rows.map((r) => r.id),
  [1, 2, 3, 6, 7],
);
assert.equal(rows.find((r) => r.id === 6).d._manage, "1");
assert(!rows.find((r) => r.id === 7).d._manage);
console.log("Project, person and capability restrictions OK");
