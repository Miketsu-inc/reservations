// Returns the response data, or throws the API error for Form to show
export async function postSignup(path, body) {
  const response = await fetch(`/api/v1/auth/users${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) throw result.error;

  return result.data;
}
