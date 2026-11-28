import {
  DEFAULT_SERVER_ERROR,
  getDefaultMessage,
  NETWORK_ERROR,
  resolveServerError,
  revalidateOnChange,
  validateOnSubmit,
} from "@reservations/components/formValidation.js";
import { describe, expect, it } from "vitest";

// Mimics the parts of an <input> the validation reads
function fakeInput({ value = "", required, ...attrs } = {}) {
  const input = { type: "text", minLength: -1, maxLength: -1, ...attrs, value };
  const validity = {
    valueMissing: !!required && value === "",
    typeMismatch:
      input.type === "email" && value !== "" && !/^\S+@\S+$/.test(value),
    patternMismatch:
      !!input.pattern &&
      value !== "" &&
      !new RegExp(`^(?:${input.pattern})$`).test(value),
  };

  return {
    ...input,
    validity: {
      ...validity,
      valid: !Object.values(validity).some(Boolean),
    },
  };
}

function field(name, attrs, validate) {
  return { name, input: fakeInput(attrs), validate };
}

describe("getDefaultMessage", () => {
  it.each([
    ["email", "Enter your email address"],
    ["password", "Enter your password"],
    ["tel", "Enter your phone number"],
    ["text", "This field is required"],
  ])("asks for a missing %s", (type, message) => {
    expect(getDefaultMessage(fakeInput({ type, required: true }))).toBe(
      message
    );
  });

  it("rejects an invalid email address", () => {
    const input = fakeInput({ type: "email", value: "name" });

    expect(getDefaultMessage(input)).toBe("Enter a valid email address");
  });

  it("uses the email message for an email pattern mismatch", () => {
    const input = fakeInput({
      type: "email",
      value: "name@example",
      pattern: "\\S+@\\S+\\.\\S+",
    });

    expect(getDefaultMessage(input)).toBe("Enter a valid email address");
  });

  it("uses the title for other pattern mismatches", () => {
    const input = fakeInput({
      value: "abc",
      pattern: "[0-9]+",
      title: "Use only digits",
    });

    expect(getDefaultMessage(input)).toBe("Use only digits");
  });

  // The browser only flags tooShort after a user edit, so prefilled values
  // have to be caught by the length check
  it("checks the minimum length without the browser's tooShort", () => {
    const input = fakeInput({ type: "password", value: "short", minLength: 8 });

    expect(input.validity.valid).toBe(true);
    expect(getDefaultMessage(input)).toBe("Use at least 8 characters");
  });

  it("checks the maximum length", () => {
    const input = fakeInput({ value: "abcdef", maxLength: 5 });

    expect(getDefaultMessage(input)).toBe("Use at most 5 characters");
  });

  it("leaves an empty optional field with a minimum length alone", () => {
    expect(getDefaultMessage(fakeInput({ minLength: 8 }))).toBeUndefined();
  });

  it("returns nothing for a valid value", () => {
    const input = fakeInput({ type: "email", value: "name@example.com" });

    expect(getDefaultMessage(input)).toBeUndefined();
  });
});

describe("validateOnSubmit", () => {
  it("checks every field", () => {
    const fields = [
      field("email", { type: "email", required: true }),
      field("password", { type: "password", required: true }),
    ];

    expect(validateOnSubmit(fields, {})).toEqual({
      email: "Enter your email address",
      password: "Enter your password",
    });
  });

  it("lets validate override the default message", () => {
    const fields = [
      field("password", { type: "password", required: true }, () => "Custom"),
    ];

    expect(validateOnSubmit(fields, { password: "" })).toEqual({
      password: "Custom",
    });
  });

  it("passes every value to validate", () => {
    const fields = [
      field("password", { value: "secret123" }),
      field("confirm", { value: "secret124" }, (value, values) =>
        value !== values.password ? "Passwords don't match" : undefined
      ),
    ];
    const values = { password: "secret123", confirm: "secret124" };

    expect(validateOnSubmit(fields, values)).toEqual({
      confirm: "Passwords don't match",
    });
  });

  it("skips fields the browser doesn't validate", () => {
    const fields = [
      {
        name: "email",
        input: { ...fakeInput({ required: true }), willValidate: false },
        validate: () => "Custom",
      },
    ];

    expect(validateOnSubmit(fields, {})).toEqual({});
  });
});

