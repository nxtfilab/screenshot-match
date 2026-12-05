import { describe, expect, it } from "vitest";

import { canDecideGate, canResolveAttention, countOverdue, groupByDay, toCsv } from "@/lib/ops-rules";

describe("stage gate decisions", () => {
  it("offers Approve and Reject to an admin while the gate is not approved", () => {
    expect(canDecideGate(["admin"], "pending")).toBe(true);
    expect(canDecideGate(["admin"], "rejected")).toBe(true);
  });
  it("hides them once the gate is approved, and from everyone who is not an admin", () => {
    expect(canDecideGate(["admin"], "approved")).toBe(false);
    expect(canDecideGate(["manager"], "pending")).toBe(false);
    expect(canDecideGate(["member"], "pending")).toBe(false);
  });
});

describe("resolving attention items", () => {
  const item = { owner_id: "owner-1", status: "open" };
  it("is offered to the owner and to an admin", () => {
    expect(canResolveAttention({ user_id: "owner-1", roles: ["member"] }, item)).toBe(true);
    expect(canResolveAttention({ user_id: "someone", roles: ["admin"] }, item)).toBe(true);
  });
  it("is not offered to anyone else, or for an unowned item to a non-admin", () => {
    expect(canResolveAttention({ user_id: "someone", roles: ["member"] }, item)).toBe(false);
    expect(canResolveAttention({ user_id: "someone", roles: ["member"] }, { owner_id: null, status: "open" })).toBe(false);
  });
  it("is not offered once the item is resolved", () => {
    expect(canResolveAttention({ user_id: "owner-1", roles: ["admin"] }, { owner_id: "owner-1", status: "resolved" })).toBe(false);
  });
});

describe("notification grouping", () => {
  it("groups by Today, Yesterday and then the date", () => {
    const now = new Date(2026, 11, 3, 15, 0, 0);
    const at = (d: Date) => ({ created_at: d.toISOString() });
    const groups = groupByDay(
      [at(new Date(2026, 11, 3, 9, 0)), at(new Date(2026, 11, 3, 8, 0)), at(new Date(2026, 11, 2, 23, 0)), at(new Date(2026, 10, 20, 12, 0))],
      now,
    );
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      ["Today", 2],
      ["Yesterday", 1],
      ["20 Nov 2026", 1],
    ]);
  });
});

describe("overdue count", () => {
  it("counts tasks past their due date that are not done", () => {
    const tasks = [
      { status: "in_progress", due_date: "2026-12-01" },
      { status: "done", due_date: "2026-12-01" },
      { status: "not_started", due_date: "2026-12-03" },
      { status: "blocked", due_date: null },
    ];
    expect(countOverdue(tasks, "2026-12-03")).toBe(1);
  });
});

describe("CSV export", () => {
  it("quotes cells and neutralises spreadsheet formulas", () => {
    expect(toCsv(["a", "b"], [['say "hi"', "=SUM(A1)"], [null, "x,y"]])).toBe('"a","b"\r\n"say ""hi""","\'=SUM(A1)"\r\n"","x,y"');
  });
});
