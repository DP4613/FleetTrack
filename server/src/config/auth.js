export const authCookieName = "fleettrack_session";
export const authCookieMaxAgeMs = 8 * 60 * 60 * 1000;

export function getAuthSecret() {
  const secret = process.env.AUTH_TOKEN_SECRET;
  if (!secret || secret.length < 32 || isPlaceholderValue(secret)) {
    throw new Error(
      "AUTH_TOKEN_SECRET must be set to a non-placeholder value of at least 32 characters."
    );
  }
  return secret;
}

export function isPlaceholderValue(value) {
  return /^(?:replace(?:[-_ ]with)?|change[-_ ]?me|your[-_ ]|example|sample|placeholder)(?:[-_ ].*)?$/i.test(
    value.trim()
  );
}

export function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: authCookieMaxAgeMs
  };
}
