/**
 * Camera and microphone access for the video room (MEN-259).
 *
 * Works the same in browsers and in the Tauri apps: Windows (WebView2) and Android (WebView)
 * show their own permission prompt when `getUserMedia` is called. This helper only turns the
 * browser errors into Spanish messages the UI can show, and releases the probe stream.
 */

export type MediaPermissionErrorCode =
  | 'unsupported'
  | 'denied'
  | 'not_found'
  | 'in_use'
  | 'unknown';

export interface MediaPermissionResult {
  readonly ok: boolean;
  readonly stream?: MediaStream;
  readonly errorCode?: MediaPermissionErrorCode;
  readonly message?: string;
}

const MESSAGES: Record<MediaPermissionErrorCode, string> = {
  unsupported: 'Tu dispositivo no permite usar la cámara y el micrófono en esta app.',
  denied:
    'Mentor no tiene permiso para usar la cámara y el micrófono. Actívalo en los permisos de la app o del sitio e inténtalo de nuevo.',
  not_found: 'No encontramos una cámara o micrófono conectado.',
  in_use: 'La cámara o el micrófono están siendo usados por otra aplicación.',
  unknown: 'No se pudo acceder a la cámara y el micrófono. Inténtalo de nuevo.',
};

export function mapMediaError(error: unknown): MediaPermissionErrorCode {
  const name = (error as { name?: string } | null)?.name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
    case 'DevicesNotFoundError':
      return 'not_found';
    case 'NotReadableError':
    case 'AbortError':
    case 'TrackStartError':
      return 'in_use';
    default:
      return 'unknown';
  }
}

/**
 * Asks for camera and microphone. Pass `keepStream: true` to receive the live stream;
 * otherwise the tracks are stopped right away (permission check only).
 */
export async function requestCameraAndMicrophone(
  options: { keepStream?: boolean } = {},
): Promise<MediaPermissionResult> {
  const devices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  if (!devices?.getUserMedia) {
    return { ok: false, errorCode: 'unsupported', message: MESSAGES.unsupported };
  }
  try {
    const stream = await devices.getUserMedia({ video: true, audio: true });
    if (options.keepStream) return { ok: true, stream };
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (error) {
    const errorCode = mapMediaError(error);
    return { ok: false, errorCode, message: MESSAGES[errorCode] };
  }
}
