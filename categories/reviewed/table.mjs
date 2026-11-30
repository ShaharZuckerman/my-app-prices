// The full review's answers (see README.md), for classify.mjs: a name's aisle as
// checked one by one, by its name (and whether it's sold by weight).
import { answers, plain, queue } from './common.mjs';

export function reviewedAisles() {
  let byName;
  try {
    const all = queue();
    byName = new Map();
    for (const [i, answer] of answers()) {
      if (!answer.aisle || !all[i]) continue;
      const weighted = all[i].name.startsWith('W ');
      byName.set(`${weighted ? 'W' : '-'}${plain(all[i].name.replace(/^W /, ''))}`, answer.aisle);
    }
  } catch {
    byName = new Map();
  }
  return (name, weighted) => byName.get(`${weighted ? 'W' : '-'}${plain(name)}`);
}
