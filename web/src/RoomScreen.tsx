import { type Card, type GameRoom, isInRoom, type Room } from "@misnomers/shared";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { clearDraft } from "./draft";
import { GameScreen } from "./GameScreen";
import { LobbyScreen } from "./LobbyScreen";
import { Logo } from "./Logo";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { CardsScreen } from "./CardsScreen";
import { SettingsScreen } from "./SettingsScreen";
import { WaitToJoinScreen } from "./WaitToJoinScreen";

interface Props {
  service: RoomService;
  code: string;
  /** Leaves this room for the start screen. */
  onNewGame: () => void;
  onJoinAgain: () => void;
}

/** Watches the room and picks the screen for this player. */
export function RoomScreen({ service, code, onNewGame, onJoinAgain }: Props) {
  const [room, setRoom] = useState<Room | GameRoom>();
  const [closed, setClosed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [asked, setAsked] = useState(false); // to join a game that had started
  const [opened, setOpened] = useState<"cards" | "lobby" | "settings">();

  // Like collecting a Flow while the screen is visible. The returned function stops it.
  useEffect(() => service.watchRoom(code, setRoom, () => setClosed(true)), [service, code]);

  async function leave() {
    setLeaving(true);
    try {
      await service.removePlayer(code, service.playerId);
      onNewGame();
    } catch (error) {
      setLeaving(false);
      throw error; // The pop-up shows it.
    }
  }

  async function cancelRequest() {
    setLeaving(true);
    try {
      await service.cancelRequest(code);
      const now = await service.findRoom(code);
      // Someone may have let them in just before.
      if (!now || !isInRoom(now, service.playerId)) return onNewGame();
    } finally {
      setLeaving(false);
    }
  }

  if (closed) {
    return (
      <main>
        <Logo />
        <h1>This game is closed</h1>
        <p>Nobody has used {code} for 12 hours. Start a new game to play again.</p>
        <div className="footer">
          <button type="button" className="primary" onClick={onNewGame}>Back to start</button>
        </div>
      </main>
    );
  }
  if (!room) return <main><p>Loading…</p></main>;

  if (!room.players[service.playerId]) {
    if (opened) setOpened(undefined); // so joining again starts with the cards
    if (leaving) return <main><p>Leaving…</p></main>; // Nobody else removed them.
    const request = "requests" in room ? room.requests?.[service.playerId] : undefined;
    if (request) {
      if (!asked) setAsked(true);
      return (
        <WaitToJoinScreen
          room={room as GameRoom}
          request={request}
          onCancel={cancelRequest}
          onBack={onNewGame}
        />
      );
    }
    if (asked && room.screen === "lobby") {
      return (
        <main>
          <Logo />
          <h1>{code} is playing again</h1>
          <p>You can join before the new game starts.</p>
          <div className="footer">
            <button type="button" className="primary" onClick={onJoinAgain}>Join</button>
            <button type="button" onClick={onNewGame}>Back to start</button>
          </div>
        </main>
      );
    }
    return (
      <main>
        <Logo />
        <h1>You're not in this game anymore</h1>
        <p>
          {room.screen === "lobby"
            ? `Someone removed you from ${code}.`
            : `${code} is going on without you. You can ask to join again.`}
        </p>
        <div className="footer">
          <button type="button" className="primary" onClick={onJoinAgain}>Join again</button>
          <button type="button" onClick={onNewGame}>Back to start</button>
        </div>
      </main>
    );
  }

  if (asked) setAsked(false);

  // Checked first, so someone still editing their cards moves on with everyone else.
  if (room.screen !== "lobby") {
    if (opened) setOpened(undefined); // so Play again doesn't come back to it
    return <StartedGame service={service} code={code} onLeave={leave} />;
  }
  const lobby = room as Room;

  // Whoever still has cards to write starts there. After that, only their own taps change the screen.
  if (!opened) setOpened(lobby.players[service.playerId]!.doneWriting ? "lobby" : "cards");

  if (opened === "settings") {
    return <SettingsScreen service={service} room={lobby} onClose={() => setOpened("lobby")} />;
  }
  if (opened === "cards") {
    return (
      <SavedCards
        service={service}
        code={code}
        settings={lobby.settings}
        aiCardsUsed={lobby.players[service.playerId]?.aiCards ?? 0}
        onBack={() => setOpened("lobby")}
      />
    );
  }
  return (
    <LobbyScreen
      service={service}
      room={lobby}
      onEditCards={() => setOpened("cards")}
      onLeave={leave}
      onOpenSettings={() => setOpened("settings")}
    />
  );
}

/** Loads the cards this player already wrote, then lets them write or edit. */
function SavedCards(props: Omit<ComponentProps<typeof CardsScreen>, "savedCards">) {
  const { service, code } = props;
  const [cards, setCards] = useState<Card[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    let left = false;
    service.myCards(code).then(
      (saved) => !left && setCards(saved),
      () => !left && setFailed(true),
    );
    return () => {
      left = true;
    };
  }, [service, code, failed]);

  if (cards) return <CardsScreen {...props} savedCards={cards} />;
  if (!failed) return <main><p>Loading…</p></main>;
  return (
    <main>
      <p role="alert" className="error">{CONNECTION_ERROR}</p>
      <button type="button" onClick={() => setFailed(false)}>Try again</button>
    </main>
  );
}

function StartedGame({ service, code, onLeave }: Pick<Props, "service" | "code"> & { onLeave: () => Promise<void> }) {
  const game = useMemo(() => service.openGame(code), [service, code]);
  useEffect(() => clearDraft(code), [code]); // A half-written card isn't for the next game.
  return <GameScreen service={game} onLeave={onLeave} />;
}
