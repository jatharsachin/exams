// src/data/masters.ts
/**
 * Master behaviour rules (D6).
 *
 *  - single source of truth: transactional records store the master ID; a
 *    reproducible document stores a SNAPSHOT of the version it used,
 *  - effective dating: rates/rules are resolved for a date, old sessions keep
 *    their version,
 *  - no hard delete of a used master: where-used count/list, deactivate only,
 *  - change history + one-click restore,
 *  - academic-year rollover wizard (clone + promote + graduate, preview first),
 *  - exam-session completeness gate.
 */

import { ulid } from "ulid";
import { isEnvelopeKey, unwrapEnvelope } from "./envelope";
import { REGISTRY, type RegisteredEntity } from "./registry";
import type { Actor, EntityRow, QueryPage, Repository } from "./repository";

// ---------------------------------------------------------------------------
// Effective dating
// ---------------------------------------------------------------------------

export interface EffectiveDated {
  effectiveFrom: string;
  effectiveTo?: string | null;
  updatedAt?: string;
  rev?: number;
}

/** The version in force on a date (latest effectiveFrom wins). */
export function effectiveOn<T extends EffectiveDated>(
  versions: readonly T[],
  onDate: string
): T | undefined {
  return versions
    .filter(
      (v) =>
        v.effectiveFrom <= onDate &&
        (!v.effectiveTo || onDate <= v.effectiveTo)
    )
    .sort((a, b) => {
      const byFrom = b.effectiveFrom.localeCompare(a.effectiveFrom);
      if (byFrom !== 0) return byFrom;
      const byUpdated = String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""));
      if (byUpdated !== 0) return byUpdated;
      return (b.rev ?? 0) - (a.rev ?? 0);
    })[0];
}

/** All versions in force on a date, newest first. */
export function effectiveVersions<T extends EffectiveDated>(
  versions: readonly T[],
  onDate: string
): T[] {
  return versions
    .filter(
      (v) =>
        v.effectiveFrom <= onDate &&
        (!v.effectiveTo || onDate <= v.effectiveTo)
    )
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
}

/** Reads the effective-dated rows of an entity and returns the version for a date. */
export async function effectiveMaster<T extends EntityRow>(
  repo: Repository,
  entity: string,
  onDate: string,
  filter?: { field: string; value: unknown }
): Promise<T | undefined> {
  const page = await repo.query<T>(entity, {
    filters: filter ? [{ field: filter.field, op: "eq", value: filter.value }] : [],
    sort: { field: "effectiveFrom", direction: "desc" },
    limit: 10_000,
  });
  return effectiveOn(page.rows as unknown as EffectiveDated[], onDate) as T | undefined;
}

// ---------------------------------------------------------------------------
// Snapshots (reproducible documents)
// ---------------------------------------------------------------------------

export interface MasterSnapshot {
  entity: string;
  id: string;
  rev: number;
  capturedAt: string;
  data: Record<string, unknown>;
}

/** Deep copy of the master version used by a document. */
export function takeSnapshot(entity: string, row: EntityRow): MasterSnapshot {
  const { data } = unwrapEnvelope(row);
  return {
    entity,
    id: row.id,
    rev: row.rev,
    capturedAt: new Date().toISOString(),
    data: structuredClone(data),
  };
}

/** Reads a field from a snapshot, falling back to the live master. */
export function snapshotValue<T>(
  snapshot: MasterSnapshot | null | undefined,
  field: string,
  fallback: T
): T {
  if (!snapshot) return fallback;
  const value = snapshot.data[field];
  return value === undefined ? fallback : (value as T);
}

/** Stamps a document with the snapshot(s) it was printed from. */
export function withSnapshots(
  document: Record<string, unknown>,
  snapshots: MasterSnapshot[]
): Record<string, unknown> {
  return {
    ...document,
    masterSnapshots: Object.fromEntries(
      snapshots.map((s) => [`${s.entity}:${s.id}`, s])
    ),
  };
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export interface RenderedTemplate {
  text: string;
  missing: string[];
}

/** Replaces {{variable}} placeholders from the masters. */
export function renderTemplate(
  body: string,
  variables: Record<string, unknown>
): RenderedTemplate {
  const missing: string[] = [];
  const text = body.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, name: string) => {
    const value = name
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[part]
            : undefined,
        variables
      );
    if (value === undefined || value === null || value === "") {
      missing.push(name);
      return match;
    }
    return String(value);
  });
  return { text, missing };
}

/** Lists the {{variables}} used by a template body. */
export function templateVariables(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) found.add(match[1]);
  return [...found];
}

