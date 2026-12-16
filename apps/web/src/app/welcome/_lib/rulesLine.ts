/**
 * The username rules' line cut at its last ` · `, which starts the tail; all
 * of it the tail without one. Kept whole (nowrap), the tail ("· 3 to 30")
 * takes the word before it along to the next line, never leaving its
 * separator alone at a line start. The step and its ghost cut it the same.
 */
export const rulesLine = (rules: string): readonly [string, string] => {
  const at = rules.lastIndexOf(' · ');
  return at === -1 ? ['', rules] : [rules.slice(0, at), rules.slice(at)];
};

/** The rules' type, beside Another one */
export const RULES_CLASS = 'text-caption text-pretty text-white/60';
