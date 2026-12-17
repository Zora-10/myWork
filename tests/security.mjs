import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { canonical, empty, merge, publicData } from "../src/sync.ts";
const task = { id: "1", title: "original", private: false };
const s = (...tasks) => ({ ...empty(), tasks });
const base = {
  ...task,
  checklist: [{ text: "review", done: false }],
  followHistory: [{ note: "call", at: "2026-01-01" }],
};
const reordered = {
  ...task,
  checklist: [{ done: false, text: "review" }],
  followHistory: [{ at: "2026-01-01", note: "call" }],
};
assert.equal(canonical(s(base)), canonical(s(reordered)));
assert.notEqual(canonical([1, 2]), canonical([2, 1]));
const edited = { ...base, title: "offline edit" };
assert.deepEqual(merge(s(base), s(edited), s(reordered)).result, s(edited));
assert.equal(
  merge(s(base), s(edited), s({ ...reordered, title: "online edit" })).conflicts
    .length,
  1,
);
console.log("PASS nested JSON key order and genuine conflicts");
const secret = { ...task, private: true, title: "private" };
assert.deepEqual(publicData(s(secret, { id: "missing" })), empty());
assert.deepEqual(merge(s(task), s(secret), s(task)).result, empty());
assert.deepEqual(merge(s(task), empty(), s(task)).result, empty());
assert.equal(
  merge(s(task), s({ ...task, title: "A" }), s({ ...task, title: "B" })).result
    .tasks.length,
  2,
);
assert.deepEqual(
  merge(empty(), s(task), s({ ...task, id: "2" })).result.tasks.map(
    (x) => x.id,
  ),
  ["1", "2"],
);
console.log("PASS privacy, deletion, conflict copy, independent edits");
const db = new PGlite();
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
await db.exec(`create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
const sql = readFileSync("supabase/workspace.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
await db.exec(`set role authenticated;set test.uid='${a}'`);
const push = (n, row) =>
  db.query("select public.mywork_save($1,$2)", [n, JSON.stringify(s(row))]);
await push(0, task);
await assert.rejects(push(0, task), /Revision conflict/);
await assert.rejects(push(1, secret), /private/);
await assert.rejects(db.exec("delete from mywork_v1"), /permission denied/);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from mywork_v1")).rows.length, 0);
await assert.rejects(push(1, task), /Revision conflict/);
await push(0, task);
await db.exec("set role anon");
await assert.rejects(push(0, task), /permission denied/);
await db.close();
console.log(
  "PASS PostgreSQL RLS, revision checks, private rejection, grants and migration replay",
);
