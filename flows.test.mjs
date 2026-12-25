import assert from "node:assert/strict";
import { invoice, invoiceNotices } from "./invoices.mjs";
import { notices } from "./notices.mjs";
import { balances } from "./pay.mjs";
const base = "2026-01-01",
  date = (n) =>
    new Date(Date.parse(base) + n * 86400000).toISOString().slice(0, 10);
const bill = { Datum: base, "Iznos EUR": "123.45", "Plaćeno EUR": "23.45" };
assert.equal(invoice(bill, date(30)).late, false);
assert.equal(invoice(bill, date(31)).late, true);
assert.equal(invoice(bill, date(31)).rest, 10000);
assert.equal(
  invoice({ ...bill, "Plaćeno EUR": "123.45" }, date(31)).late,
  false,
);
const rows = [
  { kind: "Projekti", id: 1, d: { Odgovorni: "2", Naziv: "DEMO" } },
  {
    kind: "Finansije",
    id: 2,
    d: { ...bill, Datum: "2020-01-01", Projekt: "1", Faktura: "DEMO" },
  },
];
const notice = () => invoiceNotices(rows, "Standard", 2, ["2"]);
assert.equal(notice().length, 1);
const key = notice()[0].key;
rows[1].revision = 4;
assert.equal(key, notice()[0].key);
assert.equal(invoiceNotices(rows, "Standard", 3, ["2"]).length, 0);
const docs = (n, role = "Admin", revision = 1) =>
  notices(
    [
      {
        id: 1,
        kind: "Dokumenti",
        revision,
        d: { Ističe: n === null ? "" : date(n) },
      },
    ],
    role,
    null,
    base,
  );
for (const n of [null, 61, 60, 0, -1])
  assert.equal(docs(n).length, Number(n !== null && n <= 60));
assert.equal(docs(60)[0].key, docs(60, "Admin", 2)[0].key);
assert.notEqual(docs(60)[0].key, docs(59)[0].key);
assert.equal(docs(60, "Standard").length, 0);
const pay = [
  { kind: "Plate", d: { "Dogovoreno EUR": "2000", "Isplaćeno EUR": "1000" } },
  { kind: "Refundacije", d: { "Iznos EUR": "23.12", Status: "Odobreno" } },
];
balances(pay);
balances(pay);
assert.equal(pay[0].d["Ostatak EUR"], "1023.12");
console.log("OK: 30/31, 61/60/0/expired, keys, ACL, balances");
