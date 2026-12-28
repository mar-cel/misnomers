import { BackIcon } from "./Icons";
import { RoundButton } from "./RoundButton";

export function BackButton({ onClick }: { onClick: () => void }) {
  return <RoundButton label="Back" onClick={onClick}><BackIcon /></RoundButton>;
}
