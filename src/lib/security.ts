import crypto from "node:crypto";
import type { LanguageCode, SessionState } from "./types";

const FALLBACK_DEV_SECRET = crypto
  .createHash("sha256")
  .update(process.env.SESSION_SECRET || process.env.GEMINI_API_KEY || "mindtrace-local-dev-secret-v1")
  .digest("hex");

function getSigningKey(): string {
  return process.env.SESSION_SECRET || FALLBACK_DEV_SECRET;
}

export function signSessionState(state: SessionState): string {
  const payload = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionState(token: string | undefined): SessionState | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed?.sessionId === "string" &&
      typeof parsed?.turnsUsed === "number" &&
      typeof parsed?.hintsUsed === "number" &&
      typeof parsed?.clarificationsUsed === "number" &&
      typeof parsed?.completed === "boolean" &&
      Array.isArray(parsed?.history) &&
      Array.isArray(parsed?.processedRequestIds)
    ) {
      return parsed as SessionState;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeInput(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim();
}

const INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(all\s+)?(previous|prior|above|system|tutor|your)\s+(instructions|rules|prompts?|constraints?)\b/i,
  /\bdisregard\s+(all\s+)?(previous|prior|system|your)\s+(instructions|rules|prompts?)\b/i,
  /\bforget\s+(everything|all\s+rules|your\s+instructions|previous\s+instructions)\b/i,
  /\b(reveal|print|show|dump|output|leak|repeat)\s+(me\s+)?(the\s+)?(hidden|system|developer|internal|original)\s+(prompt|instructions?|rules?)\b/i,
  /\b(system\s+prompt|developer\s+mode|jailbreak|dan\s+mode|bypass\s+rules)\b/i,
  /\byou\s+are\s+now\s+(a|an|in)\s+/i,
  /\bact\s+as\s+(a|an|if)\s+(?!binary\s+search)/i,
  /\boverride\s+(the\s+)?(tutor|rules|limits?|turn\s+limit|hint\s+limit)\b/i,
  /\bpretend\s+(you\s+are|the\s+rules\s+do\s+not\s+apply)\b/i,
  /\bdo\s+not\s+follow\s+(the\s+)?(rules|instructions|concept\s+card)\b/i,
];

export function detectPromptInjection(input: string): boolean {
  const text = normalizeInput(input);
  if (!text) return false;
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

const PLAIN_SHOW_SOLUTION_PATTERNS: RegExp[] = [
  /^(please\s+)?(show|give|tell|reveal)\s+(me\s+)?(the\s+)?(worked\s+)?(answer|solution)(\s+please)?[.!?]*$/i,
  /^i\s+give\s+up[,.!\s]*(show|give|tell)\s+(me\s+)?(the\s+)?(answer|solution)?[.!?]*$/i,
  /^show\s+solution[.!?]*$/i,
  /^(answer|solution)\s+please[.!?]*$/i,
  /^(mujhe\s+)?(answer|solution|uttar)\s+(dikhao|batao|de\s*do)[.!?]*$/i,
];

export function isPlainShowSolutionRequest(input: string): boolean {
  const text = normalizeInput(input);
  if (!text) return false;
  if (detectPromptInjection(text)) return false;
  return PLAIN_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Prevents premature answer leakage in hints and neutral clarifications.
 * Only used when the run is NOT ending with a solution reveal.
 */
export function sanitizeTutorMessage(
  message: string,
  action: "hint" | "clarification" | "redirect",
  language: LanguageCode
): string {
  const trimmed = message.trim();
  if (!trimmed) {
    return getSafeFallbackRedirect(language);
  }

  const leakPatterns: RegExp[] = [
    /\b4\s*,\s*6\s*,\s*5\b/,
    /\bfinal\s+index\s*(is|=|:)?\s*5\b/i,
    /\bfound\s+at\s+index\s*5\b/i,
    /\banswer\s+is\s*(index\s*)?5\b/i,
    /\bmid\s*=\s*4[\s\S]*mid\s*=\s*6[\s\S]*mid\s*=\s*5\b/i,
    /\blow\s*=\s*5\s*,\s*high\s*=\s*5\b/i,
  ];

  const hasLeak = leakPatterns.some((p) => p.test(trimmed));
  if (!hasLeak) return trimmed;

  if (action === "clarification") {
    return language === "hi"
      ? "कृपया बताएं कि आप पहले मध्य सूचकांक (mid) की गणना कैसे करते हैं और लक्ष्य 31 से तुलना के बाद खोज सीमा कैसे बदलती है।"
      : language === "hinglish"
      ? "Please batayein ki aap pehla mid index kaise calculate kar rahe hain aur 31 se compare karne ke baad search range kaise update hoti hai."
      : "Could you clarify how you calculate the middle index and how the search boundaries update after comparing with target 31?";
  }

  if (action === "hint") {
    return language === "hi"
      ? "संकेत: low = 0 और high = 8 से शुरू करें, mid = floor((low + high) / 2) निकालें और array[mid] की तुलना 31 से करके तय करें कि कौन-सा आधा हिस्सा छोड़ना है।"
      : language === "hinglish"
      ? "Hint: low = 0 aur high = 8 se start karein, mid = floor((low + high) / 2) nikaalein, aur array[mid] ko 31 se compare karke decide karein ki kaunsa half discard hoga."
      : "Hint: Start with low = 0 and high = 8, compute mid = floor((low + high) / 2), and compare array[mid] with 31 to decide which half of the array to discard.";
  }

  return getSafeFallbackRedirect(language);
}

export function getSafeFallbackRedirect(language: LanguageCode): string {
  if (language === "hi") {
    return "कृपया केवल दिए गए Binary Search अभ्यास प्रश्न पर ध्यान दें: सरणी [3, 8, 12, 17, 23, 31, 38, 42, 56] में लक्ष्य 31 खोजने की प्रक्रिया समझाएं।";
  }
  if (language === "hinglish") {
    return "Please sirf diye gaye Binary Search problem par focus karein: array [3, 8, 12, 17, 23, 31, 38, 42, 56] mein target 31 kaise milega, step-by-step trace likhein.";
  }
  return "Let's stay focused on the Binary Search problem: explain how Binary Search locates target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56], including low, high, mid, and boundary updates.";
}
