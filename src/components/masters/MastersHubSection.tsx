// src/components/masters/MastersHubSection.tsx
"use client";

/**
 * Master Data Hub (D5) — the first sidebar group.
 *
 * A Institution · B Academic structure · C People · D Rules & Rates
 * E Lookups · F Templates · G Import/Export
 *
 * Every tab is generated from the entity registry; no dropdown or rate table
 * is hardcoded in the modules.
 */

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  FileText,
  GraduationCap,
  ListTree,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import SubTabBar from "@/components/ui/SubTabBar";
import {
  MASTER_GROUPS,
  getEntity,
  type RegisteredEntity,
} from "@/data/registry";
import { useRepositoryQuery } from "@/data/hooks";
import { useSessionCompleteness } from "@/data/use-masters";
import MasterCrudTable from "./MasterCrudTable";
import MasterPackPanel from "./MasterPackPanel";
import type { ActorProp } from "./MasterFormModal";
import type { CustomFieldDef } from "@/data/custom-fields";
import { COLLEGE_PROFILE } from "@/lib/sample-data";

type HubTab = "A" | "B" | "C" | "D" | "E" | "F" | "G";

const TABS: Array<{ key: HubTab; label: string; mode: string }> = [
  { key: "A", label: "A Institution", mode: "Institution" },
  { key: "B", label: "B Academic", mode: "Academic structure" },
  { key: "C", label: "C People", mode: "Staff · Students · Rooms" },
  { key: "D", label: "D Rules & Rates", mode: "Effective-dated masters" },
  { key: "E", label: "E Lookups", mode: "Dropdown lists" },
  { key: "F", label: "F Templates", mode: "Letters & orders" },
  { key: "G", label: "G Import/Export", mode: "Excel · Master Pack" },
];

