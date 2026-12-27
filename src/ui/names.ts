import type { RunKind } from '../app/store';
import type { Mode } from '../core/game';
import type { LevelId } from '../core/levels';
import type { ShapeId } from '../core/topology';
import { lang, t, type Key } from '../i18n';

/** "Medium sphere, defuse". Languages order and inflect this differently, so they get every part. */
export function blockName(level: string, shape: ShapeId, mode: Mode | string) {
  const s = t(shape);
  return t(mode === 'sweep' ? 'boardDefuse' : 'boardName', { level, lev: level.toLocaleLowerCase(lang.value), shape: s, low: s.toLocaleLowerCase(lang.value) });
}
/** The name of a block set up by the player, from the key its stats are kept under. */
export function keyName(key: string) {
  const [level, shape, ...rest] = key.split(' ') as [LevelId | 'custom', ShapeId, ...string[]];
  const strict = rest.at(-1) === 'strict' && !!rest.pop();
  const name = blockName(level === 'custom' ? (rest[0] ?? '').replaceAll('x', '×') : t(level), shape, rest.at(-1) ?? 'classic');
  return strict ? t('strictName', { name }) : name;
}
export const missionName = (id: number) => t(`m${id}` as Key);

export function describe(r: RunKind): string {
  switch (r.kind) {
    case 'free': return keyName(r.key);
    case 'daily': return t('daily');
    case 'mission': return `${r.id}. ${missionName(r.id)}`;
    case 'challenge': return t('challengeRun');
    case 'race': return t('race');
    case 'tutorial': return t('firstLesson');
  }
}
