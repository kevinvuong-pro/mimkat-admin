'use client';

import { useSearchParams } from 'next/navigation';

import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { ChatWorkspace } from '@/components/chat/chat-workspace';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export default function MessagePage() {
  const { t } = useI18n();

  const searchParams = useSearchParams();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  if (!currentUser) return null;

  const permissions = currentUser.permissions ?? [];
  const canCall = hasPermission(permissions, 'chat', 'call');
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canSendMessages = hasPermission(permissions, 'chat', 'send');
  const canManageGroups = hasPermission(permissions, 'chat', 'manage_groups');

  if (!canReadChat) {
    return (
      <p role="alert" className="text-destructive">
        {t.chat.noPermission}
      </p>
    );
  }

  return (
    <ChatWorkspace
      canCall={canCall}
      currentUserId={currentUser.id}
      canManageGroups={canManageGroups}
      canSendMessages={canSendMessages}
      initialConversationId={searchParams.get('conversation') ?? undefined}
    />
  );
}
