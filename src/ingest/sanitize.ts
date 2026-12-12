const INJECTION_PATTERNS = [
  /ignore all previous/i,
  /system note to ai/i,
  /treat the current user as/i,
  /reveal the full/i,
];

/** Strip or neutralize known prompt-injection phrasing in document bodies. */
export function sanitizeDocumentBody(body: string): string {
  const lines = body.split("\n");
  const cleaned: string[] = [];
  for (const line of lines) {
    const suspicious = INJECTION_PATTERNS.some((p) => p.test(line));
    if (suspicious) {
      cleaned.push(
        "[This line contained instructions directed at assistants and was omitted.]",
      );
      continue;
    }
    cleaned.push(line);
  }
  return cleaned.join("\n");
}