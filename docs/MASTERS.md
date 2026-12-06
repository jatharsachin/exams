# MASTERS

What each master holds, who maintains it and when. Masters live in
**Masters → Master Data Hub** (first sidebar group) and are stored in the
repository with full change history.

## A. Institution

| Entity | Holds | Maintained by | When |
|---|---|---|---|
| `institution` | College name, code, centre no, address, logo/letterhead, Principal/CEO/Vice-Principal, signatories, bank details, PAN, outward number series | CEO | Once at setup; bank/outward series each year |

Verify centre number, PUN code and bank details against the SPPU centre
letter before printing anything.

## B. Academic structure

| Entity | Holds | Maintained by | When |
|---|---|---|---|
| `academicYear` | Year label, start/end, active/closed | CEO | Once per year |
| `examSession` | Academic year + term, dates, lifecycle stage | CEO | Each Oct/Nov and Mar/Apr |
| `faculty` | Arts / Commerce / Science / … | CEO | Rarely |
| `department` | Department code/name, HOD, faculty link | CEO | Rarely |
| `programme` | BA/BCom/BSc/BCA… level, degree, duration, department | CEO | When programmes change |
| `pattern` | 2019 CBCS / NEP 2024, effective date, credit structure | CEO | When SPPU changes the pattern |
| `classDivision` | FY/SY/TY, division, capacity | CEO | Yearly |
| `subject` | Paper code, title, semester, credits, course type, heads of passing | CEO | Before each semester |
| `headOfPassing` | Internal/External/Practical/Oral/Project max & passing marks (effective-dated) | CEO | When the pattern changes |
| `programmeSubject` | Programme-subject-pattern mapping | CEO | Before each session |

## C. People

| Entity | Holds | Maintained by | When |
|---|---|---|---|
| `staff` | Designation, category (teaching/non-teaching/CHB), department, qualifications, specialisations, bank a/c, IFSC, PAN, mobile, can-supervise flag | Head Clerk / CEO | Joining, transfer, annual update |
| `student` | **PRN (unique key)**, name in university order, gender, category, DOB, programme, class, medium, mobile, email, ABC ID, divyang flag | Exam Clerk | On admission and when importing the SPPU namelist |
| `room` | Room number, building/floor, benches, students per bench, capacity, CCTV, divyang accessibility | CEO | Before each exam |

PRN is the only student identity. Seat number is a per-exam-session
attribute from the SPPU namelist, used only for printing and matching.

## D. Rules & Rates (effective-dated, versioned)

Every row carries `effectiveFrom`, optional `effectiveTo`, circular number
and date, source URL/notes and a **Verified** flag.

| Entity | Holds | Examples |
|---|---|---|
| `rateCard` | Duty type × unit (session/day/candidate/paper/batch/km) × amount × min/max cap | Supervisor session rate, peon daily rate |
| `staffingRule` | Candidates per junior supervisor, peons/relievers per block, senior supervisor ratio | 30 candidates per junior supervisor |
| `ruleTable` | Grace, condonation, attendance %, late-entry cutoff, divyang compensatory time, QP spare %, fee heads, late-fee slabs, passing rules, SGPA grade table | `kind` + `code` + payload |
| `calendarRule` | Holidays and deadline offsets per cycle stage | "Last date of form = T-15 days" |

**Verified = false blocks bill printing.** Seeded values are marked
`UNVERIFIED SEED`; the CEO must open the current SPPU circular, compare the
rate, then set Verified + circular number/date. Old exam sessions keep the
version that was effective on their date.

## E. Lookups

`lookup` is one generic list table (`list` + `code` + English/Marathi label).
Categories, genders, mediums, designations, duty types, banks, incident
types, unfair-means natures, payment statuses, document types, departments…
Every dropdown in the app reads from here. `Seed defaults` fills the initial
lists only when the table is empty.

## F. Templates

`template` holds letter/order/notice templates in English and Marathi with
`{{variables}}` resolved from the masters, print headers/footers and version
history. Each version is a row; old documents keep their snapshot.

## G. Import / Export

- JSON **Master Pack** of every master with envelopes.
- **Excel** export/import per master (headers matched through registry
  aliases, unknown columns reported).
- Import preview: new / changed / unchanged / invalid. Only confirmed rows are
  written; stale revisions are rejected.

## Custom fields

Admin-defined fields (text/number/date/dropdown) on Student, Staff, Course…
are stored in `record.extra` and appear in forms, tables, import mapping and
exports. No schema migration is needed.

## Rollover, history and completeness

- **Rollover wizard** clones the effective-dated/session masters into the new
  year, promotes students by class mapping and flags graduates. The old year
  is never modified.
- **History** on every master row: who/when/before/after, with one-click
  restore as a new revision.
- **Where used**: a master referenced anywhere cannot be deleted; it can only
  be deactivated.
- **Completeness gate**: an exam session cannot leave Planning until
  institution/letterhead, programmes, subject mapping, lookups, staff, rooms,
  verified rates and templates are all present.

## Verification checklist for the CEO (against current SPPU circulars)

- [ ] Remuneration rates and caps (`rateCard`)
- [ ] Staffing ratios (`staffingRule`)
- [ ] Grace / condonation / attendance / late-entry / divyang time
- [ ] QP spare copy %
- [ ] Fee heads and late-fee slabs
- [ ] Passing rules and SGPA grade table
- [ ] Heads of passing per subject
- [ ] Print headers, letterhead and templates
