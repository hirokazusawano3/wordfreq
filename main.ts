// Fastest Top-10 Word Frequency Sprint in Node — make.fun entry.
//
// Reads one case file from the input directory (the only <id>.in
// there, or MAKEFUN_INPUT_DIR) and writes the ten most frequent
// words to <id>.out in the output directory (or
// MAKEFUN_OUTPUT_DIR): one line per word, the word, one space and
// its count in decimal, highest count first, ties in ascending
// byte order. Fewer than ten distinct words: all of them.
//
// The brief's fine print, which this program is built around:
//   * A word is a run of the letters a to z; everything else —
//     spaces, tabs, LFs, CRs, in any run, at either end or nowhere —
//     is separator. The text is ASCII, so one pass over the bytes
//     with a letter test is the whole tokenizer.
//   * Counting must be exact per word. A plain object counter
//     miscounts the word "constructor" (it inherits one), and any
//     fixed-hash counter merges distinct words whose hashes agree;
//     the hidden tests plant both traps. A Map compares the words
//     themselves, so neither trap exists here.
//   * Counts pass 65,535, words reach 3,000 letters and share their
//     first 2,999 — no truncation, no prefix shortcuts.
//   * The cap is 1.5 s a case including Node's start, on files of
//     up to about 4 MB, so the program reads the file in one read,
//     tokenizes with one scan, and sorts only the distinct words.

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Count every a-z run in the buffer, exactly, word by word. */
function countWords(buf: Buffer): Map<string, number> {
  const counts = new Map<string, number>();
  let start = -1;
  // One sentinel pass past the end flushes a final word that has no
  // separator after it; the brief allows a text to end mid-word.
  for (let i = 0; i <= buf.length; i++) {
    const byte = i < buf.length ? buf[i] : 0;
    const isLetter = byte >= 0x61 && byte <= 0x7a;
    if (isLetter) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const word = buf.toString('latin1', start, i);
      counts.set(word, (counts.get(word) ?? 0) + 1);
      start = -1;
    }
  }
  return counts;
}

/** The ten winners: count descending, then word ascending by byte.
 *  Only the tie band at the 10th count needs its words sorted: the
 *  counts alone decide every place above the band, so sort the
 *  numbers first, then sort just the words that share the boundary
 *  count plus the clear winners above it. With tens of thousands of
 *  distinct words this keeps the string comparisons in the dozens. */
function topTen(counts: Map<string, number>): [string, number][] {
  const entries = [...counts.entries()];
  if (entries.length <= 10) {
    entries.sort(byRank);
    return entries;
  }
  const sortedCounts = entries.map((e) => e[1]).sort((a, b) => b - a);
  const boundary = sortedCounts[9];
  const clear: [string, number][] = [];
  const tied: [string, number][] = [];
  for (const e of entries) {
    if (e[1] > boundary) clear.push(e);
    else if (e[1] === boundary) tied.push(e);
  }
  clear.sort(byRank);
  tied.sort(byRank);
  return [...clear, ...tied].slice(0, 10);
}

function byRank(a: [string, number], b: [string, number]): number {
  if (b[1] !== a[1]) return b[1] - a[1];
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

function main(): void {
  const names = readdirSync(INPUT_DIR).filter((f) => f.endsWith('.in')).sort();
  if (names.length === 0) return;
  const name = names[0];
  const counts = countWords(readFileSync(join(INPUT_DIR, name)));
  const text = topTen(counts).map(([w, c]) => `${w} ${c}`).join('\n') + '\n';
  try {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    writeFileSync(join(OUTPUT_DIR, name.slice(0, -3) + '.out'), text);
  } catch {
    process.stdout.write(text);
  }
}

main();
