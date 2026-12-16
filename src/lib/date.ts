/** IST calendar day, represented as UTC-midnight Date (matches "YYYY-MM-DD" parsing). */
export const istDay = (offset = 0) => {
  const n = new Date(Date.now() + 19_800_000);
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + offset));
};
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
