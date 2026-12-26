import { useState } from "react";

/** Opens the phone's share sheet with a link to the room, or copies the link where there isn't one. */
export function ShareButton({ code }: { code: string }) {
  const [message, setMessage] = useState<string>();
  const url = `${location.origin}/#${code}`;

  async function share() {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Misnomers", text: `Join my game: ${code}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // They closed the share sheet.
      setMessage(url); // Can't share or copy here, so show it instead.
    }
  }

  return (
    <>
      <button type="button" className="small" onClick={share}>Share link</button>
      {message && <p role="status" className="share-message">{message}</p>}
    </>
  );
}
