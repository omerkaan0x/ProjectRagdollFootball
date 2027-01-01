import type { DesktopBridge } from '../../../shared/DesktopBridge';
import { createButton } from '../createButton';
import type { Invitation } from '../room/Invitation';
import { FriendsDialog } from './FriendsDialog';

/** Opens the list of friends, each with a button to invite them. */
export const createFriendInvitation = (
  container: HTMLElement,
  friends: Pick<DesktopBridge, 'onlineFriends' | 'invite'>,
): Invitation => {
  const dialog = new FriendsDialog(container, friends);
  return {
    element: createButton('room-button', 'Arkadaş davet et', () => void dialog.open()),
    close: () => dialog.close(),
  };
};
