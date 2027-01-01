import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TF-IDF vectors compared with cosine similarity. Scores always fall between 0 and 1,
// which is what makes one fixed threshold possible (BM25 scores have no upper limit).

const KNOWLEDGE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../knowledge');

const STOPWORDS = new Set(
  `a an the and or but if so to of in on at by for from with as is are was were be been it its this that these those
  i me my we our us you your they them their he she do does did done can could should would will shall may might must
  what which who when where why how there here about into than then between not no any some all each every
  tell explain describe mean means meaning definition difference different please want need know say says give work works
  task tasks team have has had get make happen happens use one
  something someone anything anyone many much once count counts long just also only put
  policy policies rule rules guideline guidelines`.split(/\s+/),
);

// A very small stemmer: "deleted", "deletes" and "deleting" should match "delete".
function stem(word) {
  let s = word;
  if (s.length > 4) s = s.replace(/ies$/, 'y').replace(/uses$/, 'us').replace(/(ing|ion|ed)$/, '').replace(/([^sui])s$/, '$1');
  if (s.length > 4) s = s.replace(/e$/, '');
  return s.replace(/([b-df-hj-np-tv-z])\1$/, '$1');
}

export const tokenize = (text) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOPWORDS.has(w)).map(stem);

function loadDocuments(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((file) => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n');
    const [, header, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const field = (name) => header.match(new RegExp(`^${name}: (.+)$`, 'm'))[1].trim();
    return { id: field('id'), title: field('title'), text: body.trim() };
  });
}

const splitSentences = (text) => text.split(/(?<=[.!?])\s+/);

export function createRetriever({ threshold, dir = KNOWLEDGE_DIR }) {
  const documents = loadDocuments(dir);

  // Each sentence is indexed as its own passage, with the document title added for context.
  // Scoring whole documents buried short questions: one good sentence was averaged with six others.
  const passages = documents.flatMap((doc) =>
    splitSentences(doc.text).map((sentence) => ({ doc, tokens: tokenize(`${doc.title} ${sentence}`) })));

  const documentFrequency = new Map();
  for (const doc of documents) {
    for (const token of new Set(tokenize(`${doc.title} ${doc.text}`))) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  // A word found in no document gets the highest weight. That is deliberate: in "refund for a task",
  // "refund" is unknown, so it makes the query vector longer and pulls every score down.
  const idf = (token) => Math.log((documents.length + 1) / ((documentFrequency.get(token) || 0) + 1)) + 1;

  function toVector(tokens) {
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
    const weights = new Map([...counts].map(([token, n]) => [token, (1 + Math.log(n)) * idf(token)]));
    const length = Math.hypot(...weights.values()) || 1;
    return new Map([...weights].map(([token, w]) => [token, w / length]));
  }
  for (const passage of passages) passage.vector = toVector(passage.tokens);

  // Best passage score per document, before the threshold. Used by scripts/threshold.js.
  function score(query) {
    const queryVector = toVector(tokenize(query));
    const best = new Map(documents.map((doc) => [doc, 0]));
    for (const { doc, vector } of passages) {
      let sum = 0;
      for (const [token, weight] of queryVector) sum += weight * (vector.get(token) || 0);
      if (sum > best.get(doc)) best.set(doc, sum);
    }
    return [...best]
      .map(([doc, value]) => ({ id: doc.id, title: doc.title, text: doc.text, score: Number(value.toFixed(3)) }))
      .sort((x, y) => y.score - x.score);
  }

  return {
    threshold,
    score,
    // Two filters: an absolute threshold, then a relative one that drops documents scoring
    // under 60% of the best match, so weak extras never reach the LLM.
    search(query, limit = 2) {
      const ranked = score(query);
      const best = ranked[0]?.score || 0;
      const hits = ranked
        .filter((d) => d.score >= threshold && d.score >= best * 0.6)
        .slice(0, limit)
        .map((d) => ({ ...d, snippet: pickSentences(query, d.text) }));
      return { hits, topScore: best };
    },
  };
}

// The sentences that best match the question, kept in their original order.
export function pickSentences(query, text, limit = 2) {
  const wanted = new Set(tokenize(query));
  const sentences = splitSentences(text);
  const ranked = sentences
    .map((sentence, index) => {
      const tokens = tokenize(sentence);
      const overlap = new Set(tokens.filter((t) => wanted.has(t))).size;
      // "Medium priority means ..." opens with a word from the question, so it probably defines it.
      const opensWithMatch = wanted.has(tokenize(sentence.split(' ')[0])[0]) ? 1 : 0;
      return { sentence, index, score: overlap / Math.sqrt(tokens.length || 1) + opensWithMatch };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit);
  if (!ranked.length) return sentences[0];
  return ranked.sort((a, b) => a.index - b.index).map((s) => s.sentence).join(' ');
}
