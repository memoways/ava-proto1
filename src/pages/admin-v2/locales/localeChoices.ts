import { LOCALE_ADMIN_NAMES, TRANSLATABLE_LOCALES } from "@/services/locale";

/** Every language but French, which is never translated. */
export const LOCALE_CHOICES = TRANSLATABLE_LOCALES.map((value) => ({ value, label: LOCALE_ADMIN_NAMES[value] }));
