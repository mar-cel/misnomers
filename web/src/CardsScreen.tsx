import {
  cleanCard,
  isSameTitle,
  MAX_AI_CARDS,
  MAX_DESCRIPTION_LENGTH,
  type Card,
  type CardsError,
  type GameSettings,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BackButton } from "./BackButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { loadDraft, saveDraft } from "./draft";
import { HelpButton } from "./HelpButton";
import { CardsIcon, CautionIcon, CheckIcon, CrossIcon, PencilIcon, PlusIcon, SparkleIcon } from "./Icons";
import { Logo } from "./Logo";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";
import { Toast } from "./Toast";

const ERROR_TEXT: Record<Exclude<CardsError, "title_too_long">, string> = {
  game_started: "This game has already started.",
  not_in_room: "You're not in this room any more. Join again.",
  wrong_card_count: "You have too many cards. Delete one first.",
  title_required: "Write something on this card.",
  description_too_long: `Keep each description to ${MAX_DESCRIPTION_LENGTH} characters.`,
};

const NO_AI_CARD = "AI couldn't write a card. Try again, or write your own.";
const TOAST_MS = 3000;

const TAKEN = "Someone already wrote this one.";

interface Props {
  service: RoomService;
  code: string;
  settings: GameSettings;
  savedCards: Card[];
  aiCardsUsed: number;
  onBack: () => void;
}

