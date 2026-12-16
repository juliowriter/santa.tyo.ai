import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { LOCALES, LOCALE_COOKIE, parseAcceptLanguage, resolveLocale, type Locale } from "./locales";

/** Locale: explicit getTranslations({locale}) (e.g. a video's own language) → cookie (language switch) → Accept-Language → en. Country (price) is separate. */
export default getRequestConfig(async ({ locale: explicit }) => {
  let locale: Locale;
  if (explicit && (LOCALES as readonly string[]).includes(explicit)) locale = explicit as Locale;
  else {
    const h = await headers();
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    locale = resolveLocale([cookie, ...parseAcceptLanguage(h.get("accept-language"))]);
  }
  return { locale, timeZone: "UTC", messages: (await import(`../../messages/${locale}.json`)).default };
});
