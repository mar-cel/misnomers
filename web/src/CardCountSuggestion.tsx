import { defaultSettings, type Room } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { RoomService } from "./roomService";

/** Shown when the real group needs a different card count than the creator's guess did. */
export function CardCountSuggestion({ service, room }: { service: RoomService; room: Room }) {
  const [keep, setKeep] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const people = Object.keys(room.players).length;
  const current = room.settings.cardsPerPlayer;
  const suggested = defaultSettings(people).cardsPerPlayer;
  // Someone who picked another number on purpose doesn't need a suggestion.
  const isDefault = current === defaultSettings(room.groupSize).cardsPerPlayer;
  if (keep || !isDefault || suggested === current) return null;

  // The number they planned for, or who played last time.
  const group = `${people} people instead of ${room.groupSize}`;
  const isMore = suggested > current;
  const extra = `${suggested - current} more ${suggested - current === 1 ? "card" : "cards"}`;
  return (
    <section className="notice suggestion">
      <strong>{isMore ? `Only ${group}. Write ${extra} each?` : `${group}. Play a shorter game?`}</strong>
      <div className="buttons">
        <button type="button" className="small" onClick={() => setKeep(true)}>Keep {current} cards</button>
        <button type="button" className="small primary" onClick={() => setConfirming(true)}>
          Use {suggested} cards
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Change to ${suggested} cards each?`}
          text={
            isMore
              ? `All ${people} people will need to write ${extra} before the game can start.`
              : `Only each person's first ${suggested} cards will be used.`
          }
          cancelLabel="Cancel"
          confirmLabel={`Use ${suggested}`}
          onConfirm={() => service.changeSettings(room.code, { cardsPerPlayer: suggested })}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
