import { getRequestConfig } from "next-intl/server";

import messages from "../../messages/en.json";

/**
 * One language for now, without i18n routing. The locale is fixed rather than read from the request,
 * so pages stay prerenderable (Cache Components): next-intl only reads headers when asked for it.
 * To add a language: add messages/<locale>.json and pick the locale here (cookie, header or route).
 */
export const LOCALE = "en";

export default getRequestConfig(async () => ({
  locale: LOCALE,
  timeZone: "Europe/Bucharest",
  messages,
}));
