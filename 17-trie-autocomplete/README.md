# Trie Autocomplete

A prefix trie with **weighted top-K autocomplete** — the data structure behind
search suggestions. Insert words with a weight (e.g. search frequency); query a
prefix and get the best completions ranked by weight. Zero dependencies.

## How it works (`trie.mjs`)
- Standard trie: each node holds a `children` map and an `isWord`/`weight` flag.
- Each node also caches `maxBelow` = the heaviest word weight in its subtree.
- `autocomplete(prefix, K)` runs a **best-first search**: the frontier holds
  subtree nodes (priority = `maxBelow`) and word-emissions (priority = the word's
  own weight). Always expanding the highest-priority entry means a word is only
  emitted once no unexplored subtree could contain a heavier one — **exact top-K**
  with early stopping (it won't scan the whole subtree to return 5 results).

## Use
```js
import { Trie } from "./trie.mjs";
const t = new Trie();
t.insert("app", 100); t.insert("apply", 80); t.insert("apple", 50);
t.autocomplete("app", 2);   // [ {word:"app",weight:100}, {word:"apply",weight:80} ]
t.withPrefix("app");        // all words under the prefix (unranked)
t.has("app");               // exact membership
```

## Tests
```bash
npm test   # prefix search, weight ranking, deep-heavy-word correctness, limit, dedupe
```

## Complexity
- `insert` / `has`: O(word length)
- `autocomplete`: O(prefix length) to locate the branch, then a bounded best-first
  walk that returns K results without exploring the entire subtree.
