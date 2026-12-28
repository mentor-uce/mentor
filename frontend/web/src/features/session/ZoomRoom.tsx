import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui';

/** Subset of the `@zoom/videosdk` module the room uses; loaded lazily because the SDK is large. */
export type ZoomSdkModule = typeof import('@zoom/videosdk');
export type ZoomSdkLoader = () => Promise<ZoomSdkModule>;

type ZoomClient = ReturnType<ZoomSdkModule['default']['createClient']>;

const loadZoomSdk: ZoomSdkLoader = () => import('@zoom/videosdk');

export interface ZoomRoomProps {
  /** `sessionName` of `GET /bookings/{id}/video-room` (the Zoom session topic). */
  readonly sessionName: string;
  /** Short-lived Video SDK JWT of `GET /bookings/{id}/video-room`; it never goes into a URL. */
  readonly accessToken: string;
  /** Name shown to the other participant. */
  readonly userName: string;
  /** Called after the user leaves or the session is closed. */
  readonly onLeave: () => void;
  /** Injectable SDK loader (tests). */
  readonly loadSdk?: ZoomSdkLoader;
}

type Phase = 'connecting' | 'connected' | 'closed' | 'failed';

function failureMessage(error: unknown): string {
  const reason =
    typeof error === 'object' && error !== null && 'reason' in error
      ? String((error as { reason: unknown }).reason)
      : '';
  if (reason.includes('invalid') || reason.includes('signature')) {
    return 'Tu acceso a la sala no es válido o expiró. Vuelve a intentarlo.';
  }
  return 'No pudimos conectarte a la sala de video. Revisa tu conexión e inténtalo de nuevo.';
}

/**
 * Joins a Zoom Video SDK session (`client.join(sessionName, accessToken, userName)`, MEN-227)
 * and renders the participants' video. Camera and microphone start right after joining; if the
 * browser denies them the user stays in the session and can retry from the controls.
 */
