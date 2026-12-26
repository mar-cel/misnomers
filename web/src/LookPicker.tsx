import { useState } from "react";
import { getLook, type Look, setLook } from "./look";

const LOOKS: Record<Look, string> = {
  phone: "Same as phone",
  light: "Light",
  dark: "Dark",
};

/** Changes this phone only, so it's in Help and not in the room's Settings. */
export function LookPicker() {
  const [look, setChosen] = useState(getLook);

  function choose(next: Look) {
    setLook(next);
    setChosen(next);
  }

  return (
    <fieldset className="look">
      <legend>Colors on this phone</legend>
      {(Object.keys(LOOKS) as Look[]).map((option) => (
        <label key={option}>
          <input type="radio" name="look" checked={option === look} onChange={() => choose(option)} />
          {LOOKS[option]}
        </label>
      ))}
    </fieldset>
  );
}