/** Every card is saved right away, so there's nothing to submit. */
export function CardsScreen({ service, code, settings, savedCards, aiCardsUsed, onBack }: Props) {
  const cardCount = settings.cardsPerPlayer;
  const hasAi = service.hasAi && settings.aiHelp;
  const [draft] = useState(() => loadDraft(code));
  const [firstCount] = useState(cardCount);
  const [cards, setCards] = useState(savedCards);
  const [oldTitle, setOldTitle] = useState(draft?.oldTitle); // of the card in the form, if it's not a new one
  const [title, setTitle] = useState(draft?.title ?? "");
  const [description, setDescription] = useState(draft?.description ?? "");
  const [isNewOpen, setNewOpen] = useState(title !== "" || description !== ""); // the form for a new card
  const [titleError, setTitleError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [deleting, setDeleting] = useState<Card>(); // the one the pop-up asks about
  const [busy, setBusy] = useState(false);
  const [describing, setDescribing] = useState<string[]>([]); // titles AI is writing a description for
  const [isWriting, setWriting] = useState(false); // AI is writing a whole card
  const [aiCardsLeft, setAiCardsLeft] = useState(MAX_AI_CARDS - aiCardsUsed);
  const [showsLeft, setShowsLeft] = useState(false); // the toast
  const aiDescriptions = useRef(new Map<string, string>()); // and the titles AI wrote them for
  const titleInput = useRef<HTMLTextAreaElement>(null);

  // Saved on every change, so going back or a refresh never costs anyone a half-written card.
  useEffect(() => saveDraft(code, { title, description, oldTitle }), [code, title, description, oldTitle]);

  useEffect(() => {
    if (!showsLeft) return;
    const timer = setTimeout(() => setShowsLeft(false), TOAST_MS);
    return () => clearTimeout(timer);
  }, [showsLeft, aiCardsLeft]);

  const missing = cardCount - cards.length;
  const oldPlace = cards.findIndex((card) => card.title === oldTitle); // -1 for a new card
  const isEditing = oldPlace >= 0;
  const isAdding = missing > 0 && !isEditing && (isNewOpen || cards.length === 0);
  // Someone may turn the duplicate check off while this shows.
  const shownError = titleError === TAKEN && !settings.duplicateCheck ? undefined : titleError;

  /** For a new card, or in place of the one to edit. */
  function openForm(card?: Card) {
    setNewOpen(!card);
    setOldTitle(card?.title);
    setTitle(card?.title ?? "");
    setDescription(card?.description ?? "");
    setTitleError(undefined);
    setSaveError(undefined);
  }

  function closeForm() {
    openForm();
    setNewOpen(false);
  }

  /** Has AI describe a card without a description. Our function saves it too, so nobody waits for it. */
  async function describe(cardTitle: string) {
    setDescribing((before) => [...before, cardTitle]);
    const text = await service.suggestDescription(code, cardTitle).catch(() => null);
    setDescribing((before) => before.filter((other) => other !== cardTitle));
    if (!text) return;
    aiDescriptions.current.set(text, cardTitle);
    // The card may have changed or gone while AI was writing.
    setCards((now) =>
      now.map((card) => (card.title === cardTitle && !card.description ? { ...card, description: text } : card)),
    );
  }

  /** Fills in the empty form, so people can change the card before they save it. */
  async function writeCard() {
    (document.activeElement as HTMLElement | null)?.blur(); // Closes the keyboard, which would hide the toast.
    setBusy(true);
    setWriting(true);
    setTitleError(undefined);
    setSaveError(undefined);
    const written = await service.writeCard(code).catch(() => null);
    setBusy(false);
    setWriting(false);
    if (!written) return setSaveError(NO_AI_CARD);
    const { card, left } = written;
    setNewOpen(true);
    setTitle(card.title);
    setDescription(card.description ?? "");
    if (card.description) aiDescriptions.current.set(card.description, card.title);
    setAiCardsLeft(left);
    setShowsLeft(true);
  }

  async function saveCard(event: FormEvent) {
    event.preventDefault();
    if (busy || shownError) return;
    const entry = cleanCard({ title, description });
    if (entry.title === "") return setTitleError(ERROR_TEXT.title_required);
    if (cards.some((other, i) => i !== oldPlace && isSameTitle(other.title, entry.title))) {
      return setTitleError("You already wrote this one.");
    }
    const old = cards[oldPlace];
    const isRenamed = entry.title !== old?.title;
    // What AI wrote for the old title doesn't fit the new one.
    const describedTitle = aiDescriptions.current.get(entry.description ?? "");
    if (isRenamed && describedTitle !== undefined && describedTitle !== entry.title) {
      delete entry.description;
    }

    setBusy(true);
    setSaveError(undefined);
    titleInput.current?.focus(); // Now, so an iPhone keeps its keyboard open if the title is taken.
    const error = await service.saveCard(code, entry, old?.title).then(
      (result) => (result.ok ? undefined : result.error),
      () => "offline" as const,
    );
    setBusy(false);
    if (error === "duplicate") return setTitleError(TAKEN);
    if (error === "title_too_long") return setTitleError(`Keep each card to ${settings.maxTitleLength} characters.`);
    if (error) return setSaveError(error === "offline" ? CONNECTION_ERROR : ERROR_TEXT[error]);

    setCards((now) => (old ? now.map((card) => (card.title === old.title ? entry : card)) : [...now, entry]));
    closeForm();
    // Clearing the description of a card keeps it blank.
    if (hasAi && isRenamed && !entry.description) void describe(entry.title);
  }

  async function deleteCard(card: Card) {
    await service.deleteCards(code, [card.title]);
    setCards((now) => now.filter((other) => other.title !== card.title));
    setDeleting(undefined);
    if (card.title === oldTitle) closeForm();
  }

  const form = (
    <form className="one-card new-card" onSubmit={saveCard}>
      <TextField
        ref={titleInput}
        label="Title"
        placeholder={isWriting ? "Writing a card…" : "A person, place, thing or joke"}
        maxLength={settings.maxTitleLength}
        value={title}
        error={shownError}
        onChange={(text) => {
          setTitle(text);
          setTitleError(undefined);
        }}
        readOnly={busy}
        autoFocus
      />
      <TextField
        multiline
        label="Description"
        placeholder={`Help others who don't know what this is${hasAi ? ", otherwise AI will try" : ""}`}
        maxLength={MAX_DESCRIPTION_LENGTH}
        value={description}
        onChange={setDescription}
        readOnly={busy}
      />
      {saveError && <p role="alert" className="error">{saveError}</p>}
      <div className="form-buttons">
        {hasAi && !isEditing && title === "" && description === "" && (
          <button
            type="button"
            className="round write"
            aria-label="Write a card with AI"
            disabled={busy || aiCardsLeft <= 0}
            onClick={() => void writeCard()}
          >
            <SparkleIcon />
          </button>
        )}
        {cards.length > 0 && (
          <button type="button" className="round" aria-label="Cancel" disabled={busy} onClick={closeForm}><CrossIcon /></button>
        )}
        <button className="round primary" aria-label={isEditing ? "Save card" : "Create card"} disabled={busy || shownError !== undefined}>
          <CheckIcon />
        </button>
      </div>
    </form>
  );

  const cardRow = (entry: Card) => (
    <li key={entry.title} className="one-card">
      <strong>{entry.title}</strong>
      <button
        type="button"
        className="plain"
        aria-label={`Edit ${entry.title}`}
        disabled={busy}
        onClick={() => openForm(entry)}
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        className="plain"
        aria-label={`Delete ${entry.title}`}
        disabled={busy}
        onClick={() => setDeleting(entry)}
      >
        <CrossIcon />
      </button>
      {entry.description && <small>{entry.description}</small>}
      {!entry.description && describing.includes(entry.title) && <small>Writing a description…</small>}
    </li>
  );

  const cardOrForm = (entry: Card) => (isEditing && entry.title === oldTitle ? <li key={entry.title}>{form}</li> : cardRow(entry));

  const written = Math.min(cards.length, cardCount);
  return (
    <main>
      <div className="row">
        <BackButton onClick={onBack} />
        <Logo />
        <HelpButton screen="cards" hasAi={hasAi} />
      </div>
      <h1 className="cards-title">
        Your cards
        <span className="counts">
          <span role="img" aria-label={`${written} of ${cardCount}`}><CardsIcon />{written}/{cardCount}</span>
        </span>
      </h1>
      <p className="warning"><CautionIcon />Don't share with other players</p>
      {cardCount !== firstCount && (
        <p role="status" className="notice">Everyone now writes <strong>{cardCount} cards</strong>. Yours are still here.</p>
      )}

      {cards.length > 0 && <ol className="one-cards">{cards.slice(0, cardCount).map(cardOrForm)}</ol>}
      {missing < 0 && (
        <section className="extra">
          <h2>Extra cards ({-missing})</h2>
          <p>Not in the game. If you delete a card above, the next extra one takes its place.</p>
          <ol className="one-cards">{cards.slice(cardCount).map(cardOrForm)}</ol>
        </section>
      )}

      {isAdding && form}
      {!isAdding && !isEditing && missing > 0 && (
        <button type="button" className="round primary add-card" aria-label="Add a card" onClick={() => openForm()}><PlusIcon /></button>
      )}

      <Toast>
        {showsLeft && (
          <span key={aiCardsLeft}>
            <SparkleIcon />{aiCardsLeft || "No"} AI {aiCardsLeft === 1 ? "card" : "cards"} left for you this game
          </span>
        )}
      </Toast>

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.title}?`}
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
