/**
 * What this player has already seen of the Zombie Arena maze, kept in the browser. The generator (maze-realms.js,
 * maze-compose.js) prefers what is new, and opens up stranger things the more rooms somebody has been in, so the first
 * evening does not use up what there is to find. Nothing here leaves the browser.
 *
 * `level` grows quickly at first and then ever more slowly: about 2 after five minutes, 10 after an hour, 18 after five,
 * 28 after a month of evenings. A new maze reads it once, at its start: a maze must not change its mind half way.
 */
const KEY = "fpsMazeJournalV1";
/** Co-op players have different pasts but must walk the same maze: this is everybody's. */
export const SHARED_LORE = { level: 7, seen: {} };

export function createMazeJournal() {
  let book = { rooms: 0, seen: {} }, dirty = 0;
  try {
    const was = JSON.parse(localStorage.getItem(KEY) || "null");
    if (was && Number.isFinite(was.rooms) && was.seen && typeof was.seen === "object") {
      book.rooms = Math.max(0, was.rooms);
      for (const [k, n] of Object.entries(was.seen)) if (/^[a-z]:[\w -]{1,40}$/i.test(k) && Number.isFinite(n) && n > 0) book.seen[k] = n;
    }
  } catch (_) { /* no storage: it starts empty each time */ }
  function save() { if (!dirty) return; dirty = 0; try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (_) { /* full or switched off */ } }
  addEventListener("pagehide", save);
  return {
    /** Somebody has gone into a room. `marks`: the names of what it is made of (`mark` in maze-world.js). */
    visited(marks) {
      book.rooms++;
      for (const m of marks || []) book.seen[m] = Math.round(((book.seen[m] || 0) + (/^[fu]:/.test(m) ? .1 : 1)) * 100) / 100;   // a whole realm is one thing, in many rooms
      if (++dirty >= 12) save();
    },
    /** What a new maze should know. */
    lore() { return { level: Math.round(400 * Math.log2(1 + book.rooms / 150)) / 100, seen: { ...book.seen } }; },
    get rooms() { return book.rooms; }, save,
  };
}
