/**
 * GATE 2027 plan. CS paper is on Feb 6/7/13/14/20/21: confirm your exact date on the official schedule.
 * Safe side: everything is planned as if the paper is on the FIRST day (6 Feb 2027).
 */
export const EXAM_DATE = "2027-02-06";

/** Whole days from `today` (UTC-midnight IST day) to the exam. */
export const daysToExam = (today: Date) => Math.round((Date.parse(EXAM_DATE) - today.getTime()) / 86_400_000);

/** Phase label by date: shown on the dashboard. */
export const phaseFor = (d: string) =>
  d < "2027-01-01" ? "Phase 1: Foundation + mocks" : d < "2027-01-16" ? "Phase 2: Second revision + accuracy" : d < "2027-02-01" ? "Phase 3: Final revision + mock improvement" : d <= EXAM_DATE ? "Final preparation" : "";

// [date, main task]. Dates 17-19 Dec: replace "DPP Subject N" with your actual pending subjects.
const PLAN: [string, string][] = [
  ["2026-12-17", "DPP Subject 1 + Engineering Mathematics"],
  ["2026-12-18", "DPP Subject 2 + Discrete Mathematics"],
  ["2026-12-19", "DPP Subject 3 + Programming & Data Structures"],
  ["2026-12-20", "Mock 1 + Analysis"],
  ["2026-12-21", "Algorithms + wrong PYQs"],
  ["2026-12-22", "Mock 2 + Analysis"],
  ["2026-12-23", "DBMS + SQL + Normalization"],
  ["2026-12-24", "Mock 3 + Analysis"],
  ["2026-12-25", "Operating Systems + Scheduling + Deadlocks"],
  ["2026-12-26", "Mock 4 + Analysis"],
  ["2026-12-27", "Computer Networks + TCP/IP + Routing"],
  ["2026-12-28", "Mock 5 + Analysis"],
  ["2026-12-29", "Computer Organization + Memory + Cache"],
  ["2026-12-30", "Mock 6 + Analysis"],
  ["2026-12-31", "Digital Logic + Number Systems + Boolean Algebra"],
  ["2027-01-01", "Mock 7 + Analysis"],
  ["2027-01-02", "TOC + DFA + NFA + Regular Languages"],
  ["2027-01-03", "Mock 8 + Analysis"],
  ["2027-01-04", "Compiler Design + Parsing + Syntax Analysis"],
  ["2027-01-05", "Mock 9 + Analysis"],
  ["2027-01-06", "Engineering Mathematics + Probability"],
  ["2027-01-07", "Mock 10 + Analysis"],
  ["2027-01-08", "Discrete Mathematics + Graph Theory + Combinatorics"],
  ["2027-01-09", "Mock 11 + Analysis"],
  ["2027-01-10", "Programming + Data Structures"],
  ["2027-01-11", "Mock 12 + Analysis"],
  ["2027-01-12", "Algorithms + Graph Algorithms + DP"],
  ["2027-01-13", "Mock 13 + Analysis"],
  ["2027-01-14", "DBMS + Transactions + Indexing"],
  ["2027-01-15", "Mock 14 + Analysis"],
  ["2027-01-16", "Operating Systems + Synchronization"],
  ["2027-01-17", "Mock 15 + Analysis"],
  ["2027-01-18", "Computer Networks + Subnetting + Protocols"],
  ["2027-01-19", "Mock 16 + Analysis"],
  ["2027-01-20", "COA + Pipelining + Cache"],
  ["2027-01-21", "Mock 17 + Analysis"],
  ["2027-01-22", "Digital Logic + Sequential Circuits"],
  ["2027-01-23", "Mock 18 + Analysis"],
  ["2027-01-24", "TOC + Compiler Design"],
  ["2027-01-25", "Mock 19 + Analysis"],
  ["2027-01-26", "Engineering Mathematics + Discrete Mathematics"],
  ["2027-01-27", "Mock 20 + Analysis"],
  ["2027-01-28", "Algorithms + Programming + Data Structures"],
  ["2027-01-29", "Mock 21 + Analysis"],
  ["2027-01-30", "DBMS + OS + CN quick revision"],
  ["2027-01-31", "Mock 22 + Analysis"],
  ["2027-02-01", "Computer Organization + Digital Logic + Formula revision"],
  ["2027-02-02", "Mock 23 + Analysis"],
  ["2027-02-03", "Weakest 2 subjects + error notebook"],
  ["2027-02-04", "GA + Engineering Mathematics + Short notes"],
  ["2027-02-05", "Light revision + important formulas + proper rest"],
  ["2027-02-06", "EXAM DAY (assumed first slot: confirm your date)"],
];

export const PLAN_BY_DATE = new Map(PLAN);
export const planFor = (ymd: string) => PLAN_BY_DATE.get(ymd) ?? null;
/** "Mock 7 + Analysis" -> "7" */
export const mockNumber = (task: string | null) => /^Mock (\d+)/.exec(task ?? "")?.[1] ?? null;
export const upcomingPlan = (fromYmd: string, n = 7) => PLAN.filter(([d]) => d >= fromYmd).slice(0, n).map(([date, task]) => ({ date, task }));
