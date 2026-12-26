import {
  cleanCard,
  isSameTitle,
  MAX_DESCRIPTION_LENGTH,
  type Card,
  type CardsError,
  type GameSettings,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { BackButton } from "./BackButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { loadDraft, saveDraft } from "./draft";
import { HelpButton } from "./HelpButton";
import { CardsIcon, CautionIcon, CrossIcon, PencilIcon } from "./Icons";
import { Logo } from "./Logo";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";

const ERROR_TEXT: Record<Exclude<CardsError, "title_too_long">, string> = {
  game_started: "This game has already started.",
  not_in_room: "You're not in this room any more. Join again.",
  wrong_card_count: "You have too many cards. Delete one first.",
  title_required: "Write something on this card.",
  description_too_long: `Keep each description to ${MAX_DESCRIPTION_LENGTH} characters.`,
};

const TAKEN = "Someone already wrote this one.";

interface Props {
  service: RoomService;
  code: string;
  settings: GameSettings;
  savedCards: Card[];
  onBack: () => void;
}

/** Every card is saved right away, so there's nothing to submit. */
export function CardsScreen({ service, code, settings, savedCards, onBack }: Props) {
  const cardCount = settings.cardsPerPlayer;
  const hasAi = service.hasAi && settings.aiHelp;
  const [draft] = useState(() => loadDraft(code));
  const [firstCount] = useState(cardCount);
  const [cards, setCards] = useState(savedCards);
  const [oldTitle, setOldTitle] = useState(draft?.oldTitle); // of the card in the form, if it's not a new one
  const [title, setTitle] = useState(draft?.title ?? "");
  const [description, setDescription] = useState(draft?.description ?? "");
  const [titleError, setTitleError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [deleting, setDeleting] = useState<Card>(); // the one the pop-up asks about
  const [busy, setBusy] = useState(false);
  const [describing, setDescribing] = useState<string[]>([]); // titles AI is writing a description for
  const aiDescriptions = useRef(new Set<string>());
  const titleInput = useRef<HTMLInputElement>(null);
  const descriptionId = useId();

  // Saved on every change, so going back or a refresh never costs anyone a half-written card.
  useEffect(() => saveDraft(code, { title, description, oldTitle }), [code, title, description, oldTitle]);

  const missing = cardCount - cards.length;
  const oldPlace = cards.findIndex((card) => card.title === oldTitle); // -1 for a new card
  const isEditing = oldPlace >= 0;
  const isFormOpen = missing > 0 || isEditing;
  // Someone may turn the duplicate check off while this shows.
  const shownError = titleError === TAKEN && !settings.duplicateCheck ? undefined : titleError;

  function openForm(card?: Card) {
    setOldTitle(card?.title);
    setTitle(card?.title ?? "");
    setDescription(card?.description ?? "");
    setTitleError(undefined);
    setSaveError(undefined);
  }

  /** Has AI describe a card without a description. Our function saves it too, so nobody waits for it. */
  async function describe(cardTitle: string) {
    setDescribing((before) => [...before, cardTitle]);
    const text = await service.suggestDescription(code, cardTitle).catch(() => null);
    setDescribing((before) => before.filter((other) => other !== cardTitle));
    if (!text) return;
    aiDescriptions.current.add(text);
    // The card may have changed or gone while AI was writing.
    setCards((now) =>
      now.map((card) => (card.title === cardTitle && !card.description ? { ...card, description: text } : card)),
    );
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
    if (isRenamed && entry.description === old?.description && aiDescriptions.current.has(entry.description ?? "")) {
      delete entry.description;
    }

    setBusy(true);
    setSaveError(undefined);
    titleInput.current?.focus(); // Now, because an iPhone only keeps its keyboard open during the tap.
    const error = await service.saveCard(code, entry, old?.title).then(
      (result) => (result.ok ? undefined : result.error),
      () => "offline" as const,
    );
    setBusy(false);
    if (error === "duplicate") return setTitleError(TAKEN);
    if (error === "title_too_long") return setTitleError(`Keep each card to ${settings.maxTitleLength} characters.`);
    if (error) return setSaveError(error === "offline" ? CONNECTION_ERROR : ERROR_TEXT[error]);

    setCards((now) => (old ? now.map((card) => (card.title === old.title ? entry : card)) : [...now, entry]));
    setOldTitle(undefined);
    // Anything typed in the meantime is for the next card.
    setTitle((now) => (now === title ? "" : now));
    setDescription((now) => (now === description ? "" : now));
    // Clearing the description of a card keeps it blank.
    if (hasAi && isRenamed && !entry.description) void describe(entry.title);
  }

  async function deleteCard(card: Card) {
    await service.deleteCards(code, [card.title]);
    setCards((now) => now.filter((other) => other.title !== card.title));
    setDeleting(undefined);
    if (card.title === oldTitle) openForm();
  }

  const cardRow = (entry: Card) => (
    <li key={entry.title}>
      <span>
        <strong>{entry.title}</strong>
        {entry.description && <small>{entry.description}</small>}
        {!entry.description && describing.includes(entry.title) && <small>Writing a description…</small>}
      </span>
      <button
        type="button"
        className="plain"
        aria-label={`Edit ${entry.title}`}
        disabled={busy}
        onClick={() => {
          openForm(entry);
          titleInput.current?.focus();
        }}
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
    </li>
  );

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

      {cards.length > 0 && <ol className="list">{cards.slice(0, cardCount).map(cardRow)}</ol>}
      {missing < 0 && (
        <section className="extra">
          <h2>Extra cards ({-missing})</h2>
          <p>Not in the game. If you delete a card above, the next extra one takes its place.</p>
          <ol className="list">{cards.slice(cardCount).map(cardRow)}</ol>
        </section>
      )}

      {isFormOpen && (
        <form className="card new-card" onSubmit={saveCard}>
          <TextField
            ref={titleInput}
            label={`Card ${(isEditing ? oldPlace : cards.length) + 1}`}
            placeholder="A person, place, thing or joke"
            maxLength={settings.maxTitleLength}
            value={title}
            error={shownError}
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
              placeholder={hasAi ? "Description, or let AI write it" : "Helps people who don't know it"}
              maxLength={MAX_DESCRIPTION_LENGTH}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          {saveError && <p role="alert" className="error">{saveError}</p>}
          <button className="primary" disabled={busy || shownError !== undefined}>
            {busy ? "Saving…" : isEditing ? "Save card" : "Create card"}
          </button>
        </form>
      )}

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
