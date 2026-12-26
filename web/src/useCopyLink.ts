import { useState } from "react";

/** Copies a link. `copied` is undefined until the first tap, and false where copying isn't allowed. */
export function useCopyLink(url: string) {
  const [copied, setCopied] = useState<boolean>();

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return { copied, copy };
}
