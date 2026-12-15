'use client';

import {
  useRef,
  useMemo,
  useState,
  useEffect,
  useContext,
  useCallback,
  createContext,
} from 'react';

import {
  AUDIO_CONSTRAINTS,
  resolveFacingMode,
  stopPeerConnection,
  requestCameraStream,
  createPeerConnection,
  type CameraFacingMode,
} from '@/components/chat/chat-call-webrtc';
import { getIceServers } from '@/services/chat';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { isMobileBrowser } from '@/lib/pwa/pwa-install';
import { ChatCallDialog } from '@/components/chat/chat-call-dialog';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

interface CallSignal {
  senderId: string;
  conversationId: string;
  candidate?: RTCIceCandidateInit;
  description?: RTCSessionDescriptionInit;
  kind: 'end' | 'offer' | 'answer' | 'ice-candidate';
  sender?: { id: string; fullName: null | string; username: null | string };
}

interface ChatCallContextValue {
  callActive: boolean;
  callConversationId: null | string;
  startCall: (conversationId: string, peerLabel: string) => Promise<void>;
}

const ChatCallContext = createContext<null | ChatCallContextValue>(null);

const displayPeer = (peer: CallSignal['sender']) => peer?.fullName || peer?.username || peer?.id;

const isCallRelatedException = (payload: unknown): boolean => {
  const message =
    typeof payload === 'string'
      ? payload
      : payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message?: unknown }).message ?? '')
        : '';
  return /call|video|ice|session description/i.test(message);
};

