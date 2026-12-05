'use client';

import { useSearchParams } from 'next/navigation';
import { ChatWorkspace } from '@/components/chat/chat-workspace';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export default function MessagePage() {
  const searchParams = useSearchParams();
  const currentUser = useCurrentUserStore((state) => state.currentUser);
  if (!currentUser) return null;

  const canManageGroups = currentUser.roles.some(({ name }) =>
    ['admin', 'system-admin'].includes(name),
  );

  return (
    <ChatWorkspace
      currentUserId={currentUser.id}
      canManageGroups={canManageGroups}
      initialConversationId={searchParams.get('conversation') ?? undefined}
    />
  );
}
