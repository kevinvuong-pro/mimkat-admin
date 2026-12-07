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
  Mic,
  Video,
  MicOff,
  Volume2,
  VolumeX,
  PhoneOff,
  LoaderCircle,
  SwitchCamera,
} from 'lucide-react';

import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getIceServers } from '@/services/chat';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { isStandalone, isMobileBrowser } from '@/lib/pwa/pwa-install';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

interface CallSignal {
  senderId: string;
  conversationId: string;
  candidate?: RTCIceCandidateInit;
  description?: RTCSessionDescriptionInit;
  kind: 'end' | 'offer' | 'answer' | 'ice-candidate';
  sender?: { id: string; fullName: string | null; username: string | null };
}

interface ChatCallContextValue {
  callActive: boolean;
  callConversationId: string | null;
  startCall: (conversationId: string, peerLabel: string) => Promise<void>;
}

const ChatCallContext = createContext<ChatCallContextValue | null>(null);

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  autoGainControl: true,
  echoCancellation: true,
  noiseSuppression: true,
};

type WebKitAudioSession = {
  type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
};

const setWebKitAudioSessionType = (type: WebKitAudioSession['type']) => {
  if (typeof navigator === 'undefined') return;
  const audioSession = (navigator as Navigator & { audioSession?: WebKitAudioSession })
    .audioSession;
  if (!audioSession) return;
  try {
    audioSession.type = type;
  } catch {
    // Ignore if audioSession type cannot be changed in this browser.
  }
};

function createPeerConnection(
  socket: NonNullable<ReturnType<typeof useChatSocket>['socket']>,
  conversationId: string,
  iceServers: RTCIceServer[],
  onRemoteVideoStream: (stream: MediaStream) => void,
  onRemoteAudioStream: (stream: MediaStream) => void,
  onRemoteTrackReady: () => void,
  onError: () => void,
) {
  const peer = new RTCPeerConnection({ iceServers });
  const remoteVideoTracks = new Map<string, MediaStreamTrack>();
  const remoteAudioTracks = new Map<string, MediaStreamTrack>();

  peer.onicecandidate = ({ candidate }) => {
    if (candidate) {
      socket.emit('call:signal', {
        conversationId,
        kind: 'ice-candidate',
        candidate: candidate.toJSON(),
      });
    }
  };
  peer.ontrack = (event) => {
    const incomingTracks = event.streams[0]?.getTracks().length
      ? event.streams[0].getTracks()
      : [event.track];
    let audioChanged = false;
    let videoChanged = false;

    for (const track of incomingTracks) {
      if (track.kind === 'audio') {
        for (const [id, existing] of remoteAudioTracks.entries()) {
          if (existing.readyState === 'ended') remoteAudioTracks.delete(id);
        }
        if (!remoteAudioTracks.has(track.id)) {
          remoteAudioTracks.set(track.id, track);
          audioChanged = true;
        }
      } else if (track.kind === 'video') {
        for (const [id, existing] of remoteVideoTracks.entries()) {
          if (existing.readyState === 'ended') remoteVideoTracks.delete(id);
        }
        if (!remoteVideoTracks.has(track.id)) {
          remoteVideoTracks.set(track.id, track);
          videoChanged = true;
        }
      }
      track.onunmute = () => {
        onRemoteTrackReady();
      };
    }

    if (videoChanged && remoteVideoTracks.size > 0) {
      onRemoteVideoStream(new MediaStream(Array.from(remoteVideoTracks.values())));
    }
    if (audioChanged && remoteAudioTracks.size > 0) {
      onRemoteAudioStream(new MediaStream(Array.from(remoteAudioTracks.values())));
    }
    onRemoteTrackReady();
  };
  peer.onconnectionstatechange = () => {
    if (peer.connectionState === 'failed') onError();
  };
  return peer;
}

const requestCallMediaStream = async (): Promise<MediaStream> => {
  setWebKitAudioSessionType('play-and-record');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: AUDIO_CONSTRAINTS,
    video: { facingMode: 'user' },
  });
  const deadAudioTracks = stream.getAudioTracks().filter((track) => track.readyState !== 'live');
  deadAudioTracks.forEach((track) => stream.removeTrack(track));
  const hasLiveAudio = stream.getAudioTracks().some((track) => track.readyState === 'live');
  if (!hasLiveAudio) {
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: AUDIO_CONSTRAINTS,
        video: false,
      });
      audioStream
        .getAudioTracks()
        .filter((track) => track.readyState === 'live')
        .forEach((track) => stream.addTrack(track));
    } catch {
      // Proceed with the existing stream if separate audio recovery fails.
    }
  }
  return stream;
};

