import { useState } from "react";
import { LinkIcon, QrIcon } from "./Icons";
import { QrDialog } from "./QrDialog";

/** The room's code, with two ways to invite: a link to paste, and a QR code for people nearby. */
export function RoomCode({ code }: { code: string }) {
  const [message, setMessage] = useState<string>();
  const [showQr, setShowQr] = useState(false);
  // The address the game was opened on, so it also works on another domain.
  const url = `${location.origin}/#${code}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch {
      setMessage(url); // Can't copy here, so show it instead.
    }
  }

  return (
    <div className="room">
      <div className="row">
        <p>Room: <strong className="room-code">{code}</strong></p>
        <button type="button" className="round small" aria-label="Copy link" onClick={copy}><LinkIcon /></button>
        <button type="button" className="round small" aria-label="QR code" onClick={() => setShowQr(true)}><QrIcon /></button>
      </div>
      {message && <p role="status" className="share-message">{message}</p>}
      {showQr && <QrDialog code={code} url={url} onClose={() => setShowQr(false)} />}
    </div>
  );
}
