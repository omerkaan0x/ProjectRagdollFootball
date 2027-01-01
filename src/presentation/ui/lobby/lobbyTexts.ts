import type { RefusalReason } from '../../../network/messages';
import type { RoomPhase } from '../../../room/RoomState';

const REFUSALS: Readonly<Record<RefusalReason, string>> = {
  full: 'Bu oda az önce doldu.',
  closed: 'Bu oda kapanmış.',
  kicked: 'Oda sahibi seni bu odadan çıkardı.',
  tooManyRooms: 'Şu an daha fazla oda açılamıyor. Açık bir odaya katıl ya da biraz sonra yeniden dene.',
  lost: 'Oda sahibiyle bağlantı koptu.',
  unreachable: 'Oda sahibinin bilgisayarına ulaşılamadı. Biraz sonra yeniden dene.',
  otherVersion: 'Bu oda oyunun başka bir sürümüyle kurulmuş. Hepiniz aynı sürümü açmalısınız.',
  offline: 'Steam oda açamadı. İnternet bağlantını kontrol edip yeniden dene.',
};

export const refusalText = (reason: RefusalReason): string => REFUSALS[reason];

export const phaseText = (phase: RoomPhase): string => (phase === 'playing' ? 'Maç sürüyor' : 'Bekliyor');

const ENDINGS: Readonly<Record<string, string>> = { a: 'ın', ı: 'ın', e: 'in', i: 'in', o: 'un', u: 'un', ö: 'ün', ü: 'ün' };

/** "Ali'nin odası", "Umut'un odası": the ending follows the last vowel. */
export const suggestedRoomName = (player: string): string => {
  const letters = [...player.toLocaleLowerCase('tr')];
  const ending = ENDINGS[letters.findLast((letter) => letter in ENDINGS) ?? 'i'];
  const link = letters.at(-1)! in ENDINGS ? 'n' : '';
  return `${player}'${link}${ending} odası`;
};