export function ChatCallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();

  const { socket, connected } = useChatSocket();

  const currentPermissions = useCurrentUserStore((state) => state.currentUser?.permissions);

  const callAttemptRef = useRef(0);
  const socketRef = useRef(socket);
  const callBusyRef = useRef(false);
  const remoteAudioMutedRef = useRef(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<null | RTCPeerConnection>(null);
  const localStreamRef = useRef<null | MediaStream>(null);
  const callConversationIdRef = useRef<null | string>(null);
  const remoteAudioStreamRef = useRef<null | MediaStream>(null);
  const remoteVideoStreamRef = useRef<null | MediaStream>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const [callError, setCallError] = useState('');
  const [callBusy, setCallBusy] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [callPeerLabel, setCallPeerLabel] = useState('');
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [audioTrackEnded, setAudioTrackEnded] = useState(false);
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [localStream, setLocalStream] = useState<null | MediaStream>(null);
  const [callConversationId, setCallConversationId] = useState<null | string>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('user');
  const [remoteAudioStream, setRemoteAudioStream] = useState<null | MediaStream>(null);
  const [remoteVideoStream, setRemoteVideoStream] = useState<null | MediaStream>(null);
  const [incomingOffer, setIncomingOffer] = useState<null | RTCSessionDescriptionInit>(null);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);
  useEffect(() => {
    callBusyRef.current = callBusy;
  }, [callBusy]);

  const finishCall = useCallback(
    (notifyPeer: boolean) => {
      callAttemptRef.current += 1;
      const conversationId = callConversationIdRef.current;
      if (notifyPeer && conversationId && socket) {
        socket.emit('call:signal', { kind: 'end', conversationId });
      }
      stopPeerConnection(peerRef.current);
      peerRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      remoteVideoStreamRef.current?.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
      remoteVideoStreamRef.current = null;
      remoteAudioStreamRef.current?.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
      remoteAudioStreamRef.current = null;
      [localVideoRef.current, remoteVideoRef.current, remoteAudioRef.current].forEach((el) => {
        if (!el) return;
        el.pause();
        el.srcObject = null;
        el.removeAttribute('src');
        el.load();
      });
      pendingCandidatesRef.current = [];
      remoteAudioMutedRef.current = false;
      setLocalStream(null);
      setRemoteVideoStream(null);
      setRemoteAudioStream(null);
      setCallActive(false);
      callBusyRef.current = false;
      setCallBusy(false);
      setMicMuted(false);
      setRemoteAudioMuted(false);
      setAudioTrackEnded(false);
      setHasMultipleCameras(false);
      setSwitchingCamera(false);
      setCameraFacingMode('user');
      setIncomingOffer(null);
      callConversationIdRef.current = null;
      setCallConversationId(null);
      setCallPeerLabel('');
      setCallError('');
      setCallDialogOpen(false);
    },
    [socket],
  );

  const text = t.chat;
  const permissions = currentPermissions ?? [];
  const canCall = hasPermission(permissions, 'chat', 'call');

  const showCallError = useCallback(
    (notifyPeer = false) => {
      finishCall(notifyPeer);
      setCallError(text.callError);
      setCallDialogOpen(true);
    },
    [finishCall, text.callError],
  );

  const flushPendingCandidates = async (peer: RTCPeerConnection) => {
    const candidates = pendingCandidatesRef.current.splice(0);
    await Promise.all(candidates.map((candidate) => peer.addIceCandidate(candidate)));
  };

  useEffect(() => {
    if (!socket || !canCall) return;
    const clearIncomingCallParam = () => {
      if (typeof window === 'undefined') return;
      const url = new URL(window.location.href);
      if (!url.searchParams.has('incomingCall')) return;
      url.searchParams.delete('incomingCall');
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
    };
    const syncPendingCall = () => {
      if (!socket.connected || callConversationIdRef.current) return;
      socket.emit('call:sync-pending');
      clearIncomingCallParam();
    };
    const onSignal = async (signal: CallSignal) => {
      if (signal.kind === 'offer' && signal.description) {
        const currentId = callConversationIdRef.current;
        if (currentId && currentId !== signal.conversationId) {
          socket.emit('call:signal', { kind: 'end', conversationId: signal.conversationId });
          return;
        }
        if (currentId === signal.conversationId && (peerRef.current || localStreamRef.current)) {
          finishCall(false);
        }
        callConversationIdRef.current = signal.conversationId;
        setCallConversationId(signal.conversationId);
        setCallPeerLabel(displayPeer(signal.sender) || text.otherParticipant);
        setIncomingOffer(signal.description);
        setCallError('');
        setCallDialogOpen(true);
        clearIncomingCallParam();
        return;
      }
      if (signal.conversationId !== callConversationIdRef.current) return;
      if (signal.kind === 'end') {
        finishCall(false);
      } else if (signal.kind === 'answer' && signal.description && peerRef.current) {
        try {
          await peerRef.current.setRemoteDescription(signal.description);
          await flushPendingCandidates(peerRef.current);
        } catch {
          showCallError();
        }
      } else if (signal.kind === 'ice-candidate' && signal.candidate) {
        if (peerRef.current?.remoteDescription) {
          void peerRef.current.addIceCandidate(signal.candidate).catch(showCallError);
        } else {
          pendingCandidatesRef.current.push(signal.candidate);
        }
      }
    };
    const onException = (payload: unknown) => {
      if (
        callConversationIdRef.current &&
        (callBusyRef.current || isCallRelatedException(payload))
      ) {
        showCallError();
      }
    };
    const onDisconnect = () => {
      if (callConversationIdRef.current) finishCall(false);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncPendingCall();
    };
    const onServiceWorkerMessage = (event: MessageEvent<{ type?: string }>) => {
      if (event.data?.type === 'MIMKAT_INCOMING_CALL_PUSH') syncPendingCall();
    };

    socket.on('call:signal', onSignal);
    socket.on('exception', onException);
    socket.on('disconnect', onDisconnect);
    if (connected) syncPendingCall();

    document.addEventListener('visibilitychange', onVisibilityChange);
    const serviceWorker =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
        : null;
    serviceWorker?.addEventListener('message', onServiceWorkerMessage);

    return () => {
      socket.off('call:signal', onSignal);
      socket.off('exception', onException);
      socket.off('disconnect', onDisconnect);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      serviceWorker?.removeEventListener('message', onServiceWorkerMessage);
    };
  }, [canCall, connected, finishCall, showCallError, socket, text.otherParticipant]);

  useEffect(() => {
    if (!localStream) return;
    let cancelled = false;
    const detectCameras = async () => {
      const mobileFallback =
        typeof navigator !== 'undefined' && isMobileBrowser(navigator.userAgent);
      try {
        if (!navigator.mediaDevices?.enumerateDevices) {
          if (!cancelled) setHasMultipleCameras(mobileFallback);
          return;
        }
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((device) => device.kind === 'videoinput');
        if (!cancelled) {
          setHasMultipleCameras(
            videoInputs.length > 1 || (videoInputs.length === 0 && mobileFallback),
          );
        }
      } catch {
        if (!cancelled) setHasMultipleCameras(mobileFallback);
      }
    };
    void detectCameras();
    return () => {
      cancelled = true;
    };
  }, [localStream]);

  useEffect(() => {
    if (!localStream) return;
    const audioTracks = localStream.getAudioTracks();
    const handleAudioEnded = () => {
      const hasLiveAudio = audioTracks.some((track) => track.readyState === 'live');
      if (!hasLiveAudio) setAudioTrackEnded(true);
    };
    audioTracks.forEach((track) => track.addEventListener('ended', handleAudioEnded));
    return () => {
      audioTracks.forEach((track) => track.removeEventListener('ended', handleAudioEnded));
    };
  }, [localStream]);

  const handleRemoteVideoStream = useCallback((stream: MediaStream) => {
    remoteVideoStreamRef.current = stream;
    setRemoteVideoStream(stream);
  }, []);

  const handleRemoteAudioStream = useCallback((stream: MediaStream) => {
    remoteAudioStreamRef.current = stream;
    setRemoteAudioStream(stream);
  }, []);

  const attemptRemotePlayback = useCallback(() => {
    const videoEl = remoteVideoRef.current;
    if (videoEl && videoEl.srcObject) {
      void videoEl.play().catch(() => undefined);
    }
    const audioEl = remoteAudioRef.current;
    if (!audioEl || !audioEl.srcObject) return;
    audioEl.muted = remoteAudioMutedRef.current;
    audioEl.volume = 1;
    void audioEl.play().catch(() => undefined);
  }, []);

  useEffect(() => {
    const videoEl = localVideoRef.current;
    if (!videoEl) return;
    if (videoEl.srcObject !== localStream) {
      videoEl.srcObject = localStream;
    }
    if (localStream) {
      void videoEl.play().catch(() => undefined);
    }
  }, [callActive, callBusy, callDialogOpen, incomingOffer, localStream]);

  useEffect(() => {
    localStream?.getAudioTracks().forEach((track) => {
      track.enabled = !micMuted;
    });
  }, [localStream, micMuted]);

  useEffect(() => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;
    if (videoEl.srcObject !== remoteVideoStream) {
      videoEl.srcObject = remoteVideoStream;
    }
    if (remoteVideoStream) {
      void videoEl.play().catch(() => undefined);
    }
  }, [callActive, callBusy, callDialogOpen, incomingOffer, remoteVideoStream]);

  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;
    if (!remoteAudioStream) {
      if (audioEl.srcObject) {
        audioEl.pause();
        audioEl.srcObject = null;
      }
      return;
    }
    if (audioEl.srcObject !== remoteAudioStream) {
      audioEl.removeAttribute('src');
      audioEl.srcObject = remoteAudioStream;
    }
    attemptRemotePlayback();
  }, [attemptRemotePlayback, remoteAudioStream]);

  useEffect(() => {
    remoteAudioMutedRef.current = remoteAudioMuted;
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;
    audioEl.muted = remoteAudioMuted;
    if (!remoteAudioMuted && remoteAudioStream) {
      attemptRemotePlayback();
    }
  }, [attemptRemotePlayback, remoteAudioMuted, remoteAudioStream]);

  useEffect(
    () => () => {
      callAttemptRef.current += 1;
      const conversationId = callConversationIdRef.current;
      if (conversationId && socketRef.current) {
        socketRef.current.emit('call:signal', { kind: 'end', conversationId });
      }
      stopPeerConnection(peerRef.current);
      peerRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      remoteVideoStreamRef.current?.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
      remoteAudioStreamRef.current?.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
    },
    [],
  );

  const prepareCallSession = useCallback(
    async (
      activeSocket: NonNullable<typeof socket>,
      conversationId: string,
      attemptId: number,
      acquiredStream: { current: null | MediaStream },
    ) => {
      const [{ iceServers }, stream] = await Promise.all([
        getIceServers(),
        navigator.mediaDevices
          .getUserMedia({
            audio: AUDIO_CONSTRAINTS,
            video: { facingMode: 'user' },
          })
          .then((mediaStream) => {
            acquiredStream.current = mediaStream;
            return mediaStream;
          }),
      ]);
      if (callAttemptRef.current !== attemptId) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      localStreamRef.current = stream;
      setAudioTrackEnded(false);
      setCameraFacingMode(resolveFacingMode(stream.getVideoTracks()[0], 'user'));
      setLocalStream(stream);
      const peer = createPeerConnection(
        activeSocket,
        conversationId,
        iceServers,
        handleRemoteVideoStream,
        handleRemoteAudioStream,
        attemptRemotePlayback,
        showCallError,
      );
      peerRef.current = peer;
      return { peer, stream };
    },
    [attemptRemotePlayback, handleRemoteAudioStream, handleRemoteVideoStream, showCallError],
  );

  const startCall = useCallback(
    async (conversationId: string, peerLabel: string) => {
      if (!canCall || !socket || callConversationIdRef.current || callBusyRef.current) return;
      const attemptId = ++callAttemptRef.current;
      callConversationIdRef.current = conversationId;
      callBusyRef.current = true;
      setCallConversationId(conversationId);
      setCallPeerLabel(peerLabel);
      setCallDialogOpen(true);
      setCallBusy(true);
      setCallError('');
      const acquiredStream: { current: null | MediaStream } = { current: null };
      try {
        const prepared = await prepareCallSession(
          socket,
          conversationId,
          attemptId,
          acquiredStream,
        );
        if (!prepared) return;
        const { peer, stream } = prepared;
        stream.getTracks().forEach((track) => peer.addTrack(track, stream));
        const offer = await peer.createOffer();
        if (callAttemptRef.current !== attemptId) return;
        await peer.setLocalDescription(offer);
        if (callAttemptRef.current !== attemptId) return;
        socket.emit('call:signal', {
          kind: 'offer',
          conversationId,
          description: { sdp: offer.sdp, type: offer.type },
        });
        setCallActive(true);
        callBusyRef.current = false;
        setCallBusy(false);
      } catch {
        acquiredStream.current?.getTracks().forEach((track) => track.stop());
        if (callAttemptRef.current === attemptId) showCallError();
      }
    },
    [canCall, socket, prepareCallSession, showCallError],
  );

  const answerCall = useCallback(async () => {
    if (!socket || !callConversationId || !incomingOffer || callBusyRef.current) return;
    const attemptId = ++callAttemptRef.current;
    callBusyRef.current = true;
    setCallBusy(true);
    setCallError('');
    const acquiredStream: { current: null | MediaStream } = { current: null };
    try {
      const prepared = await prepareCallSession(
        socket,
        callConversationId,
        attemptId,
        acquiredStream,
      );
      if (!prepared) return;
      const { peer, stream } = prepared;
      await peer.setRemoteDescription(incomingOffer);
      if (callAttemptRef.current !== attemptId) return;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      await flushPendingCandidates(peer);
      if (callAttemptRef.current !== attemptId) return;
      const answer = await peer.createAnswer();
      if (callAttemptRef.current !== attemptId) return;
      await peer.setLocalDescription(answer);
      if (callAttemptRef.current !== attemptId) return;
      socket.emit('call:signal', {
        kind: 'answer',
        conversationId: callConversationId,
        description: { sdp: answer.sdp, type: answer.type },
      });
      setIncomingOffer(null);
      setCallActive(true);
      callBusyRef.current = false;
      setCallBusy(false);
    } catch {
      acquiredStream.current?.getTracks().forEach((track) => track.stop());
      if (callAttemptRef.current === attemptId) showCallError(true);
    }
  }, [socket, callConversationId, incomingOffer, prepareCallSession, showCallError]);

  const switchCamera = useCallback(async () => {
    const currentStream = localStreamRef.current;
    if (!currentStream || switchingCamera || callBusy || !navigator.mediaDevices?.getUserMedia) {
      return;
    }

    const attemptId = callAttemptRef.current;
    const previousFacingMode = cameraFacingMode;
    const nextFacingMode: CameraFacingMode = previousFacingMode === 'user' ? 'environment' : 'user';
    const previousVideoTrack = currentStream.getVideoTracks()[0];
    const previousDeviceId = previousVideoTrack?.getSettings?.().deviceId;
    const audioTracks = currentStream.getAudioTracks();

    setSwitchingCamera(true);
    setCallError('');

    const applyVideoTrack = async (track: MediaStreamTrack, fallbackMode: CameraFacingMode) => {
      const videoSender = peerRef.current
        ?.getSenders()
        .find((sender) => sender.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(track);
      }
      const updatedStream = new MediaStream([...audioTracks, track]);
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
      setCameraFacingMode(resolveFacingMode(track, fallbackMode));
    };

    try {
      previousVideoTrack?.stop();
      const nextStream = await requestCameraStream(nextFacingMode, previousDeviceId);
      if (callAttemptRef.current !== attemptId) {
        nextStream.getTracks().forEach((track) => track.stop());
        return;
      }
      const newVideoTrack = nextStream.getVideoTracks()[0];
      if (!newVideoTrack) {
        nextStream.getTracks().forEach((track) => track.stop());
        throw new Error('No video track available');
      }
      await applyVideoTrack(newVideoTrack, nextFacingMode);
    } catch {
      if (callAttemptRef.current !== attemptId) return;
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: previousFacingMode },
        });
        if (callAttemptRef.current !== attemptId) {
          fallbackStream.getTracks().forEach((track) => track.stop());
          return;
        }
        const recoveredTrack = fallbackStream.getVideoTracks()[0];
        if (recoveredTrack) {
          await applyVideoTrack(recoveredTrack, previousFacingMode);
        }
      } catch {
        const audioOnlyStream = new MediaStream(audioTracks);
        localStreamRef.current = audioOnlyStream;
        setLocalStream(audioOnlyStream);
        setCallError(text.callError);
      }
    } finally {
      if (callAttemptRef.current === attemptId) {
        setSwitchingCamera(false);
      }
    }
  }, [callBusy, cameraFacingMode, switchingCamera, text.callError]);

  const toggleMic = useCallback(() => {
    setMicMuted((current) => !current);
  }, []);

  const toggleRemoteAudio = useCallback(() => {
    const next = !remoteAudioMutedRef.current;
    remoteAudioMutedRef.current = next;
    setRemoteAudioMuted(next);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = next;
      if (!next) {
        attemptRemotePlayback();
      }
    }
  }, [attemptRemotePlayback]);

  const isIncomingWaiting = Boolean(incomingOffer && !callBusy && !callActive && !localStream);
  const showCallVideos = Boolean(callActive || localStream || callBusy);
  const canSwitchCamera = Boolean(localStream && !callBusy && hasMultipleCameras);
  const hasLiveLocalAudio = Boolean(
    localStream?.getAudioTracks().some((track) => track.readyState === 'live'),
  );
  const showAudioControls = Boolean(
    localStream && !callBusy && hasLiveLocalAudio && !audioTrackEnded,
  );
  const peerDisplayName = callPeerLabel || text.otherParticipant;
  const contextValue = useMemo<ChatCallContextValue>(
    () => ({ startCall, callActive, callConversationId }),
    [callActive, callConversationId, startCall],
  );

  return (
    <ChatCallContext.Provider value={contextValue}>
      {children}
      <audio autoPlay playsInline className="hidden" ref={remoteAudioRef} />
      <ChatCallDialog
        callBusy={callBusy}
        micMuted={micMuted}
        callError={callError}
        open={callDialogOpen}
        onToggleMic={toggleMic}
        localVideoRef={localVideoRef}
        remoteVideoRef={remoteVideoRef}
        showCallVideos={showCallVideos}
        canSwitchCamera={canSwitchCamera}
        peerDisplayName={peerDisplayName}
        switchingCamera={switchingCamera}
        onAnswer={() => void answerCall()}
        onEndCall={() => finishCall(true)}
        remoteAudioMuted={remoteAudioMuted}
        isIncomingWaiting={isIncomingWaiting}
        showAudioControls={showAudioControls}
        onToggleRemoteAudio={toggleRemoteAudio}
        onSwitchCamera={() => void switchCamera()}
        onRemoteLoadedMetadata={attemptRemotePlayback}
        onOpenChange={(open) => {
          if (open) setCallDialogOpen(true);
          else finishCall(true);
        }}
      />
    </ChatCallContext.Provider>
  );
}

export function useChatCall() {
  const context = useContext(ChatCallContext);

  if (!context) throw new Error('useChatCall must be used within ChatCallProvider');
  return context;
}
