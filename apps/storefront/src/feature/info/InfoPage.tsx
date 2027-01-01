import { cn } from "@/lib/utils";
import Link from "next/link";

interface InfoPageProps {
  countryCode: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}

/** Layout of the text pages. Styles plain headings, lists, tables and links. */
export function InfoPage({
  countryCode,
  title,
  intro,
  children,
}: InfoPageProps) {
  return (
    <div className="py-8">
      <div className="container-page border-b border-hairline-soft pb-4 mb-8 text-xs text-mute">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2">
          <Link
            href={`/${countryCode}`}
            className="hover:text-ink transition-colors"
          >
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-ink font-semibold">
            {title}
          </span>
        </nav>
      </div>

      <div className="container-page pb-16">
        <article
          className={cn(
            "max-w-prose space-y-4 leading-relaxed text-charcoal",
            "[&_h2]:pt-6 [&_h2]:text-2xl [&_h2]:uppercase [&_h2]:text-ink",
            "[&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-mute",
            "[&_strong]:text-ink [&_li]:pl-1",
            "[&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5",
            "[&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5",
            "[&_table]:w-full [&_table]:text-left [&_table]:text-sm",
            "[&_tr]:border-b [&_tr]:border-hairline-soft",
            "[&_th]:py-3 [&_th]:pr-3 [&_th]:align-top [&_th]:font-semibold [&_th]:text-ink",
            "[&_td]:py-3 [&_td]:pr-3 [&_td]:align-top",
          )}
        >
          <h1 className="text-4xl sm:text-5xl uppercase text-ink">{title}</h1>
          <p className="text-lg text-ink">{intro}</p>
          {children}
        </article>
      </div>
    </div>
  );
}
