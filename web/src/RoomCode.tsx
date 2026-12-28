import { useState } from "react";
import { CopiedToast } from "./CopiedToast";
import { LinkIcon, QrIcon } from "./Icons";
import { QrDialog } from "./QrDialog";
import { RoundButton } from "./RoundButton";
import { roomLink, useCopyLink } from "./useCopyLink";

/** The room's code, with two ways to invite: a link to paste, and a QR code for people nearby. */
export function RoomCode({ code }: { code: string }) {
  const [showQr, setShowQr] = useState(false);
  const url = roomLink(code);
  const { copies, failed, copy } = useCopyLink(url);

  return (
    <div className="room">
      <div className="row">
        <p>Room: <strong className="room-code">{code}</strong></p>
        <RoundButton size="small" label="Copy link" onClick={copy}><LinkIcon /></RoundButton>
        <RoundButton size="small" label="QR code" onClick={() => setShowQr(true)}><QrIcon /></RoundButton>
      </div>
      {/* Where copying isn't allowed, show the link instead. */}
      {failed && <p role="status" className="share-message">{url}</p>}
      <CopiedToast copies={copies} />
      {showQr && <QrDialog code={code} onClose={() => setShowQr(false)} />}
    </div>
  );
}
