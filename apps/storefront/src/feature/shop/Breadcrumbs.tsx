import { JsonLd } from "@/components/shared/json-ld";
import { getBreadcrumbJsonLd, type Breadcrumb } from "@lib/util/json-ld";
import Link from "next/link";
import { Fragment } from "react";

/** The path to the current page, which is the last item. */
export function Breadcrumbs({ items }: { items: Breadcrumb[] }) {
  const current = items[items.length - 1];

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
      <JsonLd data={getBreadcrumbJsonLd(items)} />
      {items.slice(0, -1).map(({ name, path }) => (
        <Fragment key={path}>
          <Link
            href={path}
            className="whitespace-nowrap transition-colors hover:text-ink"
          >
            {name}
          </Link>
          <span aria-hidden="true">/</span>
        </Fragment>
      ))}
      <span aria-current="page" className="truncate font-semibold text-ink">
        {current.name}
      </span>
    </nav>
  );
}
