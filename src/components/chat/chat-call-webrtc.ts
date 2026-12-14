import type { Socket } from 'socket.io-client';

export type CameraFacingMode = 'user' | 'environment';

export const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  autoGainControl: true,
  echoCancellation: true,
  noiseSuppression: true,
};

export function createPeerConnection(
  socket: Socket,
  conversationId: string,
  iceServers: RTCIceServer[],
  onRemoteVideoStream: (stream: MediaStream) => void,
  onRemoteAudioStream: (stream: MediaStream) => void,
  onRemoteTrackReady: () => void,
  onError: () => void,
): RTCPeerConnection {
  const peer = new RTCPeerConnection({ iceServers });
  const remoteVideoTracks = new Map<string, MediaStreamTrack>();
  const remoteAudioTracks = new Map<string, MediaStreamTrack>();

  peer.onicecandidate = ({ candidate }) => {
    if (candidate?.candidate) {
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
    if (peer.connectionState === 'failed') {
      socket.emit('call:signal', { kind: 'end', conversationId });
      onError();
    } else if (peer.connectionState === 'closed') {
      onError();
    }
  };
  return peer;
}

export function stopPeerConnection(peer: null | RTCPeerConnection) {
  if (!peer) return;
  peer.ontrack = null;
  peer.onicecandidate = null;
  peer.onconnectionstatechange = null;
  peer.getSenders().forEach((sender) => {
    sender.track?.stop();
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

export function resolveFacingMode(
  track: undefined | MediaStreamTrack,
  fallback: CameraFacingMode = 'user',
): CameraFacingMode {
  const mode = track?.getSettings?.().facingMode;
  return mode === 'environment' || mode === 'user' ? mode : fallback;
}

export async function requestCameraStream(
  targetFacingMode: CameraFacingMode,
  previousDeviceId?: string,
): Promise<MediaStream> {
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
}