// ---------------------------------------------------------------------------
// Where used / delete protection
// ---------------------------------------------------------------------------

export interface WhereUsed {
  entity: string;
  entityLabel: string;
  field: string;
  count: number;
  examples: string[];
}

/** Every registry relation that points at this master record. */
export async function whereUsed(
  repo: Repository,
  entity: string,
  id: string
): Promise<WhereUsed[]> {
  const master = await repo.get<EntityRow>(entity, id, { includeDeleted: true });
  if (!master) return [];
  const out: WhereUsed[] = [];

  for (const child of Object.values(REGISTRY)) {
    if (child.name === entity) continue;
    for (const relation of child.relations ?? []) {
      if (relation.target !== entity) continue;
      const referenceField = relation.references ?? "id";
      const targetValue = master[referenceField];
      if (targetValue === undefined || targetValue === null || targetValue === "") continue;

      let count = 0;
      const examples: string[] = [];

      if (relation.many) {
        let cursor: string | null = null;
        do {
          const page: QueryPage<EntityRow> = await repo.query(child.name, { limit: 1000, cursor });
          for (const row of page.rows) {
            const value = row[relation.field];
            const hit = Array.isArray(value)
              ? value.some((v) => String(v) === String(targetValue))
              : String(value ?? "") === String(targetValue);
            if (hit) {
              count++;
              if (examples.length < 5) {
                examples.push(String(row[child.labelField ?? "id"] ?? row.id));
              }
            }
          }
          cursor = page.nextCursor;
        } while (cursor);
      } else {
        const filters = [
          { field: relation.field, op: "eq" as const, value: targetValue },
        ];
        count = await repo.count(child.name, { filters });
        if (count > 0) {
          const page = await repo.query(child.name, { filters, limit: 5 });
          examples.push(
            ...page.rows.map((row) => String(row[child.labelField ?? "id"] ?? row.id))
          );
        }
      }

      if (count > 0) {
        out.push({
          entity: child.name,
          entityLabel: child.label.en,
          field: relation.field,
          count,
          examples,
        });
      }
    }
  }
  return out;
}

export interface DeleteCheck {
  ok: boolean;
  used: WhereUsed[];
}

/** Hard delete is only allowed when nothing references the master. */
export async function canDeleteMaster(
  repo: Repository,
  entity: string,
  id: string
): Promise<DeleteCheck> {
  const used = await whereUsed(repo, entity, id);
  return { ok: used.length === 0, used };
}

/** Deactivates instead of deleting: hidden from new entries, visible in old records. */
export async function deactivateMaster(
  repo: Repository,
  entity: string,
  id: string,
  actor?: Actor
): Promise<EntityRow> {
  const row = await repo.get<EntityRow>(entity, id);
  if (!row) throw new Error(`${entity} ${id} not found`);
  const hasStatus = REGISTRY[entity]?.fields.some((f) => f.key === "status");
  return repo.update(
    entity,
    id,
    (hasStatus ? { status: "INACTIVE" } : { active: false }) as Record<string, unknown>,
    { actor, expectedRev: row.rev }
  );
}

// ---------------------------------------------------------------------------
// Change history + restore
// ---------------------------------------------------------------------------

export interface MasterHistoryEntry {
  auditId: string;
  timestamp: string;
  user: string;
  action: string;
  rev: number | null;
  summary: string;
  before: unknown;
  after: unknown;
}

export async function masterHistory(
  repo: Repository,
  entity: string,
  id: string
): Promise<MasterHistoryEntry[]> {
  const page = await repo.query("auditLog", {
    filters: [
      { field: "entity", op: "eq", value: entity },
      { field: "entityId", op: "eq", value: id },
    ],
    sort: { field: "timestamp", direction: "desc" },
    limit: 200,
  });
  return page.rows
    .map((row) => ({
      auditId: row.id,
      timestamp: String(row.timestamp ?? ""),
      user: String(row.user ?? ""),
      action: String(row.action ?? ""),
      rev:
        row.after && typeof row.after === "object"
          ? Number((row.after as EntityRow).rev)
          : null,
      summary: String(row.summary ?? ""),
      before: row.before,
      after: row.after,
    }))
    .sort(
      (a, b) =>
        b.timestamp.localeCompare(a.timestamp) || (b.rev ?? 0) - (a.rev ?? 0)
    );
}

/**
 * One-click restore of the version stored in an audit entry's `after`
 * snapshot. Creates a NEW revision (history is never rewritten).
 */
