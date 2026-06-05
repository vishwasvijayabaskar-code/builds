// Prefix trie with weighted autocomplete. Insert words with a weight (e.g. search
// frequency); autocomplete(prefix) returns the top-N completions ranked by weight.
// Lookups are O(prefix length) to reach the branch, then a bounded walk of the
// subtree. Zero dependencies.

class TrieNode {
  constructor() {
    this.children = new Map();
    this.isWord = false;
    this.weight = 0;     // weight of the word ending here
    this.maxBelow = 0;   // best weight in this subtree (prunes the ranked walk)
  }
}

export class Trie {
  constructor() {
    this.root = new TrieNode();
    this.size = 0;
  }

  insert(word, weight = 1) {
    if (!word) return;
    let node = this.root;
    node.maxBelow = Math.max(node.maxBelow, weight);
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, new TrieNode());
      node = node.children.get(ch);
      node.maxBelow = Math.max(node.maxBelow, weight);
    }
    if (!node.isWord) this.size++;
    node.isWord = true;
    node.weight = Math.max(node.weight, weight);
  }

  has(word) {
    const n = this.#nodeAt(word);
    return !!n && n.isWord;
  }

  #nodeAt(prefix) {
    let node = this.root;
    for (const ch of prefix) {
      node = node.children.get(ch);
      if (!node) return null;
    }
    return node;
  }

  // All words sharing the prefix (unranked).
  withPrefix(prefix) {
    const start = this.#nodeAt(prefix);
    const out = [];
    if (!start) return out;
    const dfs = (node, acc) => {
      if (node.isWord) out.push(acc);
      for (const [ch, child] of node.children) dfs(child, acc + ch);
    };
    dfs(start, prefix);
    return out;
  }

  // Top-`limit` completions for `prefix`, ranked by weight (desc), then alpha.
  // Best-first search: the frontier holds subtree nodes (priority = maxBelow, the
  // heaviest word still reachable) and word-emissions (priority = the word's own
  // weight). Always popping the max-priority entry means a word is emitted only
  // once no unexplored subtree could contain a heavier one — exact top-K, early stop.
  autocomplete(prefix, limit = 5) {
    const start = this.#nodeAt(prefix);
    if (!start) return [];
    const frontier = [{ word: false, priority: start.maxBelow, node: start, acc: prefix }];
    const out = [];
    while (frontier.length && out.length < limit) {
      let bi = 0;
      for (let i = 1; i < frontier.length; i++) {
        if (frontier[i].priority > frontier[bi].priority) bi = i;
      }
      const e = frontier.splice(bi, 1)[0];
      if (e.word) { out.push({ word: e.acc, weight: e.priority }); continue; }
      const { node, acc } = e;
      if (node.isWord) frontier.push({ word: true, priority: node.weight, acc });
      for (const [ch, child] of node.children) {
        frontier.push({ word: false, priority: child.maxBelow, node: child, acc: acc + ch });
      }
    }
    // collected in weight-desc order; stabilize ties alphabetically within the set
    return out.sort((a, b) => b.weight - a.weight || a.word.localeCompare(b.word));
  }
}
