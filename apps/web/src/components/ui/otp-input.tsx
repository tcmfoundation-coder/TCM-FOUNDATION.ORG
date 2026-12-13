"use client";

import { useEffect, useId, useRef } from "react";
import {
  eraseBackward,
  eraseForward,
  inputDigit,
  isOtpComplete,
  otpCode,
  pasteSlots,
  type OtpEdit,
  type OtpSlots,
} from "@/lib/otp";

interface OtpInputProps {
  /** Label for the row as a whole; each box gets its own positional label. */
  label: string;
  slots: OtpSlots;
  onSlotsChange: (slots: string[]) => void;
  /** Fires on every edit that leaves all boxes filled, including a correction. */
  onComplete?: (code: string) => void;
  /** Locks the digits while a verification request is in flight. */
  readOnly?: boolean;
  invalid?: boolean;
  /** Ids of the owner's hint and error nodes, joined into every box's description. */
  describedByIds?: string[];
  /** Bumped by the owner to send focus back to the first box, e.g. after a failure. */
  focusToken?: number;
}

// `min-w-0 flex-1 basis-0` is what distributes the row evenly: a plain
// `w-full` flex item asks for the whole container and only lands at one-sixth
// after shrinking, which behaves differently the moment a box grows a
// focus ring or an error tint.
const BOX = "min-w-0 flex-1 basis-0 h-12 sm:h-14 rounded-sm bg-white text-center";

const TONE = {
  invalid: "border-error bg-error/5 text-error",
  filled: "border-brand-600 bg-brand-50/60 text-brand-900 shadow-card",
  empty: "border-stone-300 text-stone-900",
};

/**
 * A one-time-code field split into single-character boxes.
 *
 * Six real inputs rather than one field painted to look segmented, because
 * everything that makes an OTP usable — advancing focus, walking back, splitting
 * a paste, correcting one digit — needs to know which box the caret is in.
 *
 * Autofill is the case that decides the shape. iOS writes an SMS code into the
 * field carrying `one-time-code`, and password managers often fill all six
 * digits at once, so only the *first* box carries that attribute and `inputDigit`
 * spreads whatever arrives across the row. Tagging every box invites a manager to
 * write "123456" into each of the six.
 */
export function OtpInput({
  label,
  slots,
  onSlotsChange,
  onComplete,
  readOnly = false,
  invalid = false,
  describedByIds,
  focusToken = 0,
}: OtpInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const groupId = useId();
  const labelId = `${groupId}-label`;
  const describedBy = describedByIds?.filter(Boolean).join(" ") || undefined;
  const length = slots.length;

  const focusBox = (index: number) => {
    boxes.current[Math.max(0, Math.min(index, length - 1))]?.focus();
  };

  // Focus is imperative, so it belongs in an effect: doing it while rendering
  // would aim at DOM nodes that the commit has not created yet. Starting the
  // count above zero is the owner's request, never the first paint — autofocus
  // on load raises a keyboard over the form on phones before anyone has read
  // the page.
  useEffect(() => {
    if (focusToken > 0) focusBox(0);
  }, [focusToken]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (edit: OtpEdit) => {
    onSlotsChange(edit.slots);
    focusBox(edit.focusIndex);
    // Reported whenever the row is full, including when a single digit was
    // corrected in an already-full row — that is exactly the "fix the one wrong
    // character" case the person is in after a rejection. Whether to spend an
    // authentication attempt on it is the owner's decision, not this field's.
    if (isOtpComplete(edit.slots)) onComplete?.(otpCode(edit.slots));
  };

  const unchanged = (next: OtpSlots) => otpCode(next) === otpCode(slots);

  const handleInput = (index: number, value: string, node: HTMLInputElement) => {
    const edit = inputDigit(slots, index, value);
    // A rejected character gives React nothing to re-render, and React does not
    // rewrite a value it believes is unchanged — so the letter would simply
    // stay in the box. Snap it back here.
    if (unchanged(edit.slots)) {
      node.value = slots[index];
      return;
    }
    commit(edit);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    const moves: Record<string, () => void> = {
      Backspace: () => commit(eraseBackward(slots, index)),
      Delete: () => commit(eraseForward(slots, index)),
      ArrowLeft: () => focusBox(index - 1),
      ArrowRight: () => focusBox(index + 1),
      Home: () => focusBox(0),
      End: () => focusBox(length - 1),
    };
    const move = moves[event.key];
    if (!move) return;
    // Backspace is prevented even when the box is empty: letting it reach the
    // browser is how a focused-but-blank OTP box turns into a page navigation.
    event.preventDefault();
    move();
  };

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      aria-disabled={readOnly || undefined}
      className="flex gap-1.5 sm:gap-2"
    >
      <span id={labelId} className="sr-only">
        {label}
      </span>
      {slots.map((slot, index) => (
        <input
          key={index}
          ref={(node) => {
            boxes.current[index] = node;
          }}
          data-otp-box
          data-filled={slot ? "true" : undefined}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          aria-readonly={readOnly || undefined}
          readOnly={readOnly}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          name={index === 0 ? "token" : undefined}
          value={slot}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => handleInput(index, event.currentTarget.value, event.currentTarget)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => {
            event.preventDefault();
            const edit = pasteSlots(slots, index, event.clipboardData.getData("text"));
            if (!unchanged(edit.slots)) commit(edit);
          }}
          onDrop={(event) => {
            // Dropping text bypasses the paste path and lands an unfiltered
            // string in a single-character field.
            event.preventDefault();
          }}
          className={`${BOX} border font-mono text-xl leading-none tabular-nums transition-[border-color,background-color,box-shadow] duration-[var(--motion-fast)] ease-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
            invalid ? TONE.invalid : slot ? TONE.filled : TONE.empty
          } ${readOnly ? "opacity-80" : "cursor-text"}`}
        />
      ))}
    </div>
  );
}
