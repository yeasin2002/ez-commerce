import type { StoreContent } from "@/config";
import { IconBrandInstagram } from "@tabler/icons-react";
import Image from "next/image";

export function InstagramGrid({
  content,
  profileUrl,
}: {
  content: StoreContent["instagram"];
  /** Without a profile the pictures don't link anywhere */
  profileUrl: string;
}) {
  return (
    <section className="py-16">
      <div className="container-page mb-8 flex items-end justify-between">
        <div>
          <span className="text-xs uppercase tracking-[0.3em] text-mute">
            Instagram
          </span>
          <h2 className="mt-2 font-display text-4xl md:text-5xl uppercase">
            {content.title}
          </h2>
        </div>
        {profileUrl && (
          <a
            href={profileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"
          >
            <IconBrandInstagram className="h-4 w-4" /> Follow
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1 md:grid-cols-6">
        {content.items.map(({ image }, i) => {
          const picture = (
            <Image
              src={image}
              alt={`Instagram post ${i + 1}`}
              fill
              sizes="(max-width: 768px) 50vw, 16.6vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
            />
          );
          const className =
            "group relative aspect-square overflow-hidden bg-cloud";
          if (!profileUrl) {
            return (
              <div key={i} className={className}>
                {picture}
              </div>
            );
          }
          return (
            <a
              key={i}
              href={profileUrl}
              target="_blank"
              rel="noreferrer"
              className={className}
            >
              {picture}
              <div className="absolute inset-0 flex items-center justify-center bg-ink/0 transition-colors group-hover:bg-ink/40">
                <IconBrandInstagram className="h-6 w-6 text-canvas opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
