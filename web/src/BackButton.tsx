import { BackIcon } from "./Icons";

export function BackButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="round" aria-label="Back" onClick={onClick}><BackIcon /></button>;
}
