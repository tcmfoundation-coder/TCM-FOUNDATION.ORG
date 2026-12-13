// The digit buffer behind the segmented one-time-code input.
//
// Kept as pure functions rather than component state because the interesting
// behaviour is all edge cases — autofill delivering six digits into one box,
// a paste that lands on the fourth box, a backspace on an empty field, a
// letter typed where a digit belongs — and each one is checkable here in
// milliseconds instead of needing a browser to observe.

export const OTP_LENGTH = 6;

export type OtpSlots = readonly string[];

export interface OtpEdit {
  slots: string[];
  /** Box that should hold focus once the edit is applied. */
  focusIndex: number;
}

export function emptyOtp(length: number = OTP_LENGTH): string[] {
  return Array.from({ length }, () => "");
}

/** Everything a real person can get into the field that the backend accepts. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function otpCode(slots: OtpSlots): string {
  return slots.join("");
}

export function isOtpComplete(slots: OtpSlots): boolean {
  return slots.length === OTP_LENGTH && slots.every((slot) => slot !== "");
}

function fillFrom(slots: OtpSlots, start: number, digits: string): OtpEdit {
  const next = [...slots];
  for (let offset = 0; offset < digits.length; offset += 1) {
    const target = start + offset;
    if (target >= next.length) break;
    next[target] = digits[offset];
  }
  // Land on the last box that received something, so a six-digit autofill ends
  // on the sixth box rather than jumping past the row.
  return { slots: next, focusIndex: Math.min(start + digits.length, next.length - 1) };
}

/**
 * Whatever the field now reports as its value — one digit from a keystroke, or
 * the whole code when a password manager or iOS SMS autofill writes six at once.
 * Non-digits contribute nothing, which is how letters and punctuation are
 * rejected without a keydown handler that would also block IME and dead keys.
 */
export function inputDigit(slots: OtpSlots, index: number, value: string): OtpEdit {
  const digits = digitsOnly(value);
  if (!digits) return { slots: [...slots], focusIndex: index };
  return fillFrom(slots, index, digits);
}

/**
 * A pasted code belongs to the whole field, not the box it happened to land on:
 * six digits always distribute from the first box. Fewer than six keep the
 * caret's position, so copying "456" into box 4 fills the tail of the row.
 */
export function pasteSlots(slots: OtpSlots, index: number, pasted: string): OtpEdit {
  const digits = digitsOnly(pasted);
  if (!digits) return { slots: [...slots], focusIndex: index };
  return fillFrom(slots, digits.length >= slots.length ? 0 : index, digits);
}

/**
 * Backspace on a filled box clears only that box, so one mistyped digit is
 * correctable without disturbing the five around it. On an empty box it walks to
 * the previous digit and clears that instead, which is the behaviour people
 * expect from a row of single-character fields.
 */
export function eraseBackward(slots: OtpSlots, index: number): OtpEdit {
  const next = [...slots];
  if (next[index]) {
    next[index] = "";
    return { slots: next, focusIndex: index };
  }
  if (index > 0) {
    next[index - 1] = "";
    return { slots: next, focusIndex: index - 1 };
  }
  return { slots: next, focusIndex: 0 };
}

export function eraseForward(slots: OtpSlots, index: number): OtpEdit {
  const next = [...slots];
  next[index] = "";
  return { slots: next, focusIndex: index };
}
