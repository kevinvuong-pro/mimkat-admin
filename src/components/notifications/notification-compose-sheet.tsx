'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import { listUsers } from '@/services/rbac';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/providers/i18n-provider';
import { SearchInput } from '@/components/ui/search-input';
import { createNotification } from '@/services/notifications';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { toggleListItem, getUserInitials, DEFAULT_AVATAR_URL } from '@/lib/utils';

interface NotificationComposeSheetProps {
  open: boolean;
  canReadUsers: boolean;
  currentUserId?: string;
  onOpenChange: (open: boolean) => void;
}

export function NotificationComposeSheet({
  open,
  canReadUsers,
  onOpenChange,
  currentUserId,
}: NotificationComposeSheetProps) {
  const { t } = useI18n();

  const queryClient = useQueryClient();

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(open);

  const [url, setUrl] = useState('');
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [sendToAll, setSendToAll] = useState(true);
  const [type, setType] = useState('announcement');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const sendMutation = useMutation({
    onError: (error) => toast.error(error.message),
    mutationFn: createNotification,
    onSuccess: async (result) => {
      toast.success(t.notifications.savedForUsers.replace('{count}', String(result.created)));
      setSendToAll(true);
      setSelectedUserIds([]);
      setTitle('');
      setBody('');
      setUrl('');
      onOpenChange(false);

      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const effectiveSendToAll = !canReadUsers || sendToAll;

  const recipientsQuery = useQuery({
    enabled: open && !effectiveSendToAll && canReadUsers,
    queryKey: ['notifications', 'recipients', submittedSearch],
    queryFn: () => listUsers({ page: 1, limit: 100, isActive: true, search: submittedSearch }),
  });

  const toggleRecipient = (userId: string) => {
    if (!selectedUserIds.includes(userId) && selectedUserIds.length >= 500) {
      toast.error(t.notifications.maxRecipientsError);
      return;
    }

    setSelectedUserIds((selected) => toggleListItem(selected, userId));
  };

  const submitNotification = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!effectiveSendToAll && selectedUserIds.length === 0) return;
    sendMutation.mutate({
      body: body.trim(),
      type: type.trim(),
      title: title.trim(),
      sendToAll: effectiveSendToAll,
      userIds: effectiveSendToAll ? [] : selectedUserIds,
      ...(url.trim() && { url: url.trim() }),
    });
  };

  const recipientItems = recipientsQuery.data?.items.filter((user) => user.id !== currentUserId);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && sendMutation.isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="text-base">{t.notifications.sendTitle}</SheetTitle>
          <SheetDescription className="text-xs">{t.notifications.sendDescription}</SheetDescription>
        </SheetHeader>

        <form
          onSubmit={submitNotification}
          id="compose-notification-form"
          className="flex min-h-0 flex-1 flex-col"
        >
          <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="notification-recipient-search"
                    className="text-xs font-semibold tracking-wide uppercase"
                  >
                    {t.notifications.recipients}
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      disabled={!canReadUsers}
                      checked={effectiveSendToAll}
                      className="accent-primary size-4 rounded"
                      onChange={(event) => setSendToAll(event.target.checked)}
                    />
                    <span>{t.notifications.sendToAllLabel}</span>
                  </label>
                </div>

                {!canReadUsers && (
                  <p className="text-muted-foreground text-xs">
                    {t.notifications.readUsersRequired}
                  </p>
                )}

                {!effectiveSendToAll && canReadUsers && (
                  <div className="space-y-2">
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      enterKeyHint="search"
                      id="notification-recipient-search"
                      clearLabel={t.accessControl.clearSearch}
                      showClear={Boolean(search || submittedSearch)}
                      placeholder={t.notifications.searchPlaceholder}
                      onClear={() => {
                        setSearch('');
                        setSubmittedSearch('');
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== 'Enter') return;
                        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
                          return;
                        }
                        event.preventDefault();
                        setSubmittedSearch(search.trim());
                      }}
                    />
                    {recipientsQuery.isPending && (
                      <div className="space-y-2 rounded-lg border p-3">
                        <Skeleton className="h-7 w-full" />
                        <Skeleton className="h-7 w-full" />
                      </div>
                    )}
                    {recipientsQuery.isError && (
                      <div className="rounded-lg border p-3">
                        <p role="alert" className="text-destructive text-sm">
                          {recipientsQuery.error.message}
                        </p>
                      </div>
                    )}
                    {recipientItems &&
                      (recipientItems.length === 0 ? (
                        <div className="rounded-lg border p-4 text-center">
                          <p className="text-muted-foreground text-sm">
                            {t.notifications.noMatchingUsers}
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="max-h-66 divide-y overflow-y-auto rounded-lg border">
                            {recipientItems.map((user) => {
                              const checked = selectedUserIds.includes(user.id);
                              const displayName = user.fullName || user.username || user.email;
                              return (
                                <label
                                  key={user.id}
                                  className={`hover:bg-muted/60 flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                                    checked ? 'bg-primary/5' : ''
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleRecipient(user.id)}
                                    className="accent-primary size-4 shrink-0"
                                  />
                                  <Avatar className="size-6 shrink-0">
                                    <AvatarImage
                                      alt={displayName}
                                      src={user.avatar || DEFAULT_AVATAR_URL}
                                    />
                                    <AvatarFallback className="text-[10px]">
                                      {getUserInitials(displayName)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium">{displayName}</p>
                                    <p className="text-muted-foreground truncate text-xs">
                                      {user.email}
                                    </p>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                          {selectedUserIds.length > 0 && (
                            <p className="text-muted-foreground text-xs tabular-nums">
                              {t.notifications.selectedSummary.replace(
                                '{count}',
                                String(selectedUserIds.length),
                              )}
                            </p>
                          )}
                        </>
                      ))}
                  </div>
                )}
              </div>

              <div className="space-y-3.5">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {t.notifications.fieldTitle}
                  <Input
                    required
                    value={title}
                    maxLength={120}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
                    <span className="truncate">{t.notifications.fieldType}</span>
                    <Input
                      required
                      value={type}
                      maxLength={60}
                      pattern="[a-z0-9._\-]{1,60}"
                      className="font-mono md:text-sm"
                      onChange={(event) => setType(event.target.value)}
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
                    <span className="truncate">{t.notifications.fieldUrl}</span>
                    <Input
                      value={url}
                      maxLength={256}
                      placeholder="/home"
                      pattern="/($|[^/\\\s]\S*)"
                      onChange={(event) => setUrl(event.target.value)}
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {t.notifications.fieldMessage}
                  <Textarea
                    required
                    value={body}
                    maxLength={4000}
                    className="min-h-28"
                    onChange={(event) => setBody(event.target.value)}
                  />
                </label>
              </div>
            </div>
            <div aria-hidden="true" className={spacerClassName} style={{ height: spacerHeight }} />
          </div>

          <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={sendMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              {t.home.cancel}
            </Button>
            <Button
              size="sm"
              type="submit"
              disabled={
                sendMutation.isPending ||
                !title.trim() ||
                !type.trim() ||
                !body.trim() ||
                (!effectiveSendToAll && selectedUserIds.length === 0)
              }
            >
              {sendMutation.isPending ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              {effectiveSendToAll
                ? t.notifications.sendToAll
                : selectedUserIds.length
                  ? t.notifications.sendToSelected.replace(
                      '{count}',
                      String(selectedUserIds.length),
                    )
                  : t.notifications.sendNotification}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