export async function restoreMasterVersion(
  repo: Repository,
  auditId: string,
  actor?: Actor
): Promise<EntityRow> {
  const entry = await repo.get<EntityRow>("auditLog", auditId, {
    includeDeleted: true,
  });
  if (!entry) throw new Error(`Audit entry ${auditId} not found`);
  const snapshot = entry.after as EntityRow | undefined;
  if (!snapshot || !snapshot.id) {
    throw new Error("This audit entry has no stored snapshot to restore");
  }
  const entity = String(entry.entity);
  if (!REGISTRY[entity]) throw new Error(`Unknown entity ${entity}`);
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(snapshot)) {
    if (!isEnvelopeKey(key)) payload[key] = value;
  }
  return repo.put(
    entity,
    { ...payload, id: snapshot.id },
    {
      actor,
      allowDeleted: true,
      audit: {
        action: "RESTORE",
        summary: `Restored ${entity} to revision ${snapshot.rev} from audit ${auditId}`,
      },
    }
  );
}

// ---------------------------------------------------------------------------
// Completeness gate
// ---------------------------------------------------------------------------

export interface CompletenessItem {
  key: string;
  labelEn: string;
  labelMr: string;
  ok: boolean;
  detail: string;
  /** Masters hub tab / entity that fixes it. */
  fixTab: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  fixEntity?: string;
}

export interface CompletenessResult {
  ok: boolean;
  items: CompletenessItem[];
  missing: CompletenessItem[];
}

/** ExamSession cannot leave Planning until every checklist item is green. */
export async function sessionCompleteness(
  repo: Repository,
  sessionId?: string
): Promise<CompletenessResult> {
  const session = sessionId
    ? await repo.get<EntityRow>("examSession", sessionId)
    : (await repo.query("examSession", { limit: 1 })).rows[0];
  const onDate = String(session?.startDate ?? new Date().toISOString().slice(0, 10));

  const institutions = await repo.query("institution", { limit: 1 });
  const institution = institutions.rows[0];
  const letterhead = institution?.letterhead as
    | { text?: string; logoDataUrl?: string }
    | undefined;

  const ratePage = await repo.query<EntityRow>("rateCard", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
    limit: 10_000,
  });
  const effectiveRates = effectiveVersions(
    ratePage.rows as unknown as EffectiveDated[],
    onDate
  );
  const verifiedRates = effectiveRates.filter((r) => (r as unknown as EntityRow).verified === true);

  const rooms = await repo.count("room", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
  });
  const staff = await repo.count("staff", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
  });
  const subjectsMapped = await repo.count("programmeSubject", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
  });
  const programmes = await repo.count("programme", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
  });
  const templates = await repo.count("template", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
  });
  const lookups = await repo.count("lookup", {
    filters: [{ field: "active", op: "eq", value: true }],
  });

  const items: CompletenessItem[] = [
    {
      key: "institution",
      labelEn: "Institution details filled",
      labelMr: "संस्थेची माहिती भरलेली",
      ok: !!institution,
      detail: institution ? String(institution.name) : "No institution record",
      fixTab: "A",
      fixEntity: "institution",
    },
    {
      key: "letterhead",
      labelEn: "Letterhead / logo uploaded",
      labelMr: "लेटरहेड / लोगो अपलोड",
      ok: !!(letterhead?.text || letterhead?.logoDataUrl || institution?.logo),
      detail: letterhead?.text || letterhead?.logoDataUrl ? "Present" : "Missing",
      fixTab: "A",
      fixEntity: "institution",
    },
    {
      key: "programmes",
      labelEn: "Programmes created",
      labelMr: "अभ्यासक्रम तयार",
      ok: programmes > 0,
      detail: `${programmes} active`,
      fixTab: "B",
      fixEntity: "programme",
    },
    {
      key: "subjects",
      labelEn: "Subjects mapped to programmes",
      labelMr: "विषय अभ्यासक्रमाशी जोडलेले",
      ok: subjectsMapped > 0,
      detail: `${subjectsMapped} mappings`,
      fixTab: "B",
      fixEntity: "programmeSubject",
    },
    {
      key: "lookups",
      labelEn: "Lookup lists filled",
      labelMr: "निवड सूची भरलेली",
      ok: lookups > 0,
      detail: `${lookups} active values`,
      fixTab: "E",
      fixEntity: "lookup",
    },
    {
      key: "staff",
      labelEn: "Staff master filled",
      labelMr: "कर्मचारी माहिती भरलेली",
      ok: staff > 0,
      detail: `${staff} active`,
      fixTab: "C",
      fixEntity: "staff",
    },
    {
      key: "rooms",
      labelEn: "Exam rooms exist",
      labelMr: "परीक्षा खोल्या आहेत",
      ok: rooms > 0,
      detail: `${rooms} active`,
      fixTab: "C",
      fixEntity: "room",
    },
    {
      key: "rates",
      labelEn: "Remuneration rates verified against a circular",
      labelMr: "मानधन दर परिपत्रकानुसार पडताळले",
      ok: verifiedRates.length > 0,
      detail:
        verifiedRates.length > 0
          ? `${verifiedRates.length} verified rate(s) effective on ${onDate}`
          : `${effectiveRates.length} rate(s) effective but UNVERIFIED`,
      fixTab: "D",
      fixEntity: "rateCard",
    },
    {
      key: "templates",
      labelEn: "Letter / order templates present",
      labelMr: "पत्र / आदेश नमुने आहेत",
      ok: templates > 0,
      detail: `${templates} active`,
      fixTab: "F",
      fixEntity: "template",
    },
  ];

  const missing = items.filter((i) => !i.ok);
  return { ok: missing.length === 0, items, missing };
}

