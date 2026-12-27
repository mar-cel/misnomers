import { type GameRoom, type JoinError, MAX_NAME_LENGTH, type Room } from "@misnomers/shared";
import { type FormEvent, useEffect, useState } from "react";
import { BackButton } from "./BackButton";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";

const ERROR_TEXT: Record<JoinError, string> = {
  name_required: "Enter your name.",
  name_too_long: `Use ${MAX_NAME_LENGTH} characters or fewer.`,
  name_taken: "Someone here already has that name. If it's you, ask someone in the lobby to tap × next to it, then try again.",
  game_started: "This game has just started. Try again.",
  asked_too_soon: "Everyone said no. You can ask again in a few minutes.",
};

interface Props {
  service: RoomService;
  code: string;
  onBack: () => void;
  onJoined: () => void;
}

export function NameScreen({ service, code, onBack, onJoined }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [screen, setScreen] = useState<(Room | GameRoom)["screen"]>("lobby");

  // The game can start or end while they type.
  useEffect(() => service.watchRoom(code, (room) => setScreen(room.screen)), [service, code]);

  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await service.joinRoom(code, name, screen !== "lobby");
      if (result.ok) return onJoined();
      const isTakenInGame = result.error === "name_taken" && screen !== "lobby";
      setError(isTakenInGame ? "Someone here already has that name. Use another one." : ERROR_TEXT[result.error]);
    } catch {
      setError(CONNECTION_ERROR);
    }
    setBusy(false);
  }

  return (
    <main>
      <div className="row">
        <BackButton onClick={onBack} />
        <Logo />
        <HelpButton screen="name" />
      </div>
      <h1>What's your name?</h1>
      <p>You're joining <strong>{code}</strong>.</p>
      <form onSubmit={join}>
        <TextField
          label="Your name"
          placeholder="Type your name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          error={error}
          onChange={(text) => {
            setName(text);
            setError(undefined);
          }}
          autoCapitalize="words"
          autoFocus
        />
        {screen === "lobby"
          ? <button className="primary" disabled={busy}>Continue</button>
          : (
            <>
              <p className="in-progress">
                {screen === "results" ? "This game is over. You'll join if they play again." : "The game is currently in progress."}
              </p>
              <button className="primary" disabled={busy}>{screen === "results" ? "Wait to join" : "Request to join"}</button>
            </>
          )}
      </form>
    </main>
  );
}
