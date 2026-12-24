import { adminV2PageOf } from "@/services/adminV2Menu";

/** Where a tab opens in the new menu: « Voix & écoute › Écoute ». */
export function tabPlace(tabId: string): string {
  const page = adminV2PageOf(tabId);
  return page.tabs.length > 1 ? `${page.title} › ${page.tabs.find((tab) => tab.id === tabId)?.label}` : page.title;
}
