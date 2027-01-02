"use client";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { sizeGuidesApi } from "@lib/api/size-guides";
import { useQuery } from "@tanstack/react-query";
import { Ruler } from "lucide-react";

/** Nothing when the product has no size guide. */
export function SizeGuide({ productId }: { productId: string }) {
  const { data: guide } = useQuery({
    queryKey: ["size-guide", productId],
    queryFn: () => sizeGuidesApi.retrieve(productId),
  });
  if (!guide) return null;

  const [columns, ...rows] = guide.rows;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          className="h-10 self-start rounded-full px-4 text-xs font-semibold"
        >
          <Ruler aria-hidden /> Size guide
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="pr-14">
          <SheetTitle className="font-display text-2xl uppercase tracking-wide">
            {guide.title}
          </SheetTitle>
          <SheetDescription className="whitespace-pre-line text-xs leading-relaxed">
            {guide.text || "Find the size that fits you."}
          </SheetDescription>
        </SheetHeader>
        {/* Can be focused, so a wide table also scrolls with the keyboard */}
        <div
          tabIndex={0}
          role="region"
          aria-label={guide.title}
          className="mx-6 mb-6 shrink-0 overflow-x-auto rounded-xl border border-hairline-soft"
        >
          <table className="w-full text-left text-xs">
            <thead className="bg-cloud">
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={index}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 font-semibold"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-hairline-soft">
                  {row.map((cell, column) =>
                    column === 0 ? (
                      <th
                        key={column}
                        scope="row"
                        className="whitespace-nowrap px-4 py-3 font-semibold"
                      >
                        {cell}
                      </th>
                    ) : (
                      <td key={column} className="whitespace-nowrap px-4 py-3">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SheetContent>
    </Sheet>
  );
}
