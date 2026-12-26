import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef } from "react";

interface Props {
  code: string;
  url: string;
  onClose: () => void;
}

/** Friends scan this with their camera app, which opens the link to the room. */
export function QrDialog({ code, url, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} className="qr" aria-label="QR code" onClose={onClose}>
      <h1>Scan to join {code}</h1>
      {/* The white margin around the code is part of it. Scanners need it. */}
      <QRCodeSVG value={url} title={`QR code for ${url}`} marginSize={4} />
      <p>{url.replace(/^https?:\/\//, "")}</p>
      <button type="button" className="primary" onClick={onClose}>Close</button>
    </dialog>
  );
}
