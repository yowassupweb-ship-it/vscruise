/* Типы для core.mjs.

   Ядро намеренно написано на JS: его импортирует и Node-генератор, и
   браузер, а собирать TypeScript ради скрипта из systemd-таймера —
   лишняя ступень, на которой всё и ломается. Типы живут отдельным
   файлом, поэтому в приложении модуль остаётся строго типизированным. */

export declare const LS_FORMAT: 1;

export declare const HINT: {
  readonly CITY: 0;
  readonly SHIP: 1;
  readonly RIVER: 2;
  readonly POINT: 3;
};

export declare const HINT_LABEL: readonly string[];

export type LsHint = 0 | 1 | 2 | 3;

/** Подсказка на входе генератора. */
export type LsItem = {
  label: string;
  hint: LsHint;
  id?: string | number | null;
  rank?: number;
};

/** Индекс в том виде, в каком лежит на диске и едет в браузер.
    Параллельные массивы, а не массив объектов — см. комментарий в
    buildIndex о размере файла и числе аллокаций. */
export type LsIndex = {
  v: number;
  generated: string;
  total: number;
  price: { min: number; max: number } | null;
  labels: string[];
  hints: LsHint[];
  ids: Array<string | number>;
  ranks: number[];
  /** Начала слов, отсортированы, склеены через \n. */
  keys: string;
  /** Параллельно keys: номер подсказки, которой принадлежит ключ. */
  owners: number[];
};

export type LsSuggestion = {
  label: string;
  hint: string;
  id?: string;
  rank: number;
};

export type LsSearchOptions = {
  limit?: number;
  accept?: (id: string | undefined, hint: LsHint) => boolean;
};

export type LsSearcher = {
  search(query: string, opts?: LsSearchOptions): LsSuggestion[];
  readonly size: number;
  readonly keyCount: number;
  readonly generated: string;
};

export declare function buildIndex(
  items: LsItem[],
  meta?: { generated?: string; total?: number; price?: { min: number; max: number } | null }
): LsIndex;
export declare function createSearcher(index: LsIndex): LsSearcher;
