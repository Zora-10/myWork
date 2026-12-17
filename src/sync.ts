export type Row = { id: string; private?: boolean; [field: string]: unknown };
export const groups = ["tasks", "projects", "entries"] as const;
export type Snapshot = Record<(typeof groups)[number], Row[]>;
export const empty = (): Snapshot => ({ tasks: [], projects: [], entries: [] });
export function publicData(s: Partial<Snapshot>) {
  const out = empty();
  for (const group of groups)
    for (const row of s[group] ?? []) {
      if (
        group === "projects"
          ? row.private === undefined || row.private === false
          : row.private === false
      )
        out[group].push({ ...row, private: false });
    }
  return out;
}
// PostgreSQL jsonb may reorder keys at any depth. Array order remains meaningful.
export function canonical(value: unknown) {
  return JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.keys(item)
        .sort()
        .map((key) => [key, item[key]]),
    );
  });
}
// A missing record relative to the last common snapshot represents deletion.
export function merge(
  base: Snapshot,
  device: Snapshot,
  remote: Snapshot,
  conflictSuffix = " (conflict copy)",
) {
  const result = empty(),
    conflicts: string[] = [];
  const local = publicData(device);
  for (const g of groups) {
    const index = (s: Snapshot) => new Map(s[g].map((r) => [r.id, r]));
    const a = index(base),
      b = index(local),
      c = index(remote);
    const hidden = new Set(
      device[g].filter((r) => !b.has(r.id)).map((r) => r.id),
    );
    for (const id of new Set([...b.keys(), ...c.keys()])) {
      if (hidden.has(id)) continue;
      const left = b.get(id),
        right = c.get(id);
      let chosen = left;
      if (canonical(left) === canonical(a.get(id))) chosen = right;
      else if (
        canonical(right) !== canonical(a.get(id)) &&
        canonical(left) !== canonical(right)
      ) {
        conflicts.push(
          g +
            ": " +
            String(
              left?.title ?? left?.name ?? right?.title ?? right?.name ?? id,
            ),
        );
        // Preserve both edits. An edit wins over deletion.
        chosen = left ?? right;
        if (left && right) {
          const field = g === "projects" ? "name" : "title";
          result[g].push({
            ...right,
            id: crypto.randomUUID(),
            [field]: String(right[field]) + conflictSuffix,
          });
        }
      }
      if (chosen) result[g].push(chosen);
    }
  }
  return { result, conflicts };
}
