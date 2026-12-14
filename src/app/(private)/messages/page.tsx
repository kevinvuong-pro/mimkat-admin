'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, MessageCircle } from 'lucide-react';

import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { EmptyState } from '@/components/ui/state-display';
import { ChatWorkspace } from '@/components/chat/chat-workspace';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

function MessagePageContent() {
  const { t } = useI18n();

  const searchParams = useSearchParams();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  if (!currentUser) return null;

  const permissions = currentUser.permissions ?? [];
  const canCall = hasPermission(permissions, 'chat', 'call');
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const isSystemAdmin = hasPermission(permissions, '*', '*');
  const canSendMessages = hasPermission(permissions, 'chat', 'send');
  const canManageGroups = hasPermission(permissions, 'chat', 'manage_groups');

  if (!canReadChat) {
    return <EmptyState title={t.chat.noPermission} icon={<MessageCircle className="size-5" />} />;
  }

  return (
    <ChatWorkspace
      canCall={canCall}
      isSystemAdmin={isSystemAdmin}
      currentUserId={currentUser.id}
      canManageGroups={canManageGroups}
      canSendMessages={canSendMessages}
      initialConversationId={searchParams.get('conversation') ?? undefined}
    />
  );
}

export default function MessagePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <Loader2 className="text-muted-foreground size-6 animate-spin" />
        </div>
      }
    >
      <MessagePageContent />
    </Suspense>
  );
}
