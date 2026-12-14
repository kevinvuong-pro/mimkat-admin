'use client';

import { Send, LoaderCircle } from 'lucide-react';
import { useRef, useState, type FormEvent, useLayoutEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const MAX_COMPOSER_ROWS = 5;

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

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = 'auto';
    const styles = getComputedStyle(el);
    const lineHeight = parseFloat(styles.lineHeight) || 20;
    const verticalPadding =
      (parseFloat(styles.paddingTop) || 0) +
      (parseFloat(styles.paddingBottom) || 0) +
      (parseFloat(styles.borderTopWidth) || 0) +
      (parseFloat(styles.borderBottomWidth) || 0);
    const maxHeight = lineHeight * MAX_COMPOSER_ROWS + verticalPadding;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);

    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [messageText]);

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
        ref={textareaRef}
        value={messageText}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setMessageText(event.target.value)}
        className="bg-background min-h-10 resize-none py-2.5 text-sm leading-5"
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
