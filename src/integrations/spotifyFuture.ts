/**
 * Future Spotify & Streaming Platform Integration Boundary.
 *
 * Strictly DISABLED in the public Interactive Concept Demo.
 * - Does NOT trigger OAuth or request account permissions.
 * - Does NOT stream Spotify content or control playback.
 * - Contains NO client secrets, access tokens, or API calls.
 *
 * Note: Because the starting workspace template did not contain prior Spotify
 * source files, this isolated module establishes the clean adapter boundary for
 * future authorized development, pending technical feasibility, licensing, and
 * platform approval.
 */

export const SPOTIFY_INTEGRATION_STATUS = {
  enabledInPublicDemo: false,
  reason: 'Disabled in public concept validation demo. Real streaming integrations remain part of the future product vision.',
} as const;

export interface StreamingPlatformAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly isAvailable: boolean;
  connect(): Promise<never>;
  disconnect(): Promise<void>;
}

export class DisabledSpotifyAdapter implements StreamingPlatformAdapter {
  readonly id = 'spotify';
  readonly displayName = 'Spotify (Disabled in Demo)';
  readonly isAvailable = false;

  async connect(): Promise<never> {
    throw new Error(
      'Spotify authentication is disabled in the public concept demo. Use the built-in licensed demo library instead.'
    );
  }

  async disconnect(): Promise<void> {
    return;
  }
}
