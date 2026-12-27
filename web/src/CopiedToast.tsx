import { CheckIcon } from "./Icons";
import { Toast } from "./Toast";

export function CopiedToast({ copies }: { copies: number }) {
  // The key restarts the animation on another tap.
  return <Toast>{copies > 0 && <span key={copies}><CheckIcon />Link copied</span>}</Toast>;
}
