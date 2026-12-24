import { describe, expect, it } from "vitest";
import {
  buildAnamSessionTokenRequest,
  buildHeyGenSessionRequest,
  buildTavusConversationRequest,
} from "../../../supabase/functions/_shared/streamingAvatarRequest";
import { resolveCallVideo, type CallVideoInput } from "../callVideoRouting";
import { describeEffectiveVoice, type EffectiveVoiceInput } from "../effectiveVoice";
import { currentEffectiveVoiceInput } from "../effectiveVoiceCurrent";
import { streamingAvatarDefaults } from "../streamingAvatar/settings";
import type { StreamingAvatarProviderId, StreamingAvatarSettings } from "../streamingAvatar/types";
import { applyLocaleAvatar, emptyLocaleAvatar, normalizeLocaleAvatar } from "./avatars";
import { defaultLocaleServicesSettings, normalizeLocaleServices, type LocaleServicesSettings } from "./services";
import type { Locale } from "./locales";

const ANAM_FACE = "11111111-1111-4111-8111-111111111111";
const ANAM_FR_VOICE = "22222222-2222-4222-8222-222222222222";
const ANAM_EN_MAX = "33333333-3333-4333-8333-333333333333";
const tavusTarget = { avaSessionId: "12345678-aaaa", palId: "p123", faceId: "f456", legacyPersona: false };

/** Stored settings as an environment has them: every provider filled in, French voices. */
const stored: StreamingAvatarSettings = {
  ...streamingAvatarDefaults,
  heygen: { ...streamingAvatarDefaults.heygen, avatarId: "heygen-face", voiceId: "heygen-fr-voice" },
  anam: { ...streamingAvatarDefaults.anam, avatarId: ANAM_FACE, voiceId: ANAM_FR_VOICE },
  tavus: { ...streamingAvatarDefaults.tavus, replicaId: "tavus-face", personaId: "pal-1" },
};

function call(provider: StreamingAvatarProviderId, locale: Locale, services: LocaleServicesSettings, patch: Partial<CallVideoInput> = {}) {
  return resolveCallVideo({
    character: "max",
    configuredMode: "streaming_avatar",
    deviceClass: "tablet",
    deviceServices: { output: "settings", avatarProvider: provider },
    avatar: stored,
    locale: { code: locale, services },
    ...patch,
  });
}

function requests(avatar: StreamingAvatarSettings) {
  return {
    heygen: buildHeyGenSessionRequest(avatar.heygen),
    anam: buildAnamSessionTokenRequest(avatar.anam),
    tavus: buildTavusConversationRequest(avatar.tavus, tavusTarget),
  };
}

function withAvatar(locale: Locale, avatar: Partial<LocaleServicesSettings[Locale]["avatar"]>): LocaleServicesSettings {
  const services = defaultLocaleServicesSettings();
  services[locale].avatar = { ...services[locale].avatar, ...avatar };
  return services;
}

describe("French avatar requests stay those of main (lot M7)", () => {
  it.each(["heygen", "anam", "tavus", "lemonslice", "nuance"] as const)("%s: same settings and same request bodies", (provider) => {
    const before = resolveCallVideo({
      character: "max",
      configuredMode: "streaming_avatar",
      deviceClass: "tablet",
      deviceServices: { output: "settings", avatarProvider: provider },
      avatar: stored,
    });
    const after = call(provider, "fr", defaultLocaleServicesSettings());
    expect(after.avatar).toEqual(before.avatar);
    expect(after.localeAvatar).toEqual({ providerFromLocale: false, voice: "unchanged" });
    expect(requests(after.avatar)).toEqual(requests(before.avatar));
  });

  it("keeps the French codes sent today", () => {
    const { avatar } = call("heygen", "fr", defaultLocaleServicesSettings());
    const built = requests(avatar);
    expect(built.heygen.ok && (built.heygen.body.avatar_persona as Record<string, unknown>).language).toBe("fr");
    expect(built.anam.ok && (built.anam.body.personaConfig as Record<string, unknown>).languageCode).toBe("fr");
    expect((built.tavus.properties as Record<string, unknown>).languages).toEqual(["fr"]);
  });
});

