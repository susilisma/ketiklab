export type Lang = "zh" | "id" | "en";
// the language a word's meaning is shown in, or "none" for typing practice without one
export type MeaningLang = Lang | "none";
export type WordCategory = "daily" | "business" | "indonesia" | "study";

export type Word = {
  en: string;
  id: string;
  zh: string;
  phonetic?: string;
  idSyllables?: string;
  pinyin?: string;
  examples: Partial<Record<Lang, string>>;
  category: WordCategory;
  level: "A1" | "A2" | "B1" | "B2";
  source: string;
};

export type DictEntry = {
  // trans is Chinese in the English and Indonesian lists and English in the Chinese ones; idtrans is
  // Indonesian; entrans is the English of the Indonesian list
  name: string; trans: string[]; idtrans?: string[]; entrans?: string[]; def?: string; usphone?: string;
  // not in the files: the headword before a rename, on a row read from a file older than it (App.tsx currentRows)
  was?: string;
};

export type DictInfo = {
  id: string;
  name: string;
  description: string;
  name_id?: string;
  name_en?: string;
  description_id?: string;
  description_en?: string;
  lang: Lang;
  length: number;
  file: string;
  // entries with a non-empty meaning per language: zh = Chinese trans (en-*, indonesian),
  // id = idtrans, en = English trans (zh-*) or entrans (indonesian), def = English definition
  coverage?: { zh: number; id: number; en: number; def: number };
};

export type PracticeItem = {
  key: string;
  text: string;
  sub: string;
  meaning: string;
  example?: string;
  voice: string;
  lang: Lang;
  dict?: string;
  dictId?: string;
  // every meaning the word has, keyed by the language it is written in (never item.lang);
  // absent on favourites saved before glosses existed
  glosses?: Partial<Record<Lang, string>>;
  def?: string;
  // a favourite only: when it was starred (ms), weighed against an unstar on another device
  // (cloud.ts FAV_OFF_KEY); absent on favourites saved before, which any unstar beats
  at?: number;
};

export type ReadingPiece = {
  id: string;
  lang: "en" | "id" | "zh";
  title: string;
  author: string;
  era: string;
  genre: string;
  lines: string[];
  note: string;
  // one translation per line into each of the two other languages, for the line the practice
  // view shows under the target; absent on a piece that has not been translated
  trans?: Partial<Record<Lang, string[]>>;
};
