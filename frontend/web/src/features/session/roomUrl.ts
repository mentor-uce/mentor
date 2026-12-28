/**
 * Builds the iframe URL of the video room. Only `https:` URLs are embedded (the room needs
 * HTTPS for camera and microphone); anything else is rejected so a bad value never reaches
 * the iframe. A non-null `accessToken` travels as the `token` query parameter (to be confirmed
 * against the provider chosen in ADR-031).
 */
export function buildRoomEmbedUrl(joinUrl: string, accessToken: string | null): string | null {
  try {
    const url = new URL(joinUrl);
    if (url.protocol !== 'https:') return null;
    if (accessToken) url.searchParams.set('token', accessToken);
    return url.toString();
  } catch {
    return null;
  }
}
