'use client';

import Link from 'next/link';
import type { ReactNode, RefObject } from 'react';
import { X, Users, UserPlus, LoaderCircle } from 'lucide-react';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DEFAULT_AVATAR_URL } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';
import type { ChatUser, ChatConversation } from '@/types';
import { displayUser } from '@/components/chat/chat-utils';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

interface ChatWorkspaceSheetsProps {
  groupTitle: string;
  currentUserId: string;
  canManageGroups: boolean;
  isCreatingGroup: boolean;
  isDeletingGroup: boolean;
  isRemovingMember: boolean;
  onCloseDialog: () => void;
  onRemoveGroup: () => void;
  onSubmitGroup: () => void;
  visibleMemberCount: number;
  selectedMembers: ChatUser[];
  deleteGroupDialogOpen: boolean;
  onClearSelectedMembers: () => void;
  membersDialogTab: 'add' | 'members';
  onManageMember: (member: ChatUser) => void;
  onToggleMember: (member: ChatUser) => void;
  activeConversation: null | ChatConversation;
  onGroupTitleChange: (value: string) => void;
  visibleMembers: ChatConversation['members'];
  membersRef: RefObject<null | HTMLDivElement>;
  renderConversationSearchResults: () => ReactNode;
  renderSearchInput: (placeholder: string) => ReactNode;
  onDeleteGroupDialogOpenChange: (open: boolean) => void;
  renderContactPicker: (mode: 'add' | 'group') => ReactNode;
  onMembersDialogTabChange: (tab: 'add' | 'members') => void;
  getConversationLabel: (conversation: ChatConversation) => string;
  activeDialog: null | 'members' | 'create-group' | 'find-conversations';
}

