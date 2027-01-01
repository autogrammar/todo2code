import { pathAliases, symbolAliases } from '../core/target.js';
import type { IntentRecord } from '../core/types.js';
import { isFileAggregate } from './capability-evidence.js';
import type { RecordKeywords } from './linker-keywords.js';

function isModuleTopicSource(record: IntentRecord): boolean {
  return record.statement.kind === 'module_fact'
    || record.source.kind === 'nl'
    || record.source.kind === 'todo'
    || record.source.kind === 'document';
}

function indexTargetBuckets(buckets: Map<string, string[]>, record: IntentRecord): void {
  for (const ticket of record.statement.target.tickets) {
    addToBucket(buckets, `ticket:${ticket.toLowerCase()}`, record.id);
  }
  indexAliases(buckets, 'symbol', record.id, record.statement.target.symbols, symbolAliases);
  indexAliases(buckets, 'path', record.id, record.statement.target.paths, pathAliases);
}

function indexAliases(
  buckets: Map<string, string[]>,
  prefix: string,
  recordId: string,
  values: string[],
  aliases: (value: string) => string[],
): void {
  for (const value of values) {
    for (const alias of aliases(value)) addToBucket(buckets, `${prefix}:${alias}`, recordId);
  }
}

function indexKeywordBuckets(
  buckets: Map<string, string[]>,
  recordId: string,
  objectKeywords: Set<string> | undefined,
): void {
  for (const token of [...(objectKeywords ?? [])].slice(0, 5)) {
    addToBucket(buckets, `token:${token}`, recordId);
  }
}

function indexTopicBuckets(
  buckets: Map<string, string[]>,
  recordId: string,
  topics: Set<string> | undefined,
): void {
  for (const topic of [...(topics ?? [])].slice(0, 12)) {
    addToBucket(buckets, `topic:${topic}`, recordId);
  }
}

function addToBucket(buckets: Map<string, string[]>, key: string, recordId: string): void {
  const values = buckets.get(key);
  if (values) values.push(recordId);
  else buckets.set(key, [recordId]);
}

function isSuppressedConfigurationPair(
  bucketKey: string,
  leftId: string,
  rightId: string,
  configurationIds: Set<string>,
): boolean {
  if (bucketKey.startsWith('ticket:')) return false;
  return configurationIds.has(leftId) && configurationIds.has(rightId);
}

function isSuppressedAstPair(
  bucketKey: string,
  leftId: string,
  rightId: string,
  astIds: Set<string>,
  moduleAstIds: Set<string>,
  declarationAstIds: Set<string>,
): boolean {
  const leftAst = astIds.has(leftId);
  const rightAst = astIds.has(rightId);
  if (leftAst && rightAst) {
    return !bucketKey.startsWith('symbol:')
      || !declarationAstIds.has(leftId)
      || !declarationAstIds.has(rightId);
  }
  if (!bucketKey.startsWith('path:')) return false;
  const astId = leftAst ? leftId : rightAst ? rightId : null;
  return astId !== null && !moduleAstIds.has(astId);
}

interface BucketSuffix {
  key: string;
  ids: string[];
  start: number;
}

// Each membership refers to a shared array. Copying its suffix would still
// require space proportional to the number of possible pairs.
function indexByFirstId(buckets: Map<string, string[]>): Map<string, BucketSuffix[]> {
  const index = new Map<string, BucketSuffix[]>();
  for (const [key, values] of buckets) {
    const ids = [...new Set(values)].sort().slice(0, 300);
    for (let i = 0; i + 1 < ids.length; i++) {
      const id = ids[i];
      if (!id) continue;
      const suffix = { key, ids, start: i + 1 };
      const memberships = index.get(id);
      if (memberships) memberships.push(suffix);
      else index.set(id, [suffix]);
    }
  }
  return index;
}

function* pairsFromBuckets(
  index: Map<string, BucketSuffix[]>,
  astIds: Set<string>,
  moduleAstIds: Set<string>,
  declarationAstIds: Set<string>,
  configurationIds: Set<string>,
): IterableIterator<[string, string]> {
  // Valid record IDs are prefix-free. Sorting each dimension in turn keeps
  // the previous left|right order without allocating all composite keys.
  for (const [leftId, memberships] of [...index].sort(([a], [b]) => a.localeCompare(b))) {
    const neighbours = new Set<string>();
    for (const { key, ids, start } of memberships) {
      for (let i = start; i < ids.length; i++) {
        const rightId = ids[i];
        if (!rightId || neighbours.has(rightId)) continue;
        // Another bucket can allow a pair suppressed in this one.
        if (isSuppressedAstPair(key, leftId, rightId, astIds, moduleAstIds, declarationAstIds)) continue;
        if (isSuppressedConfigurationPair(key, leftId, rightId, configurationIds)) continue;
        neighbours.add(rightId);
      }
    }
    for (const rightId of [...neighbours].sort((a, b) => a.localeCompare(b))) {
      yield [leftId, rightId];
    }
  }
}

/** Iterate deduplicated candidate pairs one left-hand record at a time. */
export function collectCandidatePairs(
  records: IntentRecord[],
  keywordIndex: Map<string, RecordKeywords>,
): IterableIterator<[string, string]> {
  const buckets = new Map<string, string[]>();
  const astIds = new Set<string>();
  const moduleAstIds = new Set<string>();
  const declarationAstIds = new Set<string>();
  const configurationIds = new Set<string>();
  for (const record of records) {
    if (record.source.kind === 'ast') {
      astIds.add(record.id);
      if (isFileAggregate(record)) moduleAstIds.add(record.id);
      if (record.statement.action === 'declare' && record.statement.target.symbols.length > 0) {
        declarationAstIds.add(record.id);
      }
    }
    if (record.source.kind === 'system') configurationIds.add(record.id);
    indexTargetBuckets(buckets, record);
    indexKeywordBuckets(buckets, record.id, keywordIndex.get(record.id)?.object);
    if (isModuleTopicSource(record)) {
      indexTopicBuckets(buckets, record.id, keywordIndex.get(record.id)?.topics);
    }
  }
  return pairsFromBuckets(indexByFirstId(buckets), astIds, moduleAstIds, declarationAstIds, configurationIds);
}
