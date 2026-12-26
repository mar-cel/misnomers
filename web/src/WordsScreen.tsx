import {
  cleanWord,
  MAX_DESCRIPTION_LENGTH,
  MAX_WORD_LENGTH,
  type WordEntry,
  WORDS_PER_PLAYER,
  type WordsError,
} from "@misnomers/shared";
import { type FormEvent, useId, useRef, useState } from "react";
import { CONNECTION_ERROR, type RoomService } from "./roomService";
import { TextField } from "./TextField";

const ERROR_TEXT: Record<WordsError, string> = {
  game_started: "This game has already started.",
  not_in_room: "You're not in this room any more. Join again.",
  wrong_word_count: `Write ${WORDS_PER_PLAYER} words.`,
  word_required: "One of your words is blank.",
  word_too_long: `Keep each word to ${MAX_WORD_LENGTH} characters.`,
  description_too_long: `Keep each description to ${MAX_DESCRIPTION_LENGTH} characters.`,
};

interface Props {
  service: RoomService;
  code: string;
  savedWords?: WordEntry[];
  onSubmitted: () => void;
}

/** Words stay on this phone until the player submits them all. */
export function WordsScreen({ service, code, savedWords = [], onSubmitted }: Props) {
  const [words, setWords] = useState(savedWords);
  const [editing, setEditing] = useState<number>(); // which word is in the form, if not a new one
  const [word, setWord] = useState("");
  const [description, setDescription] = useState("");
  const [wordError, setWordError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const wordInput = useRef<HTMLInputElement>(null);
  const descriptionId = useId();

  const missing = WORDS_PER_PLAYER - words.length;
  const isFormOpen = missing > 0 || editing !== undefined;

  function openForm(index: number | undefined, entry: WordEntry) {
    setEditing(index);
    setWord(entry.word);
    setDescription(entry.description ?? "");
    setWordError(undefined);
  }

  function saveWord(event: FormEvent) {
    event.preventDefault();
    const entry = cleanWord({ word, description });
    if (entry.word === "") {
      setWordError("Enter a word.");
      return;
    }
    setWords(editing === undefined ? [...words, entry] : words.map((old, i) => (i === editing ? entry : old)));
    openForm(undefined, { word: "" });
    wordInput.current?.focus();
  }

  async function submit() {
    setBusy(true);
    setSubmitError(undefined);
    try {
      const result = await service.submitWords(code, words);
      // Stays busy, because the room update replaces this screen.
      if (result.ok) return onSubmitted();
      setSubmitError(ERROR_TEXT[result.error]);
    } catch {
      setSubmitError(CONNECTION_ERROR);
    }
    setBusy(false);
  }

  return (
    <main>
      <div className="row">
        <h1>Your words</h1>
        <span>{words.length} of {WORDS_PER_PLAYER}</span>
      </div>
      <p>Room <strong>{code}</strong>. Only you can see these until the game starts.</p>

      {words.length > 0 && (
        <ol className="words">
          {words.map((entry, i) => (
            <li key={i}>
              <span>{i + 1}. <strong>{entry.word}</strong></span>
              <button
                type="button"
                className="small"
                aria-label={`Edit ${entry.word}`}
                disabled={busy}
                onClick={() => {
                  openForm(i, entry);
                  wordInput.current?.focus();
                }}
              >
                Edit
              </button>
            </li>
          ))}
        </ol>
      )}

      {isFormOpen && (
        <form className="card" onSubmit={saveWord}>
          <TextField
            ref={wordInput}
            label={`Word ${(editing ?? words.length) + 1}`}
            placeholder="A person, place, thing or joke"
            maxLength={MAX_WORD_LENGTH}
            value={word}
            error={wordError}
            onChange={(text) => {
              setWord(text);
              setWordError(undefined);
            }}
            autoFocus
          />
          <div className="field">
            <label htmlFor={descriptionId}>Description (optional)</label>
            <textarea
              id={descriptionId}
              placeholder="Helps the clue giver if they don't know it"
              maxLength={MAX_DESCRIPTION_LENGTH}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <button className="primary">{editing === undefined ? "Add word" : "Save word"}</button>
        </form>
      )}

      <div className="footer">
        {submitError && <p role="alert" className="error">{submitError}</p>}
        <button type="button" className="primary" disabled={busy || isFormOpen} onClick={submit}>Submit</button>
        {missing > 0 && <p>Add {missing} more {missing === 1 ? "word" : "words"} to submit.</p>}
        {missing === 0 && editing !== undefined && <p>Save this word to submit.</p>}
      </div>
    </main>
  );
}
