const STORAGE_KEY = "invite-code";

export const isInviteCode = (code: unknown): code is string =>
  typeof code === "string" && /^[A-Za-z0-9]{4,20}$/.test(code);

// The browser can refuse storage, for example in private mode. An invite is
// then lost, which must never stop someone from signing up.
export const saveInviteCode = (code: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {}
};

export const readInviteCode = (): string | null => {
  try {
    const code = localStorage.getItem(STORAGE_KEY);
    return isInviteCode(code) ? code : null;
  } catch {
    return null;
  }
};

export const forgetInviteCode = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
};
