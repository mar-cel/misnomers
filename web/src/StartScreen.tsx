import { type FormEvent, useState } from "react";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";

const CODE_LENGTH = 4;

interface Props {
  service: RoomService;
  onRoomFound: (code: string) => void;
}

export function StartScreen({ service, onRoomFound }: Props) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function join(event: FormEvent) {
    event.preventDefault(); // Stops the browser from reloading the page.
    if (code.length !== CODE_LENGTH) {
      setError(`Enter the ${CODE_LENGTH}-letter code.`);
      return;
    }
    setBusy(true);
    try {
      if (await service.roomExists(code)) return onRoomFound(code);
      setError(`There's no game called ${code}. Check the code.`);
    } catch {
      setError(CONNECTION_ERROR);
    }
    setBusy(false);
  }

  async function create() {
    setBusy(true);
    try {
      onRoomFound(await service.createRoom());
    } catch {
      setError(CONNECTION_ERROR);
      setBusy(false);
    }
  }

  return (
    <main>
      <header className="intro">
        <h1>Misnomers</h1>
        <p>Write your own words. Guess them three ways.</p>
      </header>
      <form onSubmit={join}>
        <TextField
          label="Game code"
          className="code-input"
          placeholder={`${CODE_LENGTH} letters`}
          value={code}
          error={error}
          onChange={(text) => {
            setCode(text.toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH));
            setError(undefined);
          }}
          autoCapitalize="characters"
        />
        <button className="primary" disabled={busy}>Join game</button>
      </form>
      <div className="or">or</div>
      <button type="button" disabled={busy} onClick={create}>Create a new game</button>
    </main>
  );
}
