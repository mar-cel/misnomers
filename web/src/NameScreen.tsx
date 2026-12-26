import { type JoinError, MAX_NAME_LENGTH } from "@misnomers/shared";
import { type FormEvent, useState } from "react";
import { BackButton } from "./BackButton";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";

const ERROR_TEXT: Record<JoinError, string> = {
  name_required: "Enter your name.",
  name_too_long: `Use ${MAX_NAME_LENGTH} characters or fewer.`,
  name_taken: "Someone here already has that name. If it's you, ask someone in the lobby to tap × next to it, then try again.",
  game_started: "This game has already started.",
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

  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await service.joinRoom(code, name);
      if (result.ok) return onJoined();
      setError(ERROR_TEXT[result.error]);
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
        <button className="primary" disabled={busy}>Continue</button>
      </form>
    </main>
  );
}