describe("revalidateOnChange", () => {
  const empty = { fieldErrors: {}, serverFieldErrors: {} };

  it("shows nothing while the user types for the first time", () => {
    const fields = [field("email", { type: "email", value: "name" })];

    expect(revalidateOnChange(empty, "email", fields, {})).toEqual(empty);
  });

  it("keeps an error while the value is still invalid", () => {
    const fields = [field("email", { type: "email", value: "name" })];
    const state = {
      fieldErrors: { email: "Enter your email address" },
      serverFieldErrors: {},
    };

    expect(revalidateOnChange(state, "email", fields, {})).toEqual({
      fieldErrors: { email: "Enter a valid email address" },
      serverFieldErrors: {},
    });
  });

  it("clears an error as soon as the value is valid", () => {
    const fields = [
      field("email", { type: "email", value: "name@example.com" }),
    ];
    const state = {
      fieldErrors: { email: "Enter a valid email address" },
      serverFieldErrors: {},
    };

    expect(revalidateOnChange(state, "email", fields, {})).toEqual(empty);
  });

  it("re-checks other shown fields that compare against the edited one", () => {
    const fields = [
      field("password", { value: "secret123" }),
      field("confirm", { value: "secret123" }, (value, values) =>
        value !== values.password ? "Passwords don't match" : undefined
      ),
    ];
    const state = {
      fieldErrors: { confirm: "Passwords don't match" },
      serverFieldErrors: {},
    };
    const values = { password: "secret123", confirm: "secret123" };

    expect(revalidateOnChange(state, "password", fields, values)).toEqual(
      empty
    );
  });

  it("doesn't start showing errors on untouched fields", () => {
    const fields = [
      field("email", { type: "email", value: "name" }),
      field("password", { type: "password", required: true }),
    ];
    const state = {
      fieldErrors: { email: "Enter a valid email address" },
      serverFieldErrors: {},
    };

    expect(revalidateOnChange(state, "email", fields, {})).toEqual({
      fieldErrors: { email: "Enter a valid email address" },
      serverFieldErrors: {},
    });
  });

  it("clears a server error once its field is edited", () => {
    const fields = [
      field("email", { type: "email", value: "other@example.com" }),
    ];
    const state = {
      fieldErrors: {},
      serverFieldErrors: { email: "This email is already used" },
    };

    expect(revalidateOnChange(state, "email", fields, {})).toEqual(empty);
  });

  it("keeps a server error while another field is edited", () => {
    const fields = [
      field("email", { type: "email", value: "taken@example.com" }),
      field("name", { value: "Jane" }),
    ];
    const state = {
      fieldErrors: {},
      serverFieldErrors: { email: "This email is already used" },
    };

    expect(revalidateOnChange(state, "name", fields, {})).toEqual(state);
  });

  it("shows a client error in place of a cleared server error", () => {
    const fields = [field("email", { type: "email", required: true })];
    const state = {
      fieldErrors: {},
      serverFieldErrors: { email: "This email is already used" },
    };

    expect(revalidateOnChange(state, "email", fields, {})).toEqual({
      fieldErrors: { email: "Enter your email address" },
      serverFieldErrors: {},
    });
  });
});

describe("resolveServerError", () => {
  const serverErrors = {
    email_not_unique: {
      field: "email",
      message: "This email is already used by another account.",
    },
    slot_unavailable: {
      message: "This time was just booked. Pick another one.",
    },
  };

  it("maps a code with a field to that field", () => {
    expect(
      resolveServerError({ code: "email_not_unique" }, serverErrors, ["email"])
    ).toEqual({
      field: "email",
      message: "This email is already used by another account.",
    });
  });

  it("maps a code without a field to the form", () => {
    expect(
      resolveServerError({ code: "slot_unavailable" }, serverErrors, ["email"])
    ).toEqual({
      field: undefined,
      message: "This time was just booked. Pick another one.",
    });
  });

  it("falls back to the form when the field isn't in the form", () => {
    expect(
      resolveServerError({ code: "email_not_unique" }, serverErrors, ["name"])
    ).toEqual({
      field: undefined,
      message: "This email is already used by another account.",
    });
  });

  it("shows the server's message for an unknown code", () => {
    expect(
      resolveServerError(
        { code: "internal_server_error", message: "An unexpected error" },
        serverErrors,
        ["email"]
      )
    ).toEqual({ message: "An unexpected error" });
  });

  it("uses a generic message for an unknown code without a message", () => {
    expect(resolveServerError({ code: "teapot" })).toEqual({
      message: DEFAULT_SERVER_ERROR,
    });
  });

  it("uses a generic message when the request never got an answer", () => {
    expect(resolveServerError(new TypeError("Failed to fetch"))).toEqual({
      message: NETWORK_ERROR,
    });
  });
});
