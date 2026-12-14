'use client';

import {
  Mic,
  Video,
  MicOff,
  Volume2,
  VolumeX,
  PhoneOff,
  LoaderCircle,
  SwitchCamera,
} from 'lucide-react';
import type { RefObject } from 'react';

import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

interface ChatCallDialogProps {
  open: boolean;
  callBusy: boolean;
  callError: string;
  micMuted: boolean;
  onAnswer: () => void;
  onEndCall: () => void;
  onToggleMic: () => void;
  peerDisplayName: string;
  showCallVideos: boolean;
  canSwitchCamera: boolean;
  switchingCamera: boolean;
  remoteAudioMuted: boolean;
  isIncomingWaiting: boolean;
  onSwitchCamera: () => void;
  showAudioControls: boolean;
  onToggleRemoteAudio: () => void;
  onRemoteLoadedMetadata: () => void;
  onOpenChange: (open: boolean) => void;
  localVideoRef: RefObject<null | HTMLVideoElement>;
  remoteVideoRef: RefObject<null | HTMLVideoElement>;
}

export function ChatCallDialog({
  open,
  callBusy,
  micMuted,
  onAnswer,
  callError,
  onEndCall,
  onToggleMic,
  onOpenChange,
  localVideoRef,
  onSwitchCamera,
  remoteVideoRef,
  showCallVideos,
  canSwitchCamera,
  peerDisplayName,
  switchingCamera,
  remoteAudioMuted,
  isIncomingWaiting,
  showAudioControls,
  onToggleRemoteAudio,
  onRemoteLoadedMetadata,
}: ChatCallDialogProps) {
  const { t } = useI18n();

  const text = t.chat;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={showCallVideos ? 'sm:max-w-3xl' : 'sm:max-w-md'}>
        {isIncomingWaiting ? (
          <>
            <DialogHeader className="items-center text-center">
              <div className="bg-primary/10 text-primary mb-2 flex size-12 items-center justify-center rounded-full">
                <Video className="size-6" />
              </div>
              <DialogTitle>{text.incomingCall}</DialogTitle>
              <DialogDescription>
                {text.incomingCallFrom}{' '}
                <span className="text-foreground font-medium">{peerDisplayName}</span>
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 pt-2 sm:justify-center">
              <Button type="button" variant="outline" onClick={onEndCall}>
                <PhoneOff />
                {text.decline}
              </Button>
              <Button type="button" onClick={onAnswer} disabled={callBusy}>
                <Video />
                {text.answer}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{text.videoCall}</DialogTitle>
              {callError && (
                <DialogDescription className="text-destructive">{callError}</DialogDescription>
              )}
            </DialogHeader>
            {showCallVideos && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">{peerDisplayName}</p>
                  <video
                    muted
                    autoPlay
                    playsInline
                    ref={remoteVideoRef}
                    onLoadedMetadata={onRemoteLoadedMetadata}
                    className="bg-muted aspect-video w-full rounded-md object-cover"
                  />
                </div>
                <div className="flex flex-col space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">{text.you}</p>
                  <video
                    muted
                    autoPlay
                    playsInline
                    ref={localVideoRef}
                    className="bg-muted aspect-video w-full rounded-md object-cover"
                  />
                </div>
              </div>
            )}
            {callBusy && (
              <p className="text-muted-foreground flex items-center justify-center gap-2 text-sm">
                <LoaderCircle className="size-4 animate-spin" />
                {text.connectingCall}
              </p>
            )}
            {showCallVideos ? (
              <DialogFooter className="flex-row flex-wrap justify-center gap-2 sm:justify-end">
                {showAudioControls && (
                  <>
                    <Button
                      type="button"
                      onClick={onToggleMic}
                      aria-pressed={micMuted}
                      variant={micMuted ? 'secondary' : 'outline'}
                    >
                      {micMuted ? <MicOff /> : <Mic />}
                      {micMuted ? text.unmuteMic : text.muteMic}
                    </Button>
                    <Button
                      type="button"
                      onClick={onToggleRemoteAudio}
                      aria-pressed={remoteAudioMuted}
                      variant={remoteAudioMuted ? 'secondary' : 'outline'}
                    >
                      {remoteAudioMuted ? <VolumeX /> : <Volume2 />}
                      {remoteAudioMuted ? text.unmuteSpeaker : text.muteSpeaker}
                    </Button>
                  </>
                )}
                {canSwitchCamera && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onSwitchCamera}
                    disabled={switchingCamera}
                  >
                    {switchingCamera ? <LoaderCircle className="animate-spin" /> : <SwitchCamera />}
                    {text.switchCamera}
                  </Button>
                )}
                <Button type="button" onClick={onEndCall} variant="destructive">
                  <PhoneOff />
                  {text.endCall}
                </Button>
              </DialogFooter>
            ) : (
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {text.dismiss}
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
