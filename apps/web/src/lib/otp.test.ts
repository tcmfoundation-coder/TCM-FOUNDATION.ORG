import { describe, expect, it } from "vitest";
import {
  digitsOnly,
  emptyOtp,
  eraseBackward,
  eraseForward,
  inputDigit,
  isOtpComplete,
  otpCode,
  pasteSlots,
} from "./otp";

describe("buffer state", () => {
  it("starts empty and incomplete", () => {
    const slots = emptyOtp();
    expect(slots).toEqual(["", "", "", "", "", ""]);
    expect(isOtpComplete(slots)).toBe(false);
    expect(otpCode(slots)).toBe("");
  });

  it("is complete only when every box holds a digit", () => {
    expect(isOtpComplete(["1", "2", "3", "4", "5", "6"])).toBe(true);
    expect(isOtpComplete(["1", "2", "3", "4", "5", ""])).toBe(false);
    // A short buffer is never complete, however full it looks.
    expect(isOtpComplete(["1", "2", "3"])).toBe(false);
  });
});

describe("digitsOnly", () => {
  it("keeps digits and drops everything else", () => {
    expect(digitsOnly("12a34")).toBe("1234");
    expect(digitsOnly("-=:.")).toBe("");
    // Only ASCII digits are the code's alphabet, so a fullwidth digit pasted
    // from a formatted message is dropped rather than silently accepted.
    expect(digitsOnly("１2")).toBe("2");
  });
});

describe("inputDigit", () => {
  it("places one digit and advances focus to the next box", () => {
    const edit = inputDigit(emptyOtp(), 0, "4");
    expect(otpCode(edit.slots)).toBe("4");
    expect(edit.focusIndex).toBe(1);
  });

  it("stays on the last box when the sixth digit is typed", () => {
    const edit = inputDigit(["1", "2", "3", "4", "5", ""], 5, "6");
    expect(otpCode(edit.slots)).toBe("123456");
    expect(edit.focusIndex).toBe(5);
  });

  it("replaces the digit under the caret instead of appending", () => {
    const edit = inputDigit(["1", "2", "3", "4", "5", "6"], 2, "9");
    expect(otpCode(edit.slots)).toBe("129456");
  });

  it("spreads an autofilled six-digit code across the row", () => {
    const edit = inputDigit(emptyOtp(), 0, "123456");
    expect(otpCode(edit.slots)).toBe("123456");
    expect(edit.focusIndex).toBe(5);
    expect(isOtpComplete(edit.slots)).toBe(true);
  });

  it("rejects non-digits without touching the buffer", () => {
    const slots = ["1", "2", "", "", "", ""];
    const edit = inputDigit(slots, 2, "a");
    expect(otpCode(edit.slots)).toBe("12");
    expect(edit.focusIndex).toBe(2);
  });

  it("never writes outside the row", () => {
    const edit = inputDigit(["1", "2", "3", "4", "5", ""], 5, "678");
    expect(edit.slots).toHaveLength(6);
    expect(otpCode(edit.slots)).toBe("123456");
  });
});

describe("pasteSlots", () => {
  it("distributes a full code from the first box however it was pasted", () => {
    const edit = pasteSlots(emptyOtp(), 3, "123456");
    expect(otpCode(edit.slots)).toBe("123456");
    expect(edit.focusIndex).toBe(5);
  });

  it("strips formatting a code manager or SMS body carries", () => {
    const edit = pasteSlots(emptyOtp(), 0, "TCM: 123 456 is your code");
    expect(otpCode(edit.slots)).toBe("123456");
  });

  it("keeps the caret box for a partial paste", () => {
    const edit = pasteSlots(["1", "2", "3", "", "", ""], 3, "45");
    expect(otpCode(edit.slots)).toBe("12345");
    expect(edit.focusIndex).toBe(5);
  });

  it("ignores a paste holding no digits at all", () => {
    const edit = pasteSlots(["1", "", "", "", "", ""], 1, "hello");
    expect(otpCode(edit.slots)).toBe("1");
    expect(edit.focusIndex).toBe(1);
  });
});

describe("erasing", () => {
  it("clears only the filled box under the caret", () => {
    const edit = eraseBackward(["1", "2", "3", "", "", ""], 2);
    expect(otpCode(edit.slots)).toBe("12");
    expect(edit.focusIndex).toBe(2);
  });

  it("walks back and clears the previous digit from an empty box", () => {
    const edit = eraseBackward(["1", "2", "", "", "", ""], 2);
    expect(otpCode(edit.slots)).toBe("1");
    expect(edit.focusIndex).toBe(1);
  });

  it("stays put when there is nothing left to erase", () => {
    const edit = eraseBackward(emptyOtp(), 0);
    expect(otpCode(edit.slots)).toBe("");
    expect(edit.focusIndex).toBe(0);
  });

  it("clears forward for the Delete key", () => {
    const edit = eraseForward(["1", "2", "3", "", "", ""], 1);
    expect(otpCode(edit.slots)).toBe("13");
    expect(edit.focusIndex).toBe(1);
  });
});
