import { CheckIcon } from "./Icons";

/** Slides up like the toasts during a turn. In a pop-up, put it inside the <dialog>, or it's hidden behind it. */
export function CopiedToast({ copies }: { copies: number }) {
  return (
    <div className="copied-toast" role="status">
      {/* The key restarts the animation on another tap. */}
      {copies > 0 && <span key={copies}><CheckIcon />Link copied</span>}
    </div>
  );
}
