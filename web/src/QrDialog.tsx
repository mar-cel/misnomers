import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef } from "react";
import { LinkIcon } from "./Icons";
import { useCopyLink } from "./useCopyLink";

interface Props {
  code: string;
  url: string;
  onClose: () => void;
}

/** Friends scan this with their camera app, which opens the link to the room. */
export function QrDialog({ code, url, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const { copied, copy } = useCopyLink(url);

  return (
    <dialog ref={dialog} className="qr" aria-label="QR code" onClose={onClose}>
      <h1>Scan to join {code}</h1>
      {/* The empty margin around the code is part of it. Scanners need it. */}
      <QRCodeSVG value={url} title={`QR code for ${url}`} marginSize={4} bgColor="var(--qr)" fgColor="var(--on-qr)" />
      <div className="row">
        <button type="button" className="round small" aria-label="Copy link" onClick={copy}><LinkIcon /></button>
        <p>{url.replace(/^https?:\/\//, "")}</p>
      </div>
      {copied !== undefined && (
        <p role="status">{copied ? "Link copied." : "Couldn't copy. Press and hold the address instead."}</p>
      )}
      <button type="button" className="primary" onClick={onClose}>Close</button>
    </dialog>
  );
}
