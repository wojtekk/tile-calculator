import type { Msg } from "./types";

/** Stable identity of a message (key + params), for dedupe and React keys. */
export const msgId = (m: Msg): string => m.key + JSON.stringify(m.params);

/** Drops repeated messages (same key and params), keeping the first occurrence. */
export function uniqueMsgs(msgs: Msg[]): Msg[] {
  const seen = new Set<string>();
  return msgs.filter(m => {
    const id = msgId(m);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
