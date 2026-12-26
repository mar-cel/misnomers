import { useState } from "react";
import { QrDialog } from "./QrDialog";

/** Two ways to invite: a link to send, and a QR code for people in the same room. */
export function ShareButtons({ code }: { code: string }) {
  const [message, setMessage] = useState<string>();
  const [showQr, setShowQr] = useState(false);
  // The address the game was opened on, so it also works on another domain.
  const url = `${location.origin}/#${code}`;

  /** Opens the phone's share sheet, or copies the link where there isn't one. */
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
    <div className="share">
      <button type="button" className="small" onClick={share}>Share link</button>
      <button type="button" className="small" onClick={() => setShowQr(true)}>QR code</button>
      {message && <p role="status" className="share-message">{message}</p>}
      {showQr && <QrDialog code={code} url={url} onClose={() => setShowQr(false)} />}
    </div>
  );
}
