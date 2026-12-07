import { PlayCircleIcon } from '@/components/ui/icons';

/**
 * Stands where the lesson video will play. Secure playback (signed Cloudflare
 * Stream tokens) arrives in Phase 5; until then nothing is streamed and no
 * video identifier is sent to the browser.
 */
export function VideoPlaceholder() {
  return (
    <div className="bg-brand-gradient relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl text-center text-white shadow-card">
      <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
      <PlayCircleIcon className="relative size-14 opacity-90" />
      <p className="relative font-heading text-xl font-semibold">Video lesson</p>
      <p className="relative max-w-sm px-6 text-sm text-white/80">
        Video playback will be available in an upcoming update of the platform.
      </p>
    </div>
  );
}
