import type messages from "../../messages/en.json";

// Typed message keys: a missing or misspelt key fails the type check.
declare module "next-intl" {
  interface AppConfig {
    Locale: "en";
    Messages: typeof messages;
  }
}
