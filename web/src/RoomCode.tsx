import { useState } from "react";
import { CopiedToast } from "./CopiedToast";
import { LinkIcon, QrIcon } from "./Icons";
import { QrDialog } from "./QrDialog";
import { useCopyLink } from "./useCopyLink";

/** The room's code, with two ways to invite: a link to paste, and a QR code for people nearby. */
export function RoomCode({ code }: { code: string }) {
  const [showQr, setShowQr] = useState(false);
  // The address the game was opened on, so it also works on another domain.
  const url = `${location.origin}/#${code}`;
  const { copies, failed, copy } = useCopyLink(url);

  return (
    <div className="room">
      <div className="row">
        <p>Room: <strong className="room-code">{code}</strong></p>
        <button type="button" className="round small" aria-label="Copy link" onClick={copy}><LinkIcon /></button>
        <button type="button" className="round small" aria-label="QR code" onClick={() => setShowQr(true)}><QrIcon /></button>
      </div>
      {/* Where copying isn't allowed, show the link instead. */}
      {failed && <p role="status" className="share-message">{url}</p>}
      <CopiedToast copies={copies} />
      {showQr && <QrDialog code={code} url={url} onClose={() => setShowQr(false)} />}
    </div>
  );
}
