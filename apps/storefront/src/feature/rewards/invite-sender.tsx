"use client";

import { addReferralCode } from "@lib/data/loyalty";
import { LOYALTY_QUERY_KEY } from "@lib/hooks/api/use-loyalty";
import { forgetInviteCode, readInviteCode } from "@lib/util/invite-code";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * Sends a remembered invite code after the first sign-in, and shows nothing. The login pages are
 * outside this layout, so it starts again after each sign-in.
 */
export function InviteSender() {
  const queryClient = useQueryClient();
  const hasStarted = useRef(false);

  useEffect(() => {
    // React runs effects twice in development
    if (hasStarted.current) return;
    hasStarted.current = true;

    const code = readInviteCode();
    if (!code) return;

    addReferralCode(code)
      .then(({ state }) => {
        // Nobody is signed in yet, or the store didn't answer: try again later
        if (state === "failed") return;
        forgetInviteCode();
        queryClient.invalidateQueries({ queryKey: LOYALTY_QUERY_KEY });
      })
      .catch(() => {});
  }, [queryClient]);

  return null;
}
