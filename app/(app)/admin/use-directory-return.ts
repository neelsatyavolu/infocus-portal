"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Google's round trip from Add person → Connect school Google lands on /admin with
 * ?directory=connected|error&directoryMessage=… (src/server/google-directory.ts). Shows the
 * outcome once as a toast and takes the params off the URL, keeping everything else.
 */
export function useDirectoryReturn() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("directory");
    if (!outcome) return;
    if (outcome === "connected") {
      toast.success("School directory connected. In Add person, type a name to look someone up.");
    } else {
      toast.error(url.searchParams.get("directoryMessage") || "Couldn't connect the school directory. Try again.");
    }
    url.searchParams.delete("directory");
    url.searchParams.delete("directoryMessage");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);
}