/** Bill printing is blocked until the CEO marks the rates verified. */
export async function assertRatesVerified(
  repo: Repository,
  onDate: string
): Promise<void> {
  const page = await repo.query<EntityRow>("rateCard", {
    filters: [{ field: "status", op: "eq", value: "ACTIVE" }],
    limit: 10_000,
  });
  const effective = effectiveVersions(
    page.rows as unknown as EffectiveDated[],
    onDate
  );
  if (effective.length === 0) {
    throw new Error(
      `No remuneration rate is effective on ${onDate}. Fill the Rate Card master first.`
    );
  }
  if (!effective.some((r) => (r as unknown as EntityRow).verified === true)) {
    throw new Error(
      "Remuneration rates are UNVERIFIED seed values. The CEO must verify them against the current SPPU circular (with circular number) before a bill can be printed."
    );
  }
}

// ---------------------------------------------------------------------------
// Academic-year rollover
// ---------------------------------------------------------------------------

/** Entities cloned into the new year (effective-dated / session-scoped). */
export const ROLLOVER_ENTITIES = [
  "examSession",
  "rateCard",
  "staffingRule",
  "ruleTable",
  "calendarRule",
  "template",
];

/** Fields that identify an equivalent row when cloning into the new year. */
const ROLLOVER_SIGNATURE: Record<string, string[]> = {
  rateCard: ["dutyType", "unit", "amount"],
  staffingRule: ["key"],
  ruleTable: ["kind", "code"],
  calendarRule: ["kind", "label", "date"],
  template: ["kind", "name", "language"],
};

export interface RolloverOptions {
  fromYear: string;
  toYear: string;
  /** Effective date stamped on cloned rate/rule rows. */
  effectiveFrom?: string;
  /** old class code -> new class code (student promotion). */
  classPromotion?: Record<string, string>;
  /** Class codes whose students graduate (excluded from promotion). */
  graduateClasses?: string[];
  entities?: string[];
  actor?: Actor;
  dryRun?: boolean;
}

export interface RolloverEntityPreview {
  entity: string;
  label: string;
  toClone: number;
  skipped: number;
  conflicts: string[];
}

export interface RolloverPlan {
  fromYear: string;
  toYear: string;
  dryRun: boolean;
  entities: RolloverEntityPreview[];
  studentsToPromote: number;
  studentsGraduating: number;
  studentsUnchanged: number;
  problems: string[];
}

function nextYearLabel(year: string): string {
  const [start, end] = year.split("-").map(Number);
  return `${start + 1}-${end + 1}`;
}

function rolloverStamp(fromYear: string, toYear: string, effectiveFrom?: string): string {
  if (effectiveFrom) return effectiveFrom;
  const start = Number(toYear.split("-")[0]);
  return `${start}-06-01`;
}

/**
 * Plans (and optionally applies) the academic-year rollover. Masters are
 * CLONED into the new year; the old year is never modified. Students are
 * promoted by class mapping (or flagged graduates) with a preview first.
 */
