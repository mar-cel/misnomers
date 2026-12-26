import type { GameSettings } from "@misnomers/shared";
import { HelpButton } from "./HelpButton";
import type { HelpScreen } from "./helpText";
import { CardsIcon, ClockIcon, PencilIcon, RoundsIcon } from "./Icons";
import { Logo } from "./Logo";
import { RoomCode } from "./RoomCode";
import { settingsText } from "./settingsText";

interface Props {
  code: string;
  settings: GameSettings;
  help: HelpScreen;
  hasAi?: boolean;
  onOpenSettings: () => void;
}

/** The top of both screens before the game: the name, the room and its settings. */
export function RoomTop({ code, settings, help, hasAi, onOpenSettings }: Props) {
  return (
    <header className="room-top">
      <div className="row">
        <h1><Logo /></h1>
        <HelpButton screen={help} hasAi={hasAi} />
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
