/**
 * The browser sends the conversation back each time, so it could invent things
 * the assistant "said". Each real reply is signed together with its question;
 * an assistant message without a valid signature is dropped.
 */
export const MAX_MESSAGES = 10;
const MAX_QUESTION = 1000;
const MAX_REPLY = 4000;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

async function hmacKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`help-chat-reply:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage]
  );
}

const payload = (question: string, reply: string) => new TextEncoder().encode(JSON.stringify([question, reply]));

export async function signReply(question: string, reply: string, secret: string): Promise<string> {
  const mac = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), payload(question, reply));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function isOurReply(question: string, reply: string, signature: unknown, secret: string): Promise<boolean> {
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const mac = Uint8Array.from(signature.match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), mac, payload(question, reply));
}

/** Keeps visitor questions, plus only those assistant replies this function wrote. */
export async function trustedHistory(raw: unknown[], secret: string): Promise<ChatMessage[]> {
  const kept: ChatMessage[] = [];
  for (const item of raw) {
    const m = item as { role?: unknown; content?: unknown; signature?: unknown } | null;
    if (typeof m?.content !== "string" || !m.content.trim()) continue;
    if (m.role === "user") {
      kept.push({ role: "user", content: m.content.slice(0, MAX_QUESTION) });
    } else if (m.role === "assistant" && m.content.length <= MAX_REPLY) {
      const question = kept[kept.length - 1];
      if (question?.role === "user" && (await isOurReply(question.content, m.content, m.signature, secret))) {
        kept.push({ role: "assistant", content: m.content });
      }
    }
  }
  return kept;
}
