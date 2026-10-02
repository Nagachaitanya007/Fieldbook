import assert from "node:assert/strict";
import test from "node:test";
import { applyRemoteNote } from "./merge.ts";
import { blankNote, bumpField, type Note } from "./types.ts";

let seq = 0;
const ids = () => `c${++seq}`;

function edited(note: Note, title: string, now: number): Note {
  const next = structuredClone(note);
  next.title = bumpField(next.title, title, now);
  next.updatedAt = now;
  return next;
}

test("fast-forwards when only the other copy changed", () => {
  const base = blankNote("n1", "Boiler", 1);
  const remote = edited(base, "Boiler serial", 2);
  const result = applyRemoteNote(base, remote, 3, ids);
  assert.equal(result.conflicts.length, 0);
  assert.equal(result.note.title.value, "Boiler serial");
  assert.equal(result.note.title.baseRev, result.note.title.rev);
});

test("keeps a stale incoming copy from overwriting newer local text", () => {
  const base = blankNote("n1", "Gate", 1);
  const local = edited(base, "Gate code", 2);
  const result = applyRemoteNote(local, base, 3, ids);
  assert.equal(result.conflicts.length, 0);
  assert.equal(result.note.title.value, "Gate code");
});

test("asks when the same field changed in two places", () => {
  const base = blankNote("n1", "Filter", 1);
  const local = edited(base, "Filter size", 2);
  const remote = edited(base, "Filter model", 4);
  const result = applyRemoteNote(local, remote, 5, ids);
  assert.equal(result.note.title.value, "Filter size");
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.conflicts[0]?.field, "title");
  assert.equal(result.conflicts[0]?.incomingValue, "Filter model");
});

test("converges when both copies already match", () => {
  const base = blankNote("n1", "Same", 1);
  const local = edited(base, "Same fact", 2);
  const remote = edited(base, "Same fact", 8);
  const result = applyRemoteNote(local, remote, 9, ids);
  assert.equal(result.conflicts.length, 0);
  assert.equal(result.note.title.rev, 2);
  assert.equal(result.note.title.baseRev, 2);
});
