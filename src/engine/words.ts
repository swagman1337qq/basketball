// Small pieces of writing that several texts share.

// "A, B and C".
export const list = (a: string[], and = ' and ') => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + and + a[a.length - 1]);

// A name that starts with a capital, inside a sentence: "torn ACL", "high ankle sprain". Initials and people's names keep
// theirs: "ACL surgery recovery", "Achilles soreness", "Jones fracture" (2026-12-27: injuries read "torn acl").
export const midSentence = (name: string) =>
  /^([A-Z]{2,}|Achilles|Lisfranc|Jones)\b/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