export const ZoomRoom: React.FC<ZoomRoomProps> = ({
  sessionName,
  accessToken,
  userName,
  onLeave,
  loadSdk = loadZoomSdk,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<ZoomClient | null>(null);
  const sdkRef = useRef<ZoomSdkModule | null>(null);
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;

  const [phase, setPhase] = useState<Phase>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);

  const attach = useCallback(async (userId: number) => {
    const client = clientRef.current;
    const sdk = sdkRef.current;
    const host = containerRef.current;
    if (!client || !sdk || !host) return;
    const element = await client.getMediaStream().attachVideo(userId, sdk.VideoQuality.Video_360P);
    if (element && typeof element === 'object' && 'nodeType' in element) host.appendChild(element);
  }, []);

  const detach = useCallback(async (userId: number) => {
    const client = clientRef.current;
    if (!client) return;
    const result = await client.getMediaStream().detachVideo(userId);
    for (const element of Array.isArray(result) ? result : [result]) {
      if (element && typeof element === 'object' && 'remove' in element) element.remove();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let joined = false;
    let client: ZoomClient | null = null;

    const onPeerVideo = (payload: { action: 'Start' | 'Stop'; userId: number }) => {
      void (payload.action === 'Start' ? attach(payload.userId) : detach(payload.userId));
    };
    const onConnection = (payload: { state: string }) => {
      if (payload.state === 'Closed') setPhase('closed');
      else if (payload.state === 'Connected') setPhase('connected');
    };

    void (async () => {
      try {
        const sdk = await loadSdk();
        if (cancelled) return;
        sdkRef.current = sdk;
        client = sdk.default.createClient();
        clientRef.current = client;
        await client.init('en-US', 'Global', { patchJsMedia: true });
        client.on('peer-video-state-change', onPeerVideo);
        client.on('connection-change', onConnection);
        await client.join(sessionName, accessToken, userName);
        joined = true;
        if (cancelled) {
          void client.leave();
          return;
        }
        setPhase('connected');

        const stream = client.getMediaStream();
        const self = client.getCurrentUserInfo();
        const problems: string[] = [];
        try {
          await stream.startAudio();
          setMicOn(true);
        } catch {
          problems.push('el micrófono');
        }
        try {
          await stream.startVideo();
          setCameraOn(true);
          await attach(self.userId);
        } catch {
          problems.push('la cámara');
        }
        if (problems.length > 0) {
          setNotice(
            `No pudimos activar ${problems.join(' ni ')}. Revisa los permisos del navegador y vuelve a intentarlo desde los controles.`,
          );
        }
        for (const user of client.getAllUser()) {
          if (user.userId !== self.userId && user.bVideoOn) await attach(user.userId);
        }
      } catch (caught) {
        if (cancelled) return;
        setError(failureMessage(caught));
        setPhase('failed');
      }
    })();

    return () => {
      cancelled = true;
      if (client) {
        client.off('peer-video-state-change', onPeerVideo);
        client.off('connection-change', onConnection);
        if (joined) void client.leave();
      }
      clientRef.current = null;
    };
  }, [sessionName, accessToken, userName, loadSdk, attach, detach]);

  const toggleMic = async () => {
    const stream = clientRef.current?.getMediaStream();
    if (!stream) return;
    try {
      if (!micOn) await stream.startAudio();
      else await stream.muteAudio();
      setMicOn(!micOn);
    } catch {
      setNotice('No pudimos cambiar el micrófono. Revisa los permisos del navegador.');
    }
  };

  const toggleCamera = async () => {
    const client = clientRef.current;
    if (!client) return;
    const stream = client.getMediaStream();
    try {
      if (cameraOn) {
        await stream.stopVideo();
        await detach(client.getCurrentUserInfo().userId);
      } else {
        await stream.startVideo();
        await attach(client.getCurrentUserInfo().userId);
      }
      setCameraOn(!cameraOn);
    } catch {
      setNotice('No pudimos cambiar la cámara. Revisa los permisos del navegador.');
    }
  };

  const leave = async () => {
    const client = clientRef.current;
    if (client) {
      try {
        await client.leave();
      } catch {
        // Leaving a session that already ended is not an error for the user.
      }
    }
    onLeaveRef.current();
  };

  if (phase === 'failed') {
    return (
      <div role="alert" className="space-y-3 rounded-2xl border border-mentor-border bg-white p-5">
        <p className="font-sans text-sm text-slate-700">{error}</p>
        <Button variant="outline" onClick={() => onLeaveRef.current()}>
          Volver
        </Button>
      </div>
    );
  }

  if (phase === 'closed') {
    return (
      <div role="status" className="space-y-3 rounded-2xl border border-mentor-border bg-white p-5">
        <p className="font-sans text-sm text-slate-700">La sesión terminó.</p>
        <Button variant="outline" onClick={() => onLeaveRef.current()}>
          Volver
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {phase === 'connecting' && (
        <p role="status" className="font-sans text-sm text-slate-600">
          Conectando a la sala...
        </p>
      )}
      {notice && (
        <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 font-sans text-xs text-amber-800">
          {notice}
        </p>
      )}
      <video-player-container class="block min-h-[360px] w-full rounded-2xl bg-noche">
        <div ref={containerRef} className="flex flex-wrap gap-2 p-2" data-testid="room-videos" />
      </video-player-container>
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="outline" onClick={() => void toggleMic()} disabled={phase !== 'connected'}>
          {micOn ? 'Silenciar micrófono' : 'Activar micrófono'}
        </Button>
        <Button size="sm" variant="outline" onClick={() => void toggleCamera()} disabled={phase !== 'connected'}>
          {cameraOn ? 'Apagar cámara' : 'Encender cámara'}
        </Button>
        <Button size="sm" variant="primary" onClick={() => void leave()}>
          Salir de la sala
        </Button>
      </div>
    </div>
  );
};