type CameraFacingMode = 'user' | 'environment';

const resolveFacingMode = (
  track: MediaStreamTrack | undefined,
  fallback: CameraFacingMode = 'user',
): CameraFacingMode => {
  const mode = track?.getSettings?.().facingMode;
  return mode === 'environment' || mode === 'user' ? mode : fallback;
};

const requestCameraStream = async (
  targetFacingMode: CameraFacingMode,
  previousDeviceId?: string,
): Promise<MediaStream> => {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { exact: targetFacingMode } },
    });
  } catch {
    if (navigator.mediaDevices.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((device) => device.kind === 'videoinput');
      const nextDevice = videoInputs.find(
        (device) => device.deviceId && device.deviceId !== previousDeviceId,
      );
      if (nextDevice) {
        return navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { exact: nextDevice.deviceId } },
        });
      }
    }
    return navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: targetFacingMode },
    });
  }
};

const displayPeer = (peer: CallSignal['sender']) => peer?.fullName || peer?.username || peer?.id;

export function ChatCallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { socket, connected } = useChatSocket();
  const currentPermissions = useCurrentUserStore((state) => state.currentUser?.permissions);

  const callAttemptRef = useRef(0);
  const micMutedRef = useRef(false);
  const micRecoveryAttemptedRef = useRef(false);
  const remoteAudioMutedRef = useRef(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioStreamRef = useRef<MediaStream | null>(null);
  const callConversationIdRef = useRef<string | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const [audioKey, setAudioKey] = useState(0);

  const [callError, setCallError] = useState('');
  const [callBusy, setCallBusy] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [callPeerLabel, setCallPeerLabel] = useState('');
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [remoteAudioBlocked, setRemoteAudioBlocked] = useState(false);
  const [audioDebugInfo, setAudioDebugInfo] = useState('');
  const lastPlayErrorRef = useRef('');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [remoteAudioStream, setRemoteAudioStream] = useState<MediaStream | null>(null);
  const [callConversationId, setCallConversationId] = useState<string | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('user');
  const [incomingOffer, setIncomingOffer] = useState<RTCSessionDescriptionInit | null>(null);

  const text = t.chat;
  const permissions = currentPermissions ?? [];
  const canCall = hasPermission(permissions, 'chat', 'call');

  const finishCall = useCallback(
    (notifyPeer: boolean) => {
      callAttemptRef.current += 1;
      const conversationId = callConversationIdRef.current;
      const hadActiveMedia = Boolean(
        peerRef.current ||
        localStreamRef.current ||
        remoteVideoStreamRef.current ||
        remoteAudioStreamRef.current,
      );
      if (notifyPeer && conversationId && socket) {
        socket.emit('call:signal', { conversationId, kind: 'end' });
      }
      const peer = peerRef.current;
      peerRef.current = null;
      if (peer) {
        peer.ontrack = null;
        peer.onicecandidate = null;
        peer.onconnectionstatechange = null;
        peer.getSenders().forEach((sender) => {
          if (sender.track) {
            sender.track.onended = null;
            sender.track.onunmute = null;
            sender.track.stop();
          }
          try {
            peer.removeTrack(sender);
          } catch {
            // Ignore if the connection is already closed.
          }
        });
        peer.getReceivers().forEach((receiver) => {
          if (receiver.track) {
            receiver.track.onunmute = null;
            receiver.track.stop();
          }
        });
        peer.close();
      }
      localStreamRef.current?.getTracks().forEach((track) => {
        track.onended = null;
        track.onunmute = null;
        track.stop();
      });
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
      const mediaElements: Array<HTMLMediaElement | null> = [
        localVideoRef.current,
        remoteVideoRef.current,
        remoteAudioRef.current,
      ];
      mediaElements.forEach((el) => {
        if (!el) return;
        el.pause();
        el.srcObject = null;
        el.removeAttribute('src');
        el.load();
      });
      pendingCandidatesRef.current = [];
      setLocalStream(null);
      setRemoteVideoStream(null);
      setRemoteAudioStream(null);
      setAudioKey((current) => current + 1);
      setCallActive(false);
      setCallBusy(false);
      micMutedRef.current = false;
      micRecoveryAttemptedRef.current = false;
      remoteAudioMutedRef.current = false;
      setMicMuted(false);
      setRemoteAudioMuted(false);
      setRemoteAudioBlocked(false);
      setAudioDebugInfo('');
      lastPlayErrorRef.current = '';
      setHasMultipleCameras(false);
      setSwitchingCamera(false);
      setCameraFacingMode('user');
      setIncomingOffer(null);
      callConversationIdRef.current = null;
      setCallConversationId(null);
      setCallPeerLabel('');
      setCallError('');
      setCallDialogOpen(false);
      if (hadActiveMedia) {
        setWebKitAudioSessionType('auto');
      }
    },
    [socket],
  );

  const showCallError = useCallback(() => {
    finishCall(false);
    setCallError(text.callError);
    setCallDialogOpen(true);
  }, [finishCall, text.callError]);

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
          socket.emit('call:signal', { conversationId: signal.conversationId, kind: 'end' });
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
    const onException = () => {
      if (callConversationIdRef.current) showCallError();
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
    if (!localStream || !isStandalone()) return;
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

  const handleRemoteVideoStream = useCallback((stream: MediaStream) => {
    remoteVideoStreamRef.current = stream;
    setRemoteVideoStream(stream);
  }, []);

  const handleRemoteAudioStream = useCallback((stream: MediaStream) => {
    remoteAudioStreamRef.current = stream;
    setRemoteAudioStream(stream);
  }, []);

  const primeRemoteAudio = useCallback(() => {
    setWebKitAudioSessionType('play-and-record');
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
    const playPromise = audioEl.play();
    if (!playPromise) return;
    void playPromise
      .then(() => {
        lastPlayErrorRef.current = '';
        setRemoteAudioBlocked(false);
      })
      .catch((error: unknown) => {
        lastPlayErrorRef.current =
          error instanceof Error ? error.name || error.message : String(error);
        if (!remoteAudioMutedRef.current) {
          setRemoteAudioBlocked(true);
        }
      });
  }, []);

  const recoverMicrophoneTrack = useCallback(async (attemptId: number) => {
    if (
      callAttemptRef.current !== attemptId ||
      !peerRef.current ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: AUDIO_CONSTRAINTS,
        video: false,
      });
      const freshAudioTrack = audioStream.getAudioTracks()[0];
      if (!freshAudioTrack) {
        audioStream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (callAttemptRef.current !== attemptId || !peerRef.current) {
        freshAudioTrack.stop();
        return;
      }
      freshAudioTrack.enabled = !micMutedRef.current;
      const audioSender = peerRef.current
        .getSenders()
        .find((sender) => sender.track?.kind === 'audio');
      if (audioSender) {
        await audioSender.replaceTrack(freshAudioTrack);
      } else {
        peerRef.current.addTrack(freshAudioTrack, localStreamRef.current ?? audioStream);
      }
      const existingVideoTracks = localStreamRef.current?.getVideoTracks() ?? [];
      localStreamRef.current?.getAudioTracks().forEach((oldTrack) => {
        if (oldTrack.id !== freshAudioTrack.id) oldTrack.stop();
      });
      const updatedStream = new MediaStream([freshAudioTrack, ...existingVideoTracks]);
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
    } catch {
      // Ignore recovery errors if permission was revoked mid-call.
    }
  }, []);

  const attachAudioRecovery = useCallback(
    (stream: MediaStream, attemptId: number) => {
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0 || audioTracks.every((track) => track.readyState === 'ended')) {
        if (!micRecoveryAttemptedRef.current) {
          micRecoveryAttemptedRef.current = true;
          void recoverMicrophoneTrack(attemptId);
        }
        return;
      }
      audioTracks.forEach((track) => {
        track.enabled = !micMutedRef.current;
        track.onended = () => {
          if (
            callAttemptRef.current === attemptId &&
            peerRef.current &&
            !micRecoveryAttemptedRef.current
          ) {
            micRecoveryAttemptedRef.current = true;
            void recoverMicrophoneTrack(attemptId);
          }
        };
        if (track.muted && !micRecoveryAttemptedRef.current) {
          const mutedCheckTimer = window.setTimeout(() => {
            if (
              callAttemptRef.current === attemptId &&
              peerRef.current &&
              track.muted &&
              !micRecoveryAttemptedRef.current
            ) {
              micRecoveryAttemptedRef.current = true;
              void recoverMicrophoneTrack(attemptId);
            }
          }, 1500);
          track.onunmute = () => {
            window.clearTimeout(mutedCheckTimer);
          };
        }
      });
    },
    [recoverMicrophoneTrack],
  );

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
    micMutedRef.current = micMuted;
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
  useEffect(() => {
    if (!callActive) return;
    const onVisibilityReturn = () => {
      if (document.visibilityState !== 'visible') return;
      attemptRemotePlayback();
      const attemptId = callAttemptRef.current;
      const audioTracks = localStreamRef.current?.getAudioTracks() ?? [];
      if (audioTracks.length === 0 || audioTracks.every((track) => track.readyState === 'ended')) {
        void recoverMicrophoneTrack(attemptId);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityReturn);
    return () => document.removeEventListener('visibilitychange', onVisibilityReturn);
  }, [attemptRemotePlayback, callActive, recoverMicrophoneTrack]);
  useEffect(() => {
    if (!callActive) return;
    let disposed = false;
    const collectAudioDiagnostics = async () => {
      const peer = peerRef.current;
      const localAudio = localStreamRef.current?.getAudioTracks()[0];
      const remoteAudio = remoteAudioStreamRef.current?.getAudioTracks()[0];
      const audioEl = remoteAudioRef.current;

      const micStatus = localAudio
        ? `${localAudio.readyState}/m:${localAudio.muted ? 1 : 0}/e:${localAudio.enabled ? 1 : 0}`
        : 'none';
      const remStatus = remoteAudio
        ? `${remoteAudio.readyState}/m:${remoteAudio.muted ? 1 : 0}`
        : 'none';
      const spkStatus = audioEl
        ? `${audioEl.paused ? 'paused' : 'play'}/m:${audioEl.muted ? 1 : 0}/rs:${audioEl.readyState}${
            lastPlayErrorRef.current ? `/err:${lastPlayErrorRef.current}` : ''
          }`
        : 'no-el';

      let txBytes = 0;
      let txPkts = 0;
      let rxBytes = 0;
      let rxPkts = 0;
      let micLvl = '-';
      let rxLvl = '-';

      if (peer) {
        try {
          const stats = await peer.getStats();
          stats.forEach((report) => {
            const r = report as Record<string, unknown>;
            const kind = r.kind ?? r.mediaType;
            if (report.type === 'outbound-rtp' && kind === 'audio') {
              txBytes += Number(r.bytesSent ?? 0);
              txPkts += Number(r.packetsSent ?? 0);
            } else if (report.type === 'inbound-rtp' && kind === 'audio') {
              rxBytes += Number(r.bytesReceived ?? 0);
              rxPkts += Number(r.packetsReceived ?? 0);
              if (typeof r.audioLevel === 'number') rxLvl = r.audioLevel.toFixed(2);
            } else if (report.type === 'media-source' && kind === 'audio') {
              if (typeof r.audioLevel === 'number') micLvl = r.audioLevel.toFixed(2);
            }
          });
        } catch {
          // Ignore stats errors if peer closed mid-poll.
        }
      }

      if (disposed) return;
      const iceStatus = peer ? `${peer.iceConnectionState}/${peer.connectionState}` : 'no-peer';
      setAudioDebugInfo(
        `mic:${micStatus} lvl:${micLvl} | tx:${txBytes}B(${txPkts}) | rx:${rxBytes}B(${rxPkts}) lvl:${rxLvl} | rem:${remStatus} | spk:${spkStatus} | ice:${iceStatus}`,
      );
    };

    void collectAudioDiagnostics();
    const interval = window.setInterval(() => {
      void collectAudioDiagnostics();
    }, 1000);
    return () => {
      disposed = true;
      window.clearInterval(interval);
    };
  }, [callActive]);
  useEffect(
    () => () => {
      callAttemptRef.current += 1;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerRef.current?.close();
    },
    [],
  );

  const startCall = useCallback(
    async (conversationId: string, peerLabel: string) => {
      if (!canCall || !socket || callConversationIdRef.current || callBusy) return;
      const attemptId = ++callAttemptRef.current;
      micRecoveryAttemptedRef.current = false;
      primeRemoteAudio();
      callConversationIdRef.current = conversationId;
      setCallConversationId(conversationId);
      setCallPeerLabel(peerLabel);
      setCallDialogOpen(true);
      setCallBusy(true);
      setCallError('');
      const acquiredStream: { current: MediaStream | null } = { current: null };
      try {
        const [{ iceServers }, stream] = await Promise.all([
          getIceServers(),
          requestCallMediaStream().then((mediaStream) => {
            acquiredStream.current = mediaStream;
            return mediaStream;
          }),
        ]);
        if (callAttemptRef.current !== attemptId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStreamRef.current = stream;
        setCameraFacingMode(resolveFacingMode(stream.getVideoTracks()[0], 'user'));
        setLocalStream(stream);
        const peer = createPeerConnection(
          socket,
          conversationId,
          iceServers,
          handleRemoteVideoStream,
          handleRemoteAudioStream,
          attemptRemotePlayback,
          showCallError,
        );
        peerRef.current = peer;
        stream.getTracks().forEach((track) => peer.addTrack(track, stream));
        attachAudioRecovery(stream, attemptId);
        const offer = await peer.createOffer();
        if (callAttemptRef.current !== attemptId) return;
        await peer.setLocalDescription(offer);
        if (callAttemptRef.current !== attemptId) return;
        socket.emit('call:signal', {
          conversationId,
          kind: 'offer',
          description: { type: offer.type, sdp: offer.sdp },
        });
        setCallActive(true);
        setCallBusy(false);
      } catch {
        acquiredStream.current?.getTracks().forEach((track) => track.stop());
        if (callAttemptRef.current === attemptId) showCallError();
      }
    },
    [
      attachAudioRecovery,
      attemptRemotePlayback,
      canCall,
      handleRemoteAudioStream,
      handleRemoteVideoStream,
      primeRemoteAudio,
      socket,
      callBusy,
      showCallError,
    ],
  );

  const answerCall = async () => {
    if (!socket || !callConversationId || !incomingOffer || callBusy) return;
    const attemptId = ++callAttemptRef.current;
    micRecoveryAttemptedRef.current = false;
    primeRemoteAudio();
    setCallBusy(true);
    setCallError('');
    const acquiredStream: { current: MediaStream | null } = { current: null };
    try {
      const [{ iceServers }, stream] = await Promise.all([
        getIceServers(),
        requestCallMediaStream().then((mediaStream) => {
          acquiredStream.current = mediaStream;
          return mediaStream;
        }),
      ]);
      if (callAttemptRef.current !== attemptId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      localStreamRef.current = stream;
      setCameraFacingMode(resolveFacingMode(stream.getVideoTracks()[0], 'user'));
      setLocalStream(stream);
      const peer = createPeerConnection(
        socket,
        callConversationId,
        iceServers,
        handleRemoteVideoStream,
        handleRemoteAudioStream,
        attemptRemotePlayback,
        showCallError,
      );
      peerRef.current = peer;
      await peer.setRemoteDescription(incomingOffer);
      if (callAttemptRef.current !== attemptId) return;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      attachAudioRecovery(stream, attemptId);
      await flushPendingCandidates(peer);
      if (callAttemptRef.current !== attemptId) return;
      const answer = await peer.createAnswer();
      if (callAttemptRef.current !== attemptId) return;
      await peer.setLocalDescription(answer);
      if (callAttemptRef.current !== attemptId) return;
      socket.emit('call:signal', {
        conversationId: callConversationId,
        kind: 'answer',
        description: { type: answer.type, sdp: answer.sdp },
      });
      setIncomingOffer(null);
      setCallActive(true);
      setCallBusy(false);
    } catch {
      acquiredStream.current?.getTracks().forEach((track) => track.stop());
      if (callAttemptRef.current === attemptId) showCallError();
    }
  };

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
      const liveAudioTracks = audioTracks.filter((audioTrack) => audioTrack.readyState === 'live');
      const updatedStream = new MediaStream([...liveAudioTracks, track]);
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
      setCameraFacingMode(resolveFacingMode(track, fallbackMode));
      if (liveAudioTracks.length === 0) {
        void recoverMicrophoneTrack(attemptId);
      }
    };

    try {
      // Release the current camera before opening the other lens on mobile PWAs.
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
        setCallError(text.callError);
      }
    } finally {
      if (callAttemptRef.current === attemptId) {
        setSwitchingCamera(false);
      }
    }
  }, [callBusy, cameraFacingMode, recoverMicrophoneTrack, switchingCamera, text.callError]);

  const toggleMic = useCallback(() => {
    setMicMuted((current) => {
      const next = !current;
      micMutedRef.current = next;
      localStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  const toggleRemoteAudio = useCallback(() => {
    if (remoteAudioBlocked) {
      remoteAudioMutedRef.current = false;
      setRemoteAudioMuted(false);
      attemptRemotePlayback();
      return;
    }
    setRemoteAudioMuted((current) => {
      const next = !current;
      remoteAudioMutedRef.current = next;
      if (remoteAudioRef.current) {
        remoteAudioRef.current.muted = next;
        if (!next) {
          attemptRemotePlayback();
        }
      }
      return next;
    });
  }, [attemptRemotePlayback, remoteAudioBlocked]);

  const isIncomingWaiting = Boolean(incomingOffer && !callBusy && !callActive && !localStream);
  const showCallVideos = Boolean(callActive || localStream || callBusy);
  const canSwitchCamera = Boolean(localStream && !callBusy && hasMultipleCameras);
  const peerDisplayName = callPeerLabel || text.otherParticipant;
  const contextValue = useMemo<ChatCallContextValue>(
    () => ({ callActive, callConversationId, startCall }),
    [callActive, callConversationId, startCall],
  );

  return (
    <ChatCallContext.Provider value={contextValue}>
      {children}
      <audio key={audioKey} ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      <Dialog
        open={callDialogOpen}
        onOpenChange={(open) => {
          if (open) setCallDialogOpen(true);
          else finishCall(true);
        }}
      >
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
                <Button type="button" variant="outline" onClick={() => finishCall(true)}>
                  <PhoneOff />
                  {text.decline}
                </Button>
                <Button type="button" disabled={callBusy} onClick={() => void answerCall()}>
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
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedMetadata={attemptRemotePlayback}
                      className="bg-muted aspect-video w-full rounded-md object-cover"
                    />
                  </div>
                  <div className="flex flex-col space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">{text.you}</p>
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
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
              {audioDebugInfo && (
                <p className="bg-muted text-muted-foreground rounded px-2 py-1 font-mono text-[11px] break-all">
                  {audioDebugInfo}
                </p>
              )}
              {showCallVideos && (
                <DialogFooter className="flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={micMuted ? 'secondary' : 'outline'}
                    aria-pressed={micMuted}
                    disabled={!localStream || callBusy}
                    onClick={toggleMic}
                  >
                    {micMuted ? <MicOff /> : <Mic />}
                    {micMuted ? text.unmuteMic : text.muteMic}
                  </Button>
                  <Button
                    type="button"
                    variant={
                      remoteAudioBlocked ? 'default' : remoteAudioMuted ? 'secondary' : 'outline'
                    }
                    aria-pressed={remoteAudioMuted}
                    disabled={callBusy}
                    onClick={toggleRemoteAudio}
                  >
                    {remoteAudioMuted && !remoteAudioBlocked ? <VolumeX /> : <Volume2 />}
                    {remoteAudioBlocked
                      ? text.enableAudio
                      : remoteAudioMuted
                        ? text.unmuteSpeaker
                        : text.muteSpeaker}
                  </Button>
                  {canSwitchCamera && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={switchingCamera}
                      onClick={() => void switchCamera()}
                    >
                      {switchingCamera ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <SwitchCamera />
                      )}
                      {text.switchCamera}
                    </Button>
                  )}
                  <Button type="button" variant="destructive" onClick={() => finishCall(true)}>
                    <PhoneOff />
                    {text.endCall}
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </ChatCallContext.Provider>
  );
}

export function useChatCall() {
  const context = useContext(ChatCallContext);
  if (!context) throw new Error('useChatCall must be used within ChatCallProvider');
  return context;
}