export async function rolloverAcademicYear(
  repo: Repository,
  options: RolloverOptions
): Promise<RolloverPlan> {
  const {
    fromYear,
    toYear,
    classPromotion = {},
    graduateClasses = [],
    entities = ROLLOVER_ENTITIES,
    actor,
    dryRun = true,
  } = options;
  const stamp = rolloverStamp(fromYear, toYear, options.effectiveFrom);
  const plan: RolloverPlan = {
    fromYear,
    toYear,
    dryRun,
    entities: [],
    studentsToPromote: 0,
    studentsGraduating: 0,
    studentsUnchanged: 0,
    problems: [],
  };

  if (nextYearLabel(fromYear) !== toYear) {
    plan.problems.push(
      `Academic years must be consecutive: ${fromYear} -> ${toYear}`
    );
  }

  for (const entity of entities) {
    const meta = REGISTRY[entity];
    if (!meta) {
      plan.problems.push(`Unknown rollover entity ${entity}`);
      continue;
    }
    // Every row of the old year (or all rows for effective-dated masters).
    const yearStart = `${fromYear.split("-")[0]}-06-01`;
    const filters = meta.fields.some((f) => f.key === "academicYear")
      ? [{ field: "academicYear", op: "eq" as const, value: fromYear }]
      : meta.fields.some((f) => f.key === "effectiveFrom")
        ? [{ field: "effectiveFrom", op: "gte" as const, value: yearStart }]
        : [];
    let cursor: string | null = null;
    const rows: EntityRow[] = [];
    do {
      const page: QueryPage<EntityRow> = await repo.query(entity, { filters, limit: 1000, cursor });
      rows.push(...page.rows);
      cursor = page.nextCursor;
    } while (cursor);

    const conflicts: string[] = [];
    let toClone = 0;
    let skipped = 0;

    for (const row of rows) {
      const unique = meta.uniqueKeys ?? [];
      let conflict = false;
      for (const group of unique) {
        const values = group.map((field) => {
          if (field === "academicYear") return toYear;
          return row[field];
        });
        const clash = await repo.count(entity, {
          filters: group.map((field, i) => ({
            field,
            op: "eq" as const,
            value: values[i],
          })),
        });
        if (clash > 0) {
          conflict = true;
          conflicts.push(
            `${entity}: ${group.join("+")} = ${values.join("|")} already exists for ${toYear}`
          );
          break;
        }
      }
      if (conflict) {
        skipped++;
        continue;
      }
      // Effective-dated masters have no unique key: detect an equivalent
      // clone already stamped for the new year so a re-run is idempotent.
      const signature = ROLLOVER_SIGNATURE[entity];
      if (signature) {
        const existing = await repo.count(entity, {
          filters: [
            ...signature.map((field) => ({
              field,
              op: "eq" as const,
              value: row[field],
            })),
            { field: "effectiveFrom", op: "eq" as const, value: stamp },
          ],
        });
        if (existing > 0) {
          skipped++;
          conflicts.push(`${entity}: equivalent row already rolled over to ${toYear}`);
          continue;
        }
      }
      toClone++;
      if (!dryRun) {
        const payload: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(row)) {
          if (!isEnvelopeKey(key)) payload[key] = value;
        }
        if (payload.academicYear !== undefined) payload.academicYear = toYear;
        if (payload.effectiveFrom !== undefined && entity !== "examSession") {
          payload.effectiveFrom = stamp;
        }
        if (typeof payload.label === "string" && entity === "examSession") {
          payload.label = payload.label.replace(fromYear, toYear);
        }
        if (typeof payload.notes === "string") {
          payload.notes = `${payload.notes} · rolled over from ${fromYear}`;
        } else if (entity === "rateCard" || entity === "ruleTable") {
          payload.notes = `Rolled over from ${fromYear}`;
        }
        // A cloned master is a NEW record: never reuse the old id.
        delete payload.id;
        await repo.put(entity, { ...payload, id: ulid() }, { actor });
      }
    }
    plan.entities.push({
      entity,
      label: meta.label.en,
      toClone,
      skipped,
      conflicts,
    });
  }

  // Students: promote by class mapping, graduate, or leave unchanged.
  let cursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query<EntityRow>("student", {
      filters: [{ field: "academicYear", op: "eq", value: fromYear }],
      limit: 1000,
      cursor,
    });
    for (const student of page.rows) {
      const classCode = String(student.classCode ?? "");
      if (graduateClasses.includes(classCode)) {
        plan.studentsGraduating++;
        if (!dryRun) {
          await repo.update(
            "student",
            student.id,
            { status: "EX_STUDENT", academicYear: toYear },
            { actor, expectedRev: student.rev }
          );
        }
      } else if (classPromotion[classCode]) {
        plan.studentsToPromote++;
        if (!dryRun) {
          await repo.update(
            "student",
            student.id,
            { classCode: classPromotion[classCode], academicYear: toYear },
            { actor, expectedRev: student.rev }
          );
        }
      } else {
        plan.studentsUnchanged++;
      }
    }
    cursor = page.nextCursor;
  } while (cursor);

  return plan;
}
