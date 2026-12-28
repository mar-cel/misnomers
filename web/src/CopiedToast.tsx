import { CheckIcon } from "./Icons";
import { Toast } from "./Toast";

export function CopiedToast({ copies }: { copies: number }) {
  return <Toast show={copies}><CheckIcon />Link copied</Toast>;
}