export function ChatWorkspaceSheets({
  groupTitle,
  membersRef,
  activeDialog,
  currentUserId,
  onCloseDialog,
  onRemoveGroup,
  onSubmitGroup,
  onManageMember,
  onToggleMember,
  visibleMembers,
  canManageGroups,
  isCreatingGroup,
  isDeletingGroup,
  selectedMembers,
  isRemovingMember,
  membersDialogTab,
  renderSearchInput,
  activeConversation,
  onGroupTitleChange,
  visibleMemberCount,
  renderContactPicker,
  getConversationLabel,
  deleteGroupDialogOpen,
  onClearSelectedMembers,
  onMembersDialogTabChange,
  onDeleteGroupDialogOpenChange,
  renderConversationSearchResults,
}: ChatWorkspaceSheetsProps) {
  const { t } = useI18n();

  const text = t.chat;

  const renderMembersList = () => (
    <div ref={membersRef} className="h-fit max-h-full overflow-y-auto rounded-md border">
      <div>
        {visibleMembers.map((member) => {
          const isSelf = member.userId === currentUserId;
          const profileHref = `/${encodeURIComponent(member.user.username || member.user.id)}`;
          return (
            <div
              key={member.userId}
              className="hover:bg-muted/50 flex items-center gap-2.5 border-b px-3 py-2 last:border-b-0"
            >
              <Link
                prefetch={false}
                href={profileHref}
                onClick={onCloseDialog}
                className="group flex min-w-0 flex-1 items-center gap-2.5"
              >
                <Avatar className="size-7 shrink-0">
                  <AvatarImage
                    alt={displayUser(member.user)}
                    src={member.user.avatar || DEFAULT_AVATAR_URL}
                  />
                  <AvatarFallback>
                    {member.user.fullName?.[0] || member.user.username?.[0] || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium underline-offset-4 group-hover:underline">
                      {displayUser(member.user)}
                    </span>
                    {isSelf && (
                      <Badge variant="secondary" className="h-4 shrink-0 px-1.5 text-[10px]">
                        {text.you}
                      </Badge>
                    )}
                  </div>
                  {member.user.fullName && member.user.username && (
                    <p className="text-muted-foreground truncate text-xs">
                      @{member.user.username}
                    </p>
                  )}
                </div>
              </Link>

              {canManageGroups && !isSelf && activeConversation?.createdById !== member.userId && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title={text.removeMember}
                  disabled={isRemovingMember}
                  aria-label={text.removeMember}
                  onClick={() => onManageMember(member.user)}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <X />
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {activeConversation && visibleMemberCount < activeConversation.members.length && (
        <div className="-mt-1 h-1" data-member-list-sentinel />
      )}

      {!visibleMembers.length && (
        <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
      )}
    </div>
  );

  return (
    <>
      <Sheet
        open={activeDialog === 'create-group'}
        onOpenChange={(open) => {
          if (!open && !isCreatingGroup) onCloseDialog();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">{text.createGroup}</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {text.createGroupDescription}
            </SheetDescription>
          </SheetHeader>

          <div className="shrink-0 space-y-3 border-b px-4 py-3 sm:px-6">
            <Input
              maxLength={100}
              value={groupTitle}
              aria-label={text.groupName}
              placeholder={text.groupName}
              onChange={(event) => onGroupTitleChange(event.target.value)}
            />
            {selectedMembers.length > 0 && (
              <div className="bg-muted/30 space-y-2 rounded-lg border p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground text-xs font-medium tabular-nums">
                    {t.accessControl.selectedOnly.replace(
                      '{count}',
                      String(selectedMembers.length),
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={onClearSelectedMembers}
                    className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                  >
                    {t.accessControl.clearAll}
                  </button>
                </div>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {selectedMembers.map((member) => (
                    <span
                      key={member.id}
                      className="bg-background inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-1 text-xs shadow-2xs"
                    >
                      <Avatar className="size-5 shrink-0">
                        <AvatarImage
                          alt={displayUser(member)}
                          src={member.avatar || DEFAULT_AVATAR_URL}
                        />
                        <AvatarFallback className="text-[10px]">
                          {member.fullName?.[0] || member.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="max-w-32 truncate font-medium">{displayUser(member)}</span>
                      <button
                        type="button"
                        onClick={() => onToggleMember(member)}
                        aria-label={`${text.removeMember} ${displayUser(member)}`}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-4 shrink-0 items-center justify-center rounded-full transition-colors"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {renderSearchInput(text.searchPeople)}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6">
            {renderContactPicker('group')}
          </div>

          <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={onCloseDialog}
              disabled={isCreatingGroup}
            >
              {text.cancel}
            </Button>
            <Button
              type="button"
              onClick={onSubmitGroup}
              disabled={!groupTitle.trim() || isCreatingGroup}
            >
              {isCreatingGroup && <LoaderCircle className="animate-spin" />}
              {text.createGroup}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={activeDialog === 'find-conversations'}
        onOpenChange={(open) => !open && onCloseDialog()}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">{text.findConversations}</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {text.searchConversations}
            </SheetDescription>
          </SheetHeader>
          <div className="shrink-0 border-b px-4 py-3 sm:px-6">
            {renderSearchInput(text.searchConversations)}
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6">
            {renderConversationSearchResults()}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        onOpenChange={(open) => !open && onCloseDialog()}
        open={activeDialog === 'members' && activeConversation?.type === 'GROUP'}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="truncate text-base">
              {activeConversation ? getConversationLabel(activeConversation) : text.members}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {`${activeConversation?.members.length ?? 0} ${text.members}`}
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6">
            {!canManageGroups ? (
              renderMembersList()
            ) : (
              <Tabs
                value={membersDialogTab}
                className="flex min-h-0 flex-1 flex-col gap-3"
                onValueChange={(value) => onMembersDialogTabChange(value as 'add' | 'members')}
              >
                <TabsList className="grid w-full shrink-0 grid-cols-2">
                  <TabsTrigger value="members">
                    <Users />
                    <span>{text.groupMembers}</span>
                  </TabsTrigger>
                  <TabsTrigger value="add">
                    <UserPlus />
                    <span>{text.addMember}</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent
                  value="members"
                  className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  {renderMembersList()}
                </TabsContent>

                <TabsContent
                  value="add"
                  className="mt-0 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
                >
                  <div className="shrink-0">{renderSearchInput(text.searchPeople)}</div>
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    {renderContactPicker('add')}
                  </div>
                </TabsContent>
              </Tabs>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteGroupDialogOpen} onOpenChange={onDeleteGroupDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">{text.deleteGroup}</AlertDialogTitle>
            <AlertDialogDescription>{text.confirmDeleteGroup}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingGroup}>{text.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeletingGroup}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                onRemoveGroup();
              }}
            >
              {isDeletingGroup && <LoaderCircle className="animate-spin" />}
              {text.deleteGroup}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
