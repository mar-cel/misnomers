import type { ReactNode } from "react";

// Like vector drawables tinted with the button's text color. The button's aria-label is the contentDescription.
function Icon({ children }: { children: ReactNode }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
}

export const BackIcon = () => <Icon><path d="M20 12H5M11.5 5 4.5 12l7 7" /></Icon>;
export const CheckIcon = () => <Icon><path d="M4 12.5 9.5 18 20 6.5" /></Icon>;
export const SparkleIcon = () => <Icon><path d="M10 4.5c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z" /><path d="M18.5 3v4M16.5 5h4M19 16.5v3.5M17.25 18.25h3.5" /></Icon>;
export const SkipIcon = () => <Icon><path d="M6 5v14l10-7z" fill="currentColor" /><path d="M19 5v14" /></Icon>;
export const UndoIcon = () => <Icon><path d="M8 4 3.5 8.5 8 13" /><path d="M4 8.5h10a5.5 5.5 0 0 1 0 11H8" /></Icon>;

export const CardsIcon = () => <Icon><path d="M4 8h11v12H4zM8.5 4.5H19.5V16" /></Icon>;
export const ClockIcon = () => <Icon><path d="M12 7.5V12l3 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z" /></Icon>;
export const RoundsIcon = () => <Icon><path d="M4 11a8 8 0 0 1 14-4.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15M4 20v-5h5" /></Icon>;
export const TrophyIcon = () => <Icon><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5c0 3.5 1.5 5 4 5M17 6h3.5c0 3.5-1.5 5-4 5M12 15v5M8 20h8" /></Icon>;
export const DownIcon = () => <Icon><path d="M6 9.5l6 6 6-6" /></Icon>;
export const UpArrowIcon = () => <Icon><path d="M12 19.5V5M5.5 11.5 12 5l6.5 6.5" /></Icon>;
export const DownArrowIcon = () => <Icon><path d="M12 4.5V19M5.5 12.5 12 19l6.5-6.5" /></Icon>;
export const RightIcon = () => <Icon><path d="M4 12h15M12.5 5l7 7-7 7" /></Icon>;
export const PencilIcon = () => <Icon><path d="m4 20 1-4.5L16 4.5 19.5 8 8.5 19z" /></Icon>;
export const ShuffleIcon = () => (
  <Icon>
    <path d="M3 7h3.5c5.5 0 5.5 10 11 10H21M3 17h3.5c1.6 0 2.7-.9 3.6-2.1M13.8 9.1C14.7 7.9 15.9 7 17.5 7H21" />
    <path d="m18 4 3 3-3 3M18 14l3 3-3 3" />
  </Icon>
);
export const CautionIcon = () => <Icon><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.2v.1" /></Icon>;

const THUMB = "M7 11 11 3c1.8 0 2.7 1.3 2.3 3l-.8 3.5h6a1.9 1.9 0 0 1 1.8 2.4l-1.9 6.7A2 2 0 0 1 16.5 20H7zM7 11H3.5v9H7";
export const ThumbUpIcon = () => <Icon><path d={THUMB} /></Icon>;
export const ThumbDownIcon = () => <Icon><path d={THUMB} transform="rotate(180 12 12)" /></Icon>;
export const LinkIcon = () => (
  <Icon>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
  </Icon>
);
export const QrIcon = () => (
  <Icon>
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
    <path d="M14 14h2v2M20 14v2.5M14 20h2.5M20 20h0" />
  </Icon>
);
export const CrossIcon = () => <Icon><path d="m6 6 12 12m0-12L6 18" /></Icon>;
export const CrownIcon = () => <Icon><path d="M4 18.5 2.8 7.5 8 11.5 12 5l4 6.5 5.2-4L20 18.5z" fill="currentColor" /></Icon>;
export const PlusIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;