describe("avatar of another language", () => {
  it("sends the session language to HeyGen, Anam and Tavus", () => {
    const services = defaultLocaleServicesSettings();
    const heygen = requests(call("heygen", "en", services).avatar).heygen;
    const anam = requests(call("anam", "de", services).avatar).anam;
    const tavus = requests(call("tavus", "en", services).avatar).tavus;
    expect(heygen.ok && (heygen.body.avatar_persona as Record<string, unknown>).language).toBe("en");
    expect(anam.ok && (anam.body.personaConfig as Record<string, unknown>).languageCode).toBe("de");
    expect((tavus.properties as Record<string, unknown>).languages).toEqual(["en"]);
  });

  it("uses the character's voice of the language, else reports the fallback", () => {
    const services = withAvatar("en", { voices: { max: { heygen: "heygen-en-max" }, emma: { heygen: "heygen-en-emma" } } });
    const max = call("heygen", "en", services);
    expect(max.avatar.heygen.voiceId).toBe("heygen-en-max");
    expect(max.localeAvatar?.voice).toBe("locale");
    const anam = call("anam", "en", services);
    expect(anam.avatar.anam.voiceId).toBe(ANAM_FR_VOICE);
    expect(anam.localeAvatar?.voice).toBe("fallback");
  });

  it("reports the fallback for a PAL voice and a Nuance persona, not for Ava's own speech", () => {
    const services = defaultLocaleServicesSettings();
    expect(call("tavus", "en", services).localeAvatar?.voice).toBe("unchanged");
    expect(call("lemonslice", "en", services).localeAvatar?.voice).toBe("unchanged");
    expect(call("nuance", "de", services).localeAvatar?.voice).toBe("fallback");
    const pal = { ...stored, tavus: { ...stored.tavus, voiceSource: "tavus" as const } };
    expect(call("tavus", "en", services, { avatar: pal }).localeAvatar?.voice).toBe("fallback");
  });

  it("opens the language's service for an unlinked call, never over a character link", () => {
    const services = withAvatar("de", { provider: "tavus" });
    const unlinked = call("heygen", "de", services);
    expect(unlinked.avatar.activeProvider).toBe("tavus");
    expect(unlinked.localeAvatar?.providerFromLocale).toBe(true);
    const linkedSettings = { ...stored, characterLinks: { max: { provider: "anam" as const } } };
    const linked = call("heygen", "de", services, { avatar: linkedSettings });
    expect(linked.avatar.activeProvider).toBe("anam");
    expect(linked.localeAvatar?.providerFromLocale).toBe(false);
    expect(linked.avatar.anam.languageCode).toBe("de");
  });

  it("leaves a voice-only call voice-only", () => {
    const services = withAvatar("en", { provider: "anam" });
    const decision = call("heygen", "en", services, { configuredMode: "tts" });
    expect(decision.mode).toBe("tts");
  });

  it("describes the language effect in the admin summary", () => {
    const services = withAvatar("en", { voices: { max: { anam: ANAM_EN_MAX }, emma: {} } });
    const base = currentEffectiveVoiceInput("tablet", "max", null, {
      deviceServices: { ...defaultDevice(), avatarProvider: "anam" },
      configuredOutput: "streaming_avatar",
      avatar: stored,
      locale: "en",
      localeServices: services,
    });
    const described = describeEffectiveVoice(base as EffectiveVoiceInput);
    expect(described.voiceId).toBe(ANAM_EN_MAX);
    expect(described.summary).toContain("voix de la langue");
  });
});

function defaultDevice() {
  return currentEffectiveVoiceInput("tablet", "max", null).deviceServices;
}

describe("language avatar setting", () => {
  it("is empty by default and inherits everything", () => {
    expect(normalizeLocaleServices(undefined).en.avatar).toEqual(emptyLocaleAvatar());
    expect(normalizeLocaleAvatar({ provider: "unknown", voices: { max: { heygen: "with space" }, mona: { anam: "x" } } }))
      .toEqual(emptyLocaleAvatar());
  });

  it("keeps a known provider and trimmed voice ids per character", () => {
    expect(normalizeLocaleAvatar({ provider: "anam", voices: { emma: { anam: " v-1 ", heygen: "" } } })).toEqual({
      provider: "anam",
      voices: { max: {}, emma: { anam: "v-1" } },
    });
  });

  it("French with a voice set uses it and keeps the French code", () => {
    const settings = { ...emptyLocaleAvatar(), voices: { max: { heygen: "fr-other" }, emma: {} } };
    const applied = applyLocaleAvatar({ ...stored, activeProvider: "heygen" }, { locale: "fr", character: "max", linked: false, settings });
    expect(applied.avatar.heygen).toEqual({ ...stored.heygen, voiceId: "fr-other" });
    expect(applied.voice).toBe("locale");
  });
});
