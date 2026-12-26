import {
  cleanCard,
  isSameTitle,
  MAX_DESCRIPTION_LENGTH,
  type Card,
  type CardsError,
  type GameSettings,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { clearDraft, loadDraft, saveDraft } from "./draft";
import { HelpButton } from "./HelpButton";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { settingsText } from "./settingsText";
import { ShareButtons } from "./ShareButtons";
import { TextField } from "./TextField";

const ERROR_TEXT: Record<Exclude<CardsError, "wrong_card_count" | "title_too_long">, string> = {
  game_started: "This game has already started.",
  not_in_room: "You're not in this room any more. Join again.",
  title_required: "One of your cards is blank.",
  description_too_long: `Keep each description to ${MAX_DESCRIPTION_LENGTH} characters.`,
};

const TAKEN = "Someone already wrote this one.";

interface Props {
  service: RoomService;
  code: string;
  settings: GameSettings;
  savedCards: Card[];
  onOpenSettings: () => void;
  onSubmitted: () => void;
}

/** Cards stay on this phone until the player submits them all. */
export function CardsScreen({ service, code, settings, savedCards, onOpenSettings, onSubmitted }: Props) {
  const cardCount = settings.cardsPerPlayer;
  const [draft] = useState(() => loadDraft(code));
  const [firstCount] = useState(cardCount);
  const [cards, setCards] = useState(draft?.cards ?? savedCards);
  const [editing, setEditing] = useState(draft?.editing); // which card is in the form, if not a new one
  const [title, setTitle] = useState(draft?.title ?? "");
  const [description, setDescription] = useState(draft?.description ?? "");
  const [titleError, setTitleError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [takenTitles, setTakenTitles] = useState<string[]>([]); // someone else wrote these first
  const [submitted, setSubmitted] = useState(savedCards); // what our function has
  const [deleting, setDeleting] = useState<number>(); // which card the pop-up asks about
  const [busy, setBusy] = useState(false);
  const [describing, setDescribing] = useState<string[]>([]); // titles AI is writing a description for
  const suggestions = useRef(new Map<string, Promise<string | null>>()); // by title
  const aiDescriptions = useRef(new Set<string>());
  const titleInput = useRef<HTMLInputElement>(null);
  const descriptionId = useId();

  // Saved on every change, so Settings, a refresh or a lost connection never costs anyone their cards.
  useEffect(() => saveDraft(code, { cards, title, description, editing }), [code, cards, title, description, editing]);

  const missing = cardCount - cards.length;
  const needsMore = !draft && savedCards.length > 0 && savedCards.length < cardCount;
  const countChanged = cardCount !== firstCount || needsMore;
  const isFormOpen = missing > 0 || editing !== undefined;

  const isTaken = (entry: Card) => settings.duplicateCheck && takenTitles.some((taken) => isSameTitle(taken, entry.title));

  function openForm(index: number | undefined, entry: Card) {
    setEditing(index);
    setTitle(entry.title);
    setDescription(entry.description ?? "");
    setTitleError(undefined);
  }

  /** Adds an AI description to a card without one. Nobody waits for it, except Submit. */
  async function describe(cardTitle: string) {
    const suggestion = service.suggestDescription(code, cardTitle).catch(() => null);
    suggestions.current.set(cardTitle, suggestion);
    setDescribing((before) => [...before, cardTitle]);
    const text = await suggestion;
    setDescribing((before) => before.filter((other) => other !== cardTitle));
    if (!text) return;
    aiDescriptions.current.add(text);
    // The card may have changed or gone while AI was writing.
    if (suggestions.current.get(cardTitle) !== suggestion) return;
    setCards((now) => now.map((card) => withSuggestion(card, cardTitle, text)));
  }

  function saveCard(event: FormEvent) {
    event.preventDefault();
    const entry = cleanCard({ title, description });
    if (entry.title === "") {
      setTitleError("Write something on this card.");
      return;
    }
    if (cards.some((other, i) => i !== editing && isSameTitle(other.title, entry.title))) {
      setTitleError("You already wrote this one.");
      return;
    }
    if (isTaken(entry)) {
      setTitleError(TAKEN);
      return;
    }
    const old = editing === undefined ? undefined : cards[editing];
    const isRenamed = entry.title !== old?.title;
    // What AI wrote for the old title doesn't fit the new one.
    if (isRenamed && entry.description === old?.description && aiDescriptions.current.has(entry.description ?? "")) {
      delete entry.description;
    }
    suggestions.current.delete(entry.title);
    // Clearing the description of a card keeps it blank.
    if (isRenamed && !entry.description) void describe(entry.title);

    setSubmitError(undefined);
    setCards(editing === undefined ? [...cards, entry] : cards.map((old, i) => (i === editing ? entry : old)));
    openForm(undefined, { title: "" });
    titleInput.current?.focus();
  }

  async function deleteCard(index: number) {
    const left = cards.filter((_, i) => i !== index);
    // Compared with what's left, because a card may have been edited since it was submitted.
    const gone = submitted.filter((old) => !left.some((entry) => isSameTitle(entry.title, old.title)));
    if (gone.length > 0) await service.deleteCards(code, gone.map((entry) => entry.title));

    setSubmitted(submitted.filter((old) => !gone.includes(old)));
    setCards(left);
    setSubmitError(undefined);
    setDeleting(undefined);
    if (editing === index) openForm(undefined, { title: "" });
    else if (editing !== undefined && editing > index) setEditing(editing - 1);
  }

  async function submit() {
    setBusy(true);
    setSubmitError(undefined);
    try {
      const described = await Promise.all(
        cards.map(async (card) =>
          withSuggestion(card, card.title, (await suggestions.current.get(card.title)) ?? undefined),
        ),
      );
      const result = await service.submitCards(code, described);
      // Stays busy, because the room update replaces this screen.
      if (result.ok) {
        clearDraft(code);
        return onSubmitted();
      }
      if (result.error === "duplicate") {
        const taken = result.duplicates.map((i) => cards[i]!.title);
        setTakenTitles((before) => [...before, ...taken]);
        setSubmitError(`Change the marked ${taken.length === 1 ? "card" : "cards"}, then submit again.`);
      } else if (result.error === "title_too_long") {
        setSubmitError(`Keep each card to ${settings.maxTitleLength} characters.`);
      } else if (result.error !== "wrong_card_count") {
        // The count can change just before this tap. The notice above already says so.
        setSubmitError(ERROR_TEXT[result.error]);
      }
    } catch {
      setSubmitError(CONNECTION_ERROR);
    }
    setBusy(false);
  }

  const cardRow = (entry: Card, i: number) => (
    <li key={i}>
      <span>
        {i + 1}. <strong>{entry.title}</strong>
        {entry.description && <small>{entry.description}</small>}
        {!entry.description && describing.includes(entry.title) && <small>Writing a description…</small>}
        {isTaken(entry) && <span className="error">{TAKEN}</span>}
      </span>
      <button
        type="button"
        className="small"
        aria-label={`Edit ${entry.title}`}
        disabled={busy}
        onClick={() => {
          openForm(i, entry);
          titleInput.current?.focus();
        }}
      >
        Edit
      </button>
      <button
        type="button"
        className="delete"
        aria-label={`Delete ${entry.title}`}
        disabled={busy}
        onClick={() => setDeleting(i)}
      >
        ×
      </button>
    </li>
  );

  return (
    <main>
      <div className="row">
        <h1>Your cards</h1>
        <span className="count">{Math.min(cards.length, cardCount)} of {cardCount}</span>
        <HelpButton screen="cards" />
      </div>
      <p>Room <strong>{code}</strong>. Only you can see these until the game starts.</p>
      <ShareButtons code={code} />
      <section className="card row">
        <div>
          <h2>Settings</h2>
          <p>{settingsText(settings)}</p>
        </div>
        <button type="button" className="small" onClick={onOpenSettings}>Change</button>
      </section>
      {countChanged && (
        <p role="status" className="notice">Everyone now writes <strong>{cardCount} cards</strong>. Yours are still here.</p>
      )}

      {cards.length > 0 && <ol className="cards">{cards.slice(0, cardCount).map(cardRow)}</ol>}
      {missing < 0 && (
        <section className="extra">
          <h2>Extra cards ({-missing})</h2>
          <p>Not in the game. If you delete a card above, the next extra one takes its place.</p>
          <ol className="cards">{cards.slice(cardCount).map((entry, i) => cardRow(entry, cardCount + i))}</ol>
        </section>
      )}

      {isFormOpen && (
        <form className="card" onSubmit={saveCard}>
          <TextField
            ref={titleInput}
            label={`Card ${(editing ?? cards.length) + 1}`}
            placeholder="A person, place, thing or joke"
            maxLength={settings.maxTitleLength}
            value={title}
            error={titleError}
            onChange={(text) => {
              setTitle(text);
              setTitleError(undefined);
            }}
            autoFocus
          />
          <div className="field">
            <label htmlFor={descriptionId}>Description (optional)</label>
            <textarea
              id={descriptionId}
              placeholder="Leave it blank and AI writes one if it can"
              maxLength={MAX_DESCRIPTION_LENGTH}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <button className="primary">{editing === undefined ? "Add card" : "Save card"}</button>
        </form>
      )}

      <div className="footer">
        {submitError && <p role="alert" className="error">{submitError}</p>}
        <button type="button" className="primary" disabled={busy || isFormOpen} onClick={submit}>Submit</button>
        {missing > 0 && <p>Add {missing} more {missing === 1 ? "card" : "cards"} to submit.</p>}
        {missing <= 0 && editing !== undefined && <p>Save this card to submit.</p>}
      </div>
      {deleting !== undefined && cards[deleting] && (
        <ConfirmDialog
          title={`Delete ${cards[deleting].title}?`}
          text={missing < 0 ? "You still have enough cards." : "You'll need to write another one before the game can start."}
          cancelLabel="Cancel"
          confirmLabel="Delete"
          onConfirm={() => deleteCard(deleting)}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </main>
  );
}

/** The card with this description, if it has this title and no description yet. */
function withSuggestion(card: Card, title: string, description: string | undefined): Card {
  return description && card.title === title && !card.description ? { ...card, description } : card;
}
