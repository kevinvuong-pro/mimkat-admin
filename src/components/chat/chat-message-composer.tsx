'use client';

import { useState, type FormEvent } from 'react';
import { Send, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface ChatMessageComposerProps {
  sendLabel: string;
  isPending: boolean;
  placeholder: string;
  onSend: (content: string) => Promise<boolean>;
}

export function ChatMessageComposer({
  onSend,
  isPending,
  sendLabel,
  placeholder,
}: ChatMessageComposerProps) {
  const [messageText, setMessageText] = useState('');

  const submitCurrentMessage = async () => {
    const content = messageText.trim();
    if (!content || isPending) return;
    const sent = await onSend(content);
    if (sent) setMessageText('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await submitCurrentMessage();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface/60 flex shrink-0 items-end gap-2 border-t p-2.5 sm:p-3"
    >
      <Textarea
        rows={1}
        maxLength={4000}
        value={messageText}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setMessageText(event.target.value)}
        className="bg-background max-h-32 min-h-10 resize-none py-2.5 text-sm"
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            event.keyCode !== 229
          ) {
            event.preventDefault();
            void submitCurrentMessage();
          }
        }}
      />
      <Button
        size="icon"
        type="submit"
        aria-label={sendLabel}
        className="size-10 shrink-0"
        disabled={!messageText.trim() || isPending}
      >
        {isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
      </Button>
    </form>
  );
}
