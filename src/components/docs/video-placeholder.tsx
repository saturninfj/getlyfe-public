import { Play } from "lucide-react";

type Props = {
  title: string;
  /** YouTube video ID (the 11-char slug after youtu.be/ or watch?v=).
   *  When set, renders the YouTube embed instead of the placeholder.
   *  Privacy-enhanced domain (youtube-nocookie.com) so we don't leak
   *  doc readers to Google's ad cookies. */
  youtubeId?: string;
};

export function VideoPlaceholder({ title, youtubeId }: Props) {
  if (youtubeId) {
    return (
      <div
        className="relative w-full overflow-hidden rounded-xl border border-border bg-black"
        style={{ aspectRatio: "16 / 9" }}
      >
        <iframe
          className="absolute inset-0 size-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-dashed border-border bg-card/40"
      style={{ aspectRatio: "16 / 9" }}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div
          className="flex size-14 items-center justify-center rounded-full bg-[var(--mint)]/10 ring-1 ring-[var(--mint)]/30"
          aria-hidden
        >
          <Play className="size-6 text-[var(--mint)]" />
        </div>
        <div className="space-y-1">
          <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
            Video tutorial coming soon
          </div>
          <div className="text-sm text-foreground/90">{title}</div>
        </div>
      </div>
    </div>
  );
}
