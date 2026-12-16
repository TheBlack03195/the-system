/**
 * GATE CS syllabus map: 12 subjects, topics seeded from the standard GATE CS syllabus.
 * IIT Madras revised the syllabus for GATE 2027: compare with the official one and edit topics here.
 * Topic keys must stay stable (progress is stored against them). Adding topics is always safe.
 */
export interface Topic { key: string; name: string }
export interface Subject { key: string; name: string; short: string; topics: Topic[] }

const t = (key: string, name: string): Topic => ({ key, name });

export const SUBJECTS: Subject[] = [
  { key: "em", name: "Engineering Mathematics", short: "EM", topics: [
    t("em.matrices", "Matrices & determinants"), t("em.linsys", "Linear systems & rank"), t("em.eigen", "Eigenvalues & eigenvectors"),
    t("em.lu", "LU decomposition"), t("em.limits", "Limits, continuity & differentiability"), t("em.maxmin", "Maxima-minima & mean value theorems"),
    t("em.integ", "Integration"), t("em.prob", "Probability & Bayes"), t("em.rv", "Random variables & distributions"), t("em.stats", "Mean, variance & expectation"),
  ] },
  { key: "dm", name: "Discrete Mathematics", short: "DM", topics: [
    t("dm.logic", "Propositional & predicate logic"), t("dm.sets", "Sets, relations & functions"), t("dm.poset", "Partial orders & lattices"),
    t("dm.groups", "Groups & algebraic structures"), t("dm.comb", "Combinatorics & counting"), t("dm.recur", "Recurrences & generating functions"),
    t("dm.graph", "Graph theory (connectivity, matching, colouring)"),
  ] },
  { key: "dl", name: "Digital Logic", short: "DL", topics: [
    t("dl.bool", "Boolean algebra & K-map minimization"), t("dl.comb", "Combinational circuits"), t("dl.seq", "Sequential circuits (flip-flops, counters)"),
    t("dl.numsys", "Number systems & arithmetic"), t("dl.float", "Floating point representation"),
  ] },
  { key: "coa", name: "Computer Organization", short: "COA", topics: [
    t("coa.instr", "Instruction formats & addressing modes"), t("coa.datapath", "ALU, datapath & control unit"), t("coa.pipe", "Pipelining & hazards"),
    t("coa.cache", "Cache memory"), t("coa.mem", "Main & secondary memory"), t("coa.io", "I/O: interrupts & DMA"),
  ] },
  { key: "pds", name: "Programming & Data Structures", short: "PDS", topics: [
    t("pds.c", "C programming, pointers & recursion"), t("pds.arrays", "Arrays, stacks & queues"), t("pds.ll", "Linked lists"),
    t("pds.trees", "Trees & BST"), t("pds.heap", "Binary heaps"), t("pds.hash", "Hashing"), t("pds.graphs", "Graph representation"),
  ] },
  { key: "algo", name: "Algorithms", short: "ALGO", topics: [
    t("algo.asym", "Asymptotic analysis & recurrences"), t("algo.sort", "Searching & sorting"), t("algo.dc", "Divide & conquer"),
    t("algo.greedy", "Greedy algorithms"), t("algo.dp", "Dynamic programming"), t("algo.graph", "Graph traversal, MST & shortest paths"),
    t("algo.np", "P, NP & NP-completeness"),
  ] },
  { key: "toc", name: "Theory of Computation", short: "TOC", topics: [
    t("toc.regex", "Regular expressions & finite automata"), t("toc.regprop", "Regular languages: closure & pumping lemma"),
    t("toc.cfg", "Context-free grammars & PDA"), t("toc.cfl", "CFL properties & closure"), t("toc.tm", "Turing machines"), t("toc.decid", "Decidability & undecidability"),
  ] },
  { key: "cd", name: "Compiler Design", short: "CD", topics: [
    t("cd.lex", "Lexical analysis"), t("cd.parse", "Parsing (LL & LR)"), t("cd.sdt", "Syntax-directed translation"),
    t("cd.runtime", "Runtime environments"), t("cd.icg", "Intermediate code generation"), t("cd.opt", "Local optimization & data-flow"),
  ] },
  { key: "os", name: "Operating Systems", short: "OS", topics: [
    t("os.proc", "Processes, threads & IPC"), t("os.sched", "CPU scheduling"), t("os.sync", "Synchronization (semaphores, monitors)"),
    t("os.dead", "Deadlocks"), t("os.mem", "Memory management & virtual memory"), t("os.fs", "File systems & disk scheduling"),
  ] },
  { key: "dbms", name: "Databases", short: "DBMS", topics: [
    t("dbms.er", "ER model & relational model"), t("dbms.ra", "Relational algebra & calculus"), t("dbms.sql", "SQL"),
    t("dbms.norm", "Functional dependencies & normalization"), t("dbms.txn", "Transactions & concurrency control"), t("dbms.index", "File organization & indexing (B/B+ trees)"),
  ] },
  { key: "cn", name: "Computer Networks", short: "CN", topics: [
    t("cn.layers", "Layering: OSI & TCP/IP"), t("cn.dll", "Data link: flow & error control"), t("cn.mac", "MAC, Ethernet & LAN"),
    t("cn.ip", "IP addressing & subnetting"), t("cn.routing", "Routing (DV & LS)"), t("cn.tcp", "Transport: TCP, UDP & congestion control"),
    t("cn.app", "Application layer: DNS, HTTP, SMTP, FTP"), t("cn.sec", "Network security basics"),
  ] },
  { key: "ga", name: "General Aptitude", short: "GA", topics: [
    t("ga.verbal", "Verbal ability"), t("ga.numeric", "Numerical ability"), t("ga.reason", "Analytical & spatial reasoning"), t("ga.di", "Data interpretation"),
  ] },
];

export const SUBJECT_BY_KEY = new Map(SUBJECTS.map((s) => [s.key, s]));
export const TOPIC_BY_KEY = new Map(SUBJECTS.flatMap((s) => s.topics.map((x) => [x.key, { ...x, subject: s }] as const)));
export const ALL_TOPICS = SUBJECTS.flatMap((s) => s.topics);

/** NEW -> NOTES -> REV1 -> REV2 -> MASTERED */
export const STATUSES = ["NEW", "NOTES", "REV1", "REV2", "MASTERED"] as const;
export type Status = (typeof STATUSES)[number];
export const rankOf = (s: string) => Math.max(0, STATUSES.indexOf(s as Status));

/** How much of a topic's "readiness" each status is worth. */
export const READINESS: Record<Status, number> = { NEW: 0, NOTES: 0.25, REV1: 0.5, REV2: 0.75, MASTERED: 1 };

/** Compact "key:name" lines for the AI prompt so it can map "COA ka pipelining" to a real topic key. */
export const syllabusForPrompt = () => SUBJECTS.map((s) => `${s.key} (${s.name}): ${s.topics.map((x) => `${x.key}=${x.name}`).join("; ")}`).join("\n");

export const MISTAKE_TYPES = ["CONCEPT", "SILLY", "TIME", "GUESS"] as const;
export type MistakeType = (typeof MISTAKE_TYPES)[number];
/** Weak-topic weight per mistake type: concept gaps matter most, then guesses. */
export const MISTAKE_WEIGHT: Record<MistakeType, number> = { CONCEPT: 3, GUESS: 2, TIME: 1, SILLY: 1 };
