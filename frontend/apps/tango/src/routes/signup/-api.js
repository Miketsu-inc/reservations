export const RESEND_COOLDOWN_SECONDS = 60;
export const EMAIL_TAKEN_ERROR =
  "An account with this email already exists. Log in instead.";
export const PHONE_TAKEN_ERROR =
  "This phone number is already used by another account.";
export const CONNECTION_ERROR =
  "Couldn't reach the server. Check your connection and try again.";

export async function postSignup(path, body) {
  let response;
  try {
    response = await fetch(`/api/v1/auth/users${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: { message: CONNECTION_ERROR } };
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: result.error?.code,
        message: result.error?.message ?? "Something went wrong, try again.",
      },
    };
  }

  return { ok: true, data: result.data };
}
