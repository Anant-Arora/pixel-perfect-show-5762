export function allowedSession(
  expected: string,
  verified?: string,
  emailConfirmed?: string,
  active?: boolean,
) {
  return !!expected && expected === verified && !!emailConfirmed && active === true;
}
export function authLink(url: string, redirect: string) {
  const [base] = url.split("?"),
    code = new URL(url).searchParams.get("code");
  if (!code || ![redirect + "recover", redirect + "verify"].includes(base!))
    throw Error("Invalid verification link.");
  return { code, recovery: base === redirect + "recover" };
}
export const nativePicker = { open: false };
export const canRemember = (grants: Record<string, boolean>, enabled: boolean) =>
  grants.memory === true && enabled;
