import type { GameSettings } from "@misnomers/shared";
import { HelpButton } from "./HelpButton";
import { CardsIcon, ClockIcon, PencilIcon, RoundsIcon } from "./Icons";
import { Logo } from "./Logo";
import { RoomCode } from "./RoomCode";
import { settingsText } from "./settingsText";

interface Props {
  code: string;
  settings: GameSettings;
  onOpenSettings: () => void;
}

/** The top of the lobby: the room and its settings. The slogan is for people who join with the QR code, and never see the start screen. */
export function RoomTop({ code, settings, onOpenSettings }: Props) {
  return (
    <header className="room-top">
      <div className="row">
        <h1><Logo withSlogan /></h1>
        <HelpButton screen="lobby" />
      </div>
      <RoomCode code={code} />
      <button
        type="button"
        className="settings-line"
        aria-label={`Settings: ${settingsText(settings)}`}
        onClick={onOpenSettings}
      >
        <span><CardsIcon />{settings.cardsPerPlayer} each</span>
        <span><ClockIcon />{settings.turnSeconds} sec</span>
        <span><RoundsIcon />{settings.rounds.length}</span>
        <PencilIcon />
      </button>
    </header>
  );
}
