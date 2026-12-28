import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef } from "react";
import { CopiedToast } from "./CopiedToast";
import { LinkIcon } from "./Icons";
import { RoundButton } from "./RoundButton";
import { roomLink, useCopyLink } from "./useCopyLink";

interface Props {
  code: string;
  onClose: () => void;
}

/** Friends scan this with their camera app, which opens the link to the room. */
export function QrDialog({ code, onClose }: Props) {
  const url = roomLink(code);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const { copies, failed, copy } = useCopyLink(url);

  return (
    <dialog ref={dialog} className="qr" aria-label="QR code" onClose={onClose}>
      <h1>Scan to join {code}</h1>
      {/* The empty margin around the code is part of it. Scanners need it. */}
      <QRCodeSVG value={url} title={`QR code for ${url}`} marginSize={4} bgColor="var(--qr)" fgColor="var(--on-qr)" />
      <div className="row">
        <RoundButton size="small" label="Copy link" onClick={copy}><LinkIcon /></RoundButton>
        <p>{url.replace(/^https?:\/\//, "")}</p>
      </div>
      {failed && <p role="status">Couldn't copy. Press and hold the address instead.</p>}
      <button type="button" className="primary" onClick={onClose}>Close</button>
      <CopiedToast copies={copies} />
    </dialog>
  );
}
