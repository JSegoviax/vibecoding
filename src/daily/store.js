// Saves on the player's own device. If the browser refuses, play carries on unsaved.
const PREFIX = 'boredknightly:';
export function makeStore(backend) {
  const memory = new Map();
  let saved = true;
  let box = backend;
  if (box === undefined) { try { box = globalThis.localStorage; } catch { box = null; } }
  return {
    get works() { return saved && !!box; },
    read(name, fallback) {
      try {
        const raw = box ? box.getItem(PREFIX + name) : null;
        if (raw !== null && raw !== undefined) return JSON.parse(raw);
      } catch { /* unreadable: fall through */ }
      return memory.has(name) ? structuredClone(memory.get(name)) : fallback;
    },
    write(name, value) {
      memory.set(name, structuredClone(value));
      try { if (box) box.setItem(PREFIX + name, JSON.stringify(value)); else saved = false; } catch { saved = false; }
    },
  };
}