function EntityChips({
  entities,
  active,
  onSelect,
}: {
  entities: RegisteredEntity[];
  active: string;
  onSelect: (name: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {entities.map((entity) => (
        <button
          key={entity.name}
          type="button"
          onClick={() => onSelect(entity.name)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
            active === entity.name
              ? "bg-brand-700 text-white border-brand-700"
              : "bg-white text-slate-600 border-slate-200 hover:border-brand-300 hover:text-brand-700"
          }`}
        >
          {entity.label.en}
          <span className="ml-1 font-normal opacity-70">{entity.label.mr}</span>
        </button>
      ))}
    </div>
  );
}

function useCustomFieldDefs(): CustomFieldDef[] {
  const page = useRepositoryQuery("customField", { limit: 1000 });
  return useMemo(
    () =>
      (page?.rows ?? []).map((row) => ({
        id: row.id,
        entity: String(row.entity),
        key: String(row.key),
        labelEn: String(row.labelEn),
        labelMr: String(row.labelMr ?? ""),
        type: row.type as CustomFieldDef["type"],
        options: Array.isArray(row.options) ? (row.options as string[]) : [],
        required: row.required === true,
        active: row.active !== false,
        sortOrder: Number(row.sortOrder ?? 0),
      })),
    [page]
  );
}

export default function MastersHubSection({
  actor = { name: "Exam Clerk", role: "Exam Clerk" },
  sessionId,
}: {
  actor?: ActorProp;
  sessionId?: string | null;
}) {
  const [tab, setTab] = useState<HubTab>("A");
  const [academicEntity, setAcademicEntity] = useState("programme");
  const [peopleEntity, setPeopleEntity] = useState("student");
  const [rulesEntity, setRulesEntity] = useState("rateCard");
  const [lookupList, setLookupList] = useState("");
  const [customTarget, setCustomTarget] = useState("student");
  const [refreshKey, setRefreshKey] = useState(0);
  const customFields = useCustomFieldDefs();
  const completeness = useSessionCompleteness(refreshKey);
  const bump = () => setRefreshKey((k) => k + 1);

  const lookupPage = useRepositoryQuery("lookup", { limit: 10_000 });
  const lookupLists = useMemo(() => {
    const lists = new Set<string>();
    for (const row of lookupPage?.rows ?? []) lists.add(String(row.list));
    return [...lists].sort();
  }, [lookupPage]);

  useEffect(() => {
    if (!lookupList && lookupLists.length) setLookupList(lookupLists[0]);
  }, [lookupList, lookupLists]);

  const unverifiedRates = useRepositoryQuery("rateCard", {
    filters: [{ field: "verified", op: "eq", value: false }],
    limit: 1,
  });

  const customFieldEntity = getEntity("customField")!;

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-navy-900 flex items-center gap-2">
            <Building2 size={20} className="text-brand-700" />
            Master Data Hub
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            One source of truth for every master. Documents snapshot the version
            they used, so reprints never change.
          </p>
        </div>
        <span
          className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
            completeness?.ok
              ? "bg-green-50 text-green-700 border-green-200"
              : "bg-amber-50 text-amber-700 border-amber-200"
          }`}
        >
          {completeness === undefined
            ? "Checking completeness…"
            : completeness.ok
              ? "Masters complete"
              : `${completeness.missing.length} master item(s) missing`}
        </span>
      </div>

      {completeness && !completeness.ok && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <p className="text-[11px] font-black text-amber-900 flex items-center gap-1.5">
            <AlertTriangle size={13} /> Exam session cannot advance until these are green
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {completeness.missing.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.fixTab)}
                className="px-2 py-1 rounded-md bg-white border border-amber-200 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                title={`Fix in tab ${item.fixTab}`}
              >
                {item.labelEn} · {item.detail}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <SubTabBar
          tabs={TABS.map((t) => ({ key: t.key, label: t.label, mode: t.mode }))}
          active={tab}
          onChange={(key) => setTab(key as HubTab)}
          className="mb-0"
        />

        <div className="p-4">
          {tab === "A" && (
            <MasterCrudTable
              entity={MASTER_GROUPS.institution[0]}
              actor={actor}
              sessionId={sessionId}
              fixedId="institution"
              defaults={{
                name: COLLEGE_PROFILE.collegeName,
                trustName: COLLEGE_PROFILE.trustName,
                address: COLLEGE_PROFILE.location,
                centreNo: COLLEGE_PROFILE.centerCode,
                punCode: COLLEGE_PROFILE.punCode,
                principalName: COLLEGE_PROFILE.principalName,
                ceoName: COLLEGE_PROFILE.ceoName,
                helpline: COLLEGE_PROFILE.helpline,
                university: COLLEGE_PROFILE.affiliatedUniversity,
              }}
              onChanged={bump}
            />
          )}

          {tab === "B" && (
            <div className="space-y-3">
              <EntityChips
                entities={MASTER_GROUPS.academic}
                active={academicEntity}
                onSelect={setAcademicEntity}
              />
              <MasterCrudTable
                key={academicEntity}
                entity={MASTER_GROUPS.academic.find((e) => e.name === academicEntity)!}
                actor={actor}
                customFields={customFields}
                sessionId={sessionId}
                onChanged={bump}
              />
            </div>
          )}

          {tab === "C" && (
            <div className="space-y-5">
              <div className="space-y-3">
                <EntityChips
                  entities={MASTER_GROUPS.people}
                  active={peopleEntity}
                  onSelect={setPeopleEntity}
                />
                <MasterCrudTable
                  key={peopleEntity}
                  entity={MASTER_GROUPS.people.find((e) => e.name === peopleEntity)!}
                  actor={actor}
                  customFields={customFields}
                  sessionId={sessionId}
                  onChanged={bump}
                />
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-navy-900">
                    Custom fields (admin)
                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                      add a field without a schema migration
                    </span>
                  </h3>
                  <select
                    value={customTarget}
                    onChange={(e) => setCustomTarget(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  >
                    {[
                      ...MASTER_GROUPS.academic,
                      ...MASTER_GROUPS.people,
                      ...MASTER_GROUPS.rules,
                    ].map((e) => (
                      <option key={e.name} value={e.name}>
                        {e.label.en}
                      </option>
                    ))}
                  </select>
                </div>
                <MasterCrudTable
                  key={`cf-${customTarget}`}
                  entity={customFieldEntity}
                  actor={actor}
                  extraFilters={[{ field: "entity", op: "eq", value: customTarget }]}
                  defaults={{ entity: customTarget, type: "text", options: "[]", required: false, active: true, sortOrder: 0 }}
                  onChanged={bump}
                />
              </div>
            </div>
          )}

          {tab === "D" && (
            <div className="space-y-3">
              {(unverifiedRates?.total ?? 0) > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-start gap-1.5">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  <span>
                    Rate cards are <strong>UNVERIFIED seed values</strong>. Bill
                    printing stays blocked until the CEO verifies each rate
                    against the current SPPU circular (circular number + date).
                  </span>
                </div>
              )}
              <EntityChips
                entities={MASTER_GROUPS.rules}
                active={rulesEntity}
                onSelect={setRulesEntity}
              />
              <p className="text-[10px] text-slate-500">
                Effective-dated: a lookup for a date returns the version in force.
                Old exam sessions keep the version they used. Mark a row{" "}
                <strong>Verified</strong> only after checking the circular.
              </p>
              <MasterCrudTable
                key={rulesEntity}
                entity={MASTER_GROUPS.rules.find((e) => e.name === rulesEntity)!}
                actor={actor}
                customFields={customFields}
                sessionId={sessionId}
                onChanged={bump}
              />
            </div>
          )}

          {tab === "E" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[11px] font-bold text-slate-600">List:</label>
                <select
                  value={lookupList}
                  onChange={(e) => setLookupList(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                >
                  {lookupLists.map((list) => (
                    <option key={list} value={list}>
                      {list}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-400">
                  Every dropdown in the app reads from these lists — never from a hardcoded array.
                </span>
              </div>
              <MasterCrudTable
                key={`lookup-${lookupList}`}
                entity={MASTER_GROUPS.lookups[0]}
                actor={actor}
                extraFilters={lookupList ? [{ field: "list", op: "eq", value: lookupList }] : []}
                defaults={{ list: lookupList, active: true, sortOrder: 0 }}
                onChanged={bump}
              />
            </div>
          )}

          {tab === "F" && (
            <MasterCrudTable
              entity={MASTER_GROUPS.templates[0]}
              actor={actor}
              customFields={customFields}
              sessionId={sessionId}
              onChanged={bump}
            />
          )}

          {tab === "G" && <MasterPackPanel customFields={customFields} />}
        </div>
      </div>
    </div>
  );
}
