export function buildQueryString(
  params: Record<string, string | string[] | undefined> | undefined
): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      search.set(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((v) => search.append(key, v));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
