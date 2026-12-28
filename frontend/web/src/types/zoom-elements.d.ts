import type { VideoPlayer, VideoPlayerContainer } from '@zoom/videosdk';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// The Zoom Video SDK renders video into these custom elements (MEN-227).
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'video-player-container': DetailedHTMLProps<
        HTMLAttributes<VideoPlayerContainer>,
        VideoPlayerContainer
      > & { class?: string };
      'video-player': DetailedHTMLProps<HTMLAttributes<VideoPlayer>, VideoPlayer> & {
        class?: string;
      };
    }
  }
}
