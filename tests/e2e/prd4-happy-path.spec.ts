import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { UI_CATALOG, sourceHash } from "../../src/services/locale/catalog";

const HISTORICAL_GM_PROMPT = readFileSync(new URL("../../src/agents/fixtures/gm-published-sandbox-v7.txt", import.meta.url), "utf8");

const PROJECT_ID = "iralfqlslqndgvexixis";
const SUPABASE_ORIGIN = `https://${PROJECT_ID}.supabase.co`;
const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const CHARACTER_ID = "22222222-2222-4222-8222-222222222222";
const EMMA_CHARACTER_ID = "22222222-2222-4222-8222-222222222223";
const AVA_CHARACTER_ID = "22222222-2222-4222-8222-222222222224";
const ANONYMOUS_USER_ID = "33333333-3333-4333-8333-333333333333";
const E2E_VIDEO_ASSET_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";

const TRANSCRIPTS = [
  "Où étais-tu la dernière fois que tu as vu Ava ?",
  "Pourquoi ne fais-tu pas confiance à la police ?",
  "Quel souvenir important gardes-tu de ta sœur ?",
];

interface NetworkFakeOptions {
  incrementalOutput?: boolean;
  p2?: boolean;
  gradiumDropAt?: number;
  failMaxAt?: number;
  malformedCharacterStreamAt?: number;
  gmTarget?: "max" | "emma";
  gmStance?: "accept" | "object" | "defer";
  gmHandoffAt?: number;
  gmHandoffTurns?: number[];
  gmReferencedAssessment?: boolean;
  gmConsentRefs?: Record<number, string>;
  closingResidueAt?: number;
  historicalGmPrompt?: boolean;
  gmDeferredAt?: number;
  invalidRelationshipAt?: number;
  failGmAt?: number;
  delayGmMs?: number;
  delayTargetReadinessMs?: number;
  characterReplies?: string[];
  dropRagAt?: number;
  /** One indexed souvenir returned by the search (a « ### SOUVENIR » unit). */
  ragSouvenir?: string;
  triggerVideoAtLabel?: number;
  ttsSuccess?: boolean;
  maxResponse?: string;
  ttsBusyOnce?: boolean;
  diagnosticAdmin?: boolean;
  blockTraceUpload?: boolean;
  characterOpenings?: boolean;
  openingLines?: Partial<Record<'max' | 'emma', string>>;
  characterPortraits?: boolean;
  /** Is Ava named by the published Game Master version (choice screen), and by the one the session pins (first call)? */
  ava?: { published: boolean; pinned: boolean };
  delayCharacterResponseMs?: number;
  whisperResponse?: string;
  delayWhisperResponseMs?: number;
  handsFree?: boolean;
  skipQuestionnaire?: boolean;
  /** Conversational questionnaire (lot 2); `followUp` = proxy-llm reply ("fail" → 503). */
  conversationalQuestionnaire?: { followUp: string | null | "fail" | { choice: number } };
  delayFirstSTTFinalMs?: number;
  /** Server output setting; "streaming_avatar" makes the avatar the configured mode. */
  outputMode?: "streaming_avatar";
  /** `admin_settings.ava_llm_settings` (LLM models) served by the fake database. */
  llmSettings?: Record<string, unknown>;
  /** `admin_settings.ava_tts_settings` (ElevenLabs) served by the fake database. */
  elevenLabsSettings?: Record<string, unknown>;
  /** Other `admin_settings` rows served by the fake database (key → value). */
  extraSettings?: Record<string, unknown>;
  /** Overlay cinematic selector answer (default: the E2E video, confidence 0.9). */
  overlaySelection?: { videoId: string | null; delayMs?: number };
  /** Fields laid over the fake video row (e.g. a film extract). */
  videoFields?: Record<string, unknown>;
  /** A second video row, the first one with these fields. */
  secondVideoFields?: Record<string, unknown>;
  /** Microphone before the call. Default: already allowed, answers at once, room noise. */
  mic?: { permission?: "granted" | "prompt"; answerMs?: number; refusals?: number; dead?: boolean; capture?: boolean };
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify(body),
  });
}

async function installNetworkFakes(
  page: Page,
  transcripts: string[] = TRANSCRIPTS,
  options: NetworkFakeOptions = {},
) {
  if (options.characterPortraits) {
    await page.route('https://portraits.example/*-runtime.jpg', route =>
      route.fulfill({ path: `src/assets/characters/${route.request().url().includes('emma-') ? 'emma' : 'max'}.jpg`, contentType: 'image/jpeg' }));
  }
  let maxTurnCount = 0;
  let labelCallCount = 0;
  let followUpCallCount = 0;
  let scoreCallCount = 0;
  const syncQuestionnaireBodies: Array<Record<string, unknown>> = [];
  let gmPostTurnCount = 0;
  let overlaySelectionCount = 0;
  let toldMomentCount = 0;
  let ragCallCount = 0;
  let summaryCallCount = 0;
  let summaryLastTurn = 0;
  let simulatedNetworkDrops = 0;
  let triggeredVideoLoads = 0;
  let ttsCallCount = 0;
  const ttsTexts: string[] = [];
  const ttsModels: string[] = [];
  const ttsVoices: string[] = [];
  const characterModels: string[] = [];
  const llmModels: string[] = [];
  let posthogRequestCount = 0;
  let traceUploadStarted = 0;
  let traceUploadCompleted = 0;
  let whisperReplyCount = 0;
  let releaseTraceUpload: (() => void) | null = null;
  const blockedTraceUpload = new Promise<void>((resolve) => { releaseTraceUpload = resolve; });
  const maxMessageCounts: number[] = [];
  const characterCalls: string[] = [];
  const sessionUpdates: unknown[] = [];
  let sessionInsertCount = 0;
  const experienceEvents: Array<{ event_type: string; event_key: string; character_key?: string | null; turn_index?: number; payload: Record<string, unknown> }> = [];
  const voiceEvents: Array<Record<string, unknown>> = [];
  const gmFilmContexts: string[] = [];
  let sessionMemory: Record<string, unknown> = {};
  let sessionRow: Record<string, unknown> = {};
  let memoryLastTurn = 0;

  await page.addInitScript(({ transcripts, simulateAudio, batchAudio, handsFree, skipQuestionnaire, conversational, delayFirstSTTFinalMs, incrementalOutput, gradiumDropAt, p2, mic, micVerified }: { micVerified: boolean; mic: { permission: "granted" | "prompt"; answerMs: number; refusals: number; dead: boolean; capture: boolean }; transcripts: string[]; simulateAudio: boolean; batchAudio: boolean; handsFree: boolean; skipQuestionnaire: boolean; conversational: boolean; delayFirstSTTFinalMs: number; incrementalOutput: boolean; gradiumDropAt: number; p2: boolean }) => {
    if (micVerified) localStorage.setItem("ava_mic_verified", "1");
    let websocketIndex = 0;
    let gradiumIndex = 0;
    type E2ETestWindow = Window & {
      __e2eLongAudio?: boolean;
      __e2eMicRequests?: number;
      __e2eLongAudioMs?: number;
      __e2eAudioState?: { ended: number; paused: number };
      __e2eNativeVideoState?: { playing: boolean; playCount: number; pauseCount: number };
      /** Fake play() also emits « playing » (overlay cinematics wait for real playback). */
      __e2eVideoPlayingEvent?: boolean;
      __e2eSTTFinals?: number;
      __e2eSay?: (text: string) => void;
      __e2eGradiumTexts?: string[];
      __e2eGradiumSetups?: number;
      __e2eGradiumEos?: number;
      __e2eSpeech?: (voiced: boolean) => void;
      __e2eRecognize?: (text: string) => void;
      __e2eLoseMicrophone?: () => void;
    };
    const testWindow = window as E2ETestWindow;
    // These scenarios exercise the PRD4 flow after a successful public gate.
    // Keep the production gate enabled while reproducing its tab-scoped unlock.
    sessionStorage.setItem("ava:public-access:unlocked", "1");
    testWindow.__e2eNativeVideoState = { playing: false, playCount: 0, pauseCount: 0 };
    Object.defineProperty(HTMLMediaElement.prototype, "play", {
      configurable: true,
      value() {
        if (this instanceof HTMLVideoElement && !this.hasAttribute("data-wake-lock") && testWindow.__e2eNativeVideoState) {
          testWindow.__e2eNativeVideoState.playing = true;
          testWindow.__e2eNativeVideoState.playCount += 1;
          if (testWindow.__e2eVideoPlayingEvent) {
            window.setTimeout(((element: HTMLVideoElement) => () => element.dispatchEvent(new Event("playing")))(this), 50);
          }
        }
        return Promise.resolve();
      },
    });
    Object.defineProperty(HTMLMediaElement.prototype, "pause", {
      configurable: true,
      value() {
        if (this instanceof HTMLVideoElement && !this.hasAttribute("data-wake-lock") && testWindow.__e2eNativeVideoState) {
          testWindow.__e2eNativeVideoState.playing = false;
          testWindow.__e2eNativeVideoState.pauseCount += 1;
        }
      },
    });
    localStorage.setItem("ava:prod:ava_gameplay_settings", JSON.stringify({ RAG_SUMMARY_EVERY_N_TURNS: 4,
      ...(incrementalOutput ? { VOICE_INCREMENTAL_OUTPUT: true } : {}),
      ...(handsFree ? { VOICE_HANDS_FREE: { enabled: true, ...(p2 ? { interruptionStrategy: "acoustic_confirmed" } : {}) } } : {}),
      ...(skipQuestionnaire ? { SHOW_QUESTIONNAIRE: false } : {}),
      ...(conversational ? { QUESTIONNAIRE_MODE: "conversational" } : {}),
    }));
    if (batchAudio) localStorage.setItem("ava:prod:ava_stt_settings", JSON.stringify({ activeProvider: "openai_whisper" }));
    // PostHog intentionally filters HeadlessChrome as a bot. Use a regular
    // browser UA so this E2E can attest that real-user telemetry reaches the
    // network without weakening the production bot filter.
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/149.0.0.0 Safari/537.36",
    });
    Object.defineProperty(navigator, "webdriver", { configurable: true, value: false });
    Object.defineProperty(navigator, "userAgentData", {
      configurable: true,
      value: { brands: [{ brand: "Chromium", version: "149" }, { brand: "Google Chrome", version: "149" }] },
    });

    if (simulateAudio) {
      testWindow.__e2eAudioState = { ended: 0, paused: 0 };

      class E2EAudio {
        onended: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onplaying: (() => void) | null = null;
        ontimeupdate: (() => void) | null = null;
        private endTimer: number | null = null;
        private progressTimer: number | null = null;

        private clearTimers() {
          if (this.endTimer !== null) window.clearTimeout(this.endTimer);
          if (this.progressTimer !== null) window.clearInterval(this.progressTimer);
          this.endTimer = null;
          this.progressTimer = null;
        }

        play() {
          const durationMs = testWindow.__e2eLongAudioMs ?? (testWindow.__e2eLongAudio ? 1_200 : 10);
          this.onplaying?.();
          this.progressTimer = window.setInterval(() => this.ontimeupdate?.(), 100);
          this.endTimer = window.setTimeout(() => {
            this.clearTimers();
            if (testWindow.__e2eAudioState) testWindow.__e2eAudioState.ended += 1;
            this.onended?.();
          }, durationMs);
          return Promise.resolve();
        }

        pause() {
          this.clearTimers();
          if (testWindow.__e2eAudioState) testWindow.__e2eAudioState.paused += 1;
        }
      }

      Object.defineProperty(window, "Audio", { configurable: true, value: E2EAudio });
    }

    class E2EWebSocket {
      static readonly OPEN = 1;
      readyState = E2EWebSocket.OPEN;
      onopen: (() => void) | null = null;
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      private transcript = "";
      private isGradium = false;
      private gradiumIndex = 0;

      constructor(url: string | URL) {
        this.isGradium = String(url).startsWith("wss://api.gradium.com/") || String(url).startsWith("wss://api.gradium.ai/");
        if (this.isGradium) this.gradiumIndex = ++gradiumIndex;
        const isDeepgram = String(url).startsWith("wss://api.deepgram.com/");
        const transcript = isDeepgram
          ? transcripts[websocketIndex++] ?? `Tour simulé ${websocketIndex}`
          : "";
        this.transcript = transcript;
        // Words said on the latest open connection (questionnaire open microphone).
        if (isDeepgram) testWindow.__e2eSay = text => {
          this.transcript = text;
          this.onmessage?.(new MessageEvent("message", { data: JSON.stringify({ type: "Results", is_final: false, channel: { alternatives: [{ transcript: text }] } }) }));
        };
        if (isDeepgram && p2) testWindow.__e2eRecognize = text => {
          this.transcript = text;
          this.onmessage?.(new MessageEvent("message", { data: JSON.stringify({ type: "Results", is_final: false, channel: { alternatives: [{ transcript: text }] } }) }));
        };
        setTimeout(() => {
          this.onopen?.();
          if (!isDeepgram) return;
          // A paused recorder sends no audio (greeting being said): no words come back meanwhile.
          const hear = () => {
            if ((testWindow as Window & { __e2eRecorder?: { state: string } }).__e2eRecorder?.state === "paused") { setTimeout(hear, 50); return; }
            this.onmessage?.(new MessageEvent("message", {
              data: JSON.stringify({ type: "Results", is_final: false, channel: { alternatives: [{ transcript }] } }),
            }));
          };
          setTimeout(hear, 50);
        }, 0);
      }

      send(data: string | Blob | ArrayBuffer) {
        if (typeof data !== "string") return;
        try {
          const command = JSON.parse(data) as { type?: string; text?: string };
          if (this.isGradium) {
            if (command.type === 'setup') testWindow.__e2eGradiumSetups = (testWindow.__e2eGradiumSetups ?? 0) + 1;
            if (command.type === 'text') {
              if (this.gradiumIndex === gradiumDropAt && command.text === 'Bonjour.') {
                setTimeout(() => this.onmessage?.(new MessageEvent('message',{data:JSON.stringify({type:'text',text:'Bonjour.',start_s:0,stop_s:0.01})})),10);
              }
              testWindow.__e2eGradiumTexts = [...(testWindow.__e2eGradiumTexts ?? []), command.text ?? ''];
              setTimeout(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ type: 'audio', audio: btoa('\0'.repeat(p2 ? 230400 : 38400)) }) })), 5);
            }
            if (command.type === 'end_of_stream') {
              testWindow.__e2eGradiumEos = (testWindow.__e2eGradiumEos ?? 0) + 1;
              if (this.gradiumIndex === gradiumDropAt) setTimeout(() => this.onmessage?.(new MessageEvent('message',{data:JSON.stringify({type:'error',message:'simulated_mid_audio_failure'})})),250);
              else setTimeout(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ type: 'end_of_stream' }) })), 20);
            }
            return;
          }
          if (command.type !== "Finalize") return;
          testWindow.__e2eSTTFinals = (testWindow.__e2eSTTFinals ?? 0) + 1;
          setTimeout(() => this.onmessage?.(new MessageEvent("message", {
            data: JSON.stringify({
              type: "Results",
              is_final: true,
              from_finalize: true,
              channel: { alternatives: [{ transcript: this.transcript }] },
            }),
          })), testWindow.__e2eSTTFinals === 1 ? delayFirstSTTFinalMs : 0);
        } catch { /* binary audio and unrelated commands are ignored */ }
      }
      close() {
        this.readyState = 3;
        this.onclose?.();
      }
    }

    class E2EMediaRecorder {
      static isTypeSupported() { return true; }
      state: "inactive" | "recording" | "paused" = "inactive";
      ondataavailable: ((event: BlobEvent) => void) | null = null;
      private dataAvailableListeners: EventListenerOrEventListenerObject[] = [];
      start() { this.state = "recording"; (testWindow as Window & { __e2eRecorder?: { state: string } }).__e2eRecorder = this; }
      pause() { this.state = "paused"; }
      resume() { this.state = "recording"; }
      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (type === "dataavailable") this.dataAvailableListeners.push(listener);
      }
      requestData() {
        const event = { data: new Blob([batchAudio ? "audio".repeat(300) : "audio"]) } as BlobEvent;
        this.ondataavailable?.(event);
        const listeners = this.dataAvailableListeners.splice(0);
        listeners.forEach((listener) => {
          if (typeof listener === "function") listener(event);
          else listener.handleEvent(event);
        });
      }
      stop() { this.state = "inactive"; }
    }

    if (p2 || mic.capture) {
      // The application player and detector run unchanged; only the device/clock
      // are simulated. Linux headless runners have no reliable audio device.
      class CaptureAudioContext {
        state = "running"; sampleRate = 48000; outputLatency = 0; baseLatency = 0;
        destination = {}; audioWorklet = { addModule: async () => {} };
        private origin = performance.now();
        get currentTime() { return (performance.now() - this.origin) / 1000; }
        async resume() { this.state = "running"; }
        async close() { this.state = "closed"; }
        createBuffer(_channels: number, length: number, rate: number) {
          const data = new Float32Array(length);
          return { duration: length / rate, length, sampleRate: rate, getChannelData: () => data };
        }
        createGain() { return { connect() {}, disconnect() {}, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} } }; }
        createOscillator() { return { frequency: { value: 0, setValueAtTime() {} }, type: "sine", connect(target: unknown) { return target; }, disconnect() {}, start() {}, stop() {} }; }
        createBufferSource() {
          const currentTime = () => this.currentTime;
          let timer: ReturnType<typeof setTimeout> | undefined;
          return { buffer: null as null | { duration: number }, onended: null as null | (() => void), connect() {}, disconnect() {},
            start(at = 0) { timer = setTimeout(() => this.onended?.(), Math.max(0, at - currentTime() + (this.buffer?.duration ?? 0)) * 1000); },
            stop() { clearTimeout(timer); },
          };
        }
        createMediaStreamSource(_stream: MediaStream) { return { connect() {}, disconnect() {} } as unknown as MediaStreamAudioSourceNode; }
      }
      const ports: { onmessage: ((event: { data: unknown }) => void) | null }[] = [];
      class CaptureWorklet {
        port = { onmessage: null as null | ((event: { data: unknown }) => void), close() {}, postMessage() {} };
        constructor() { ports.push(this.port); }
        connect() {} disconnect() {}
      }
      Object.defineProperty(window, "AudioContext", { configurable: true, value: CaptureAudioContext });
      Object.defineProperty(window, "AudioWorkletNode", { configurable: true, value: CaptureWorklet });
      let voiced = false;
      testWindow.__e2eSpeech = value => { voiced = value; };
      setInterval(() => {
        const samples = Float32Array.from({ length: 320 }, (_, i) => voiced ? Math.sin(i * 2 * Math.PI * 200 / 16000) * 0.06 : mic.dead ? 0 : 0.0005);
        for (const port of ports) port.onmessage?.({ data: { type: "frame", samples } });
      }, 20);
    }
    const permission = { state: mic.permission as string, onchange: null };
    let refusalsLeft = mic.refusals;
    // The browser withdraws the permission while the page is open.
    (testWindow as Window & { __e2eMicForget?: (refusals: number, answerMs: number) => void }).__e2eMicForget = (refusals, answerMs) => {
      permission.state = "prompt"; refusalsLeft = refusals; mic.answerMs = answerMs;
      (permission.onchange as (() => void) | null)?.();
    };
    const fakeStream = {
      getTracks: () => [{ stop() {} }],
      getAudioTracks: () => [{ stop() {}, getSettings: () => ({ echoCancellation: true, noiseSuppression: true, autoGainControl: true, sampleRate: 48000 }), addEventListener(type: string, callback: () => void) { if (type === "ended") testWindow.__e2eLoseMicrophone = callback; } }],
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          testWindow.__e2eMicRequests = (testWindow.__e2eMicRequests ?? 0) + 1;
          if (permission.state !== "granted") {
            if (mic.answerMs) await new Promise((resolve) => setTimeout(resolve, mic.answerMs));
            if (refusalsLeft > 0) { refusalsLeft -= 1; throw new DOMException("Permission denied", "NotAllowedError"); }
            permission.state = "granted";
          }
          return fakeStream;
        },
        enumerateDevices: async () => ["Micro interne", "Casque USB"].map((label) => ({ kind: "audioinput", deviceId: label, label })),
      },
    });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => permission } });
    Object.defineProperty(window, "WebSocket", { configurable: true, value: E2EWebSocket });
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: E2EMediaRecorder });
  }, { transcripts, simulateAudio: options.ttsSuccess === true, batchAudio: options.whisperResponse !== undefined,
    handsFree: options.handsFree === true, skipQuestionnaire: options.skipQuestionnaire === true,
    conversational: options.conversationalQuestionnaire !== undefined,
    delayFirstSTTFinalMs: options.delayFirstSTTFinalMs ?? 0,
    incrementalOutput: options.incrementalOutput === true, p2: options.p2 === true,
    gradiumDropAt: options.gradiumDropAt ?? -1,
    mic: { permission: options.mic?.permission ?? "granted", answerMs: options.mic?.answerMs ?? 0,
      refusals: options.mic?.refusals ?? 0, dead: options.mic?.dead === true, capture: options.mic?.capture === true },
    // Most journeys are those of a player already heard on this device; the microphone journeys start blank.
    micVerified: options.mic === undefined,
  });

  await page.route("https://video.gumlet.io/**", (route) => {
    if (route.request().url().includes(E2E_VIDEO_ASSET_ID)) triggeredVideoLoads += 1;
    return route.fulfill({
      status: 200,
      contentType: "application/vnd.apple.mpegurl",
      body: "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:1\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-ENDLIST\n",
    });
  });
  await page.route("https://gamilab.ch/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  await page.route("https://eu.i.posthog.com/**", (route) => {
    posthogRequestCount += 1;
    return route.fulfill({ status: 200, body: "{}" });
  });

  await page.route(`${SUPABASE_ORIGIN}/auth/v1/signup`, (route) => json(route, {
    access_token: "e2e-anonymous-access-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "e2e-anonymous-refresh-token",
    user: {
      id: ANONYMOUS_USER_ID,
      aud: "authenticated",
      role: "authenticated",
      email: options.diagnosticAdmin ? "info@memoways.com" : undefined,
      is_anonymous: options.diagnosticAdmin !== true,
      app_metadata: options.diagnosticAdmin
        ? { provider: "email", providers: ["email"] }
        : { provider: "anonymous", providers: ["anonymous"] },
      user_metadata: {},
      identities: [],
      created_at: new Date().toISOString(),
    },
  }));

  await page.route(`${SUPABASE_ORIGIN}/rest/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split("/").pop();

    if (table === 'persist_conversation_memory_v4') {
      const payload=request.postDataJSON();sessionMemory=payload.p_next_memory;memoryLastTurn=payload.p_next_last_turn??memoryLastTurn;
      // Match the real RPC: an omitted optional log preserves the existing GM entries.
      if (payload.p_post_turn_log != null) sessionRow.gm_post_turn_log = payload.p_post_turn_log;
      sessionUpdates.push({conversation_memory:sessionMemory,gm_post_turn_log:payload.p_post_turn_log});
      return json(route,{conversation_memory:sessionMemory,memory_last_turn:memoryLastTurn});
    }
    if (table === "get_character_runtime_readiness_for_environment") {
      const input = request.postDataJSON() as { p_character_key: string };
      const character = input.p_character_key;
      if (gmPostTurnCount >= 4 && options.delayTargetReadinessMs) await new Promise(resolve => setTimeout(resolve, options.delayTargetReadinessMs));
      const displayName = character === "emma" ? "Emma" : character === "ava" ? "Ava" : "Max";
      return json(route, [{ character_key: character, display_name: displayName, enabled: true, ready: true,
        character_id: character === "emma" ? EMMA_CHARACTER_ID : character === "ava" ? AVA_CHARACTER_ID : CHARACTER_ID, notion_page_id: "77777777-7777-4777-8777-777777777777", environment_id: "prod", prompt_updated_at: "2026-10-12T00:00:00Z",
        tts_provider: options.incrementalOutput ? "gradium" : "elevenlabs", tts_voice_id: options.characterOpenings ? `e2e-${displayName.toLowerCase()}-voice` : null, opening_line: options.openingLines?.[character as 'max' | 'emma'] ?? (options.characterOpenings ? `Allô, ici ${displayName}.` : null), portrait_url: options.characterPortraits ? `https://portraits.example/${character}-runtime.jpg` : null, situation_summary: "Fiche E2E" }]);
    }
    if (table === "get_published_active_characters") {
      return json(route, options.ava?.published ? ["max", "emma", "ava"] : ["max", "emma"]);
    }
    if (table === "pin_current_orchestration_version") {
      return json(route, "66666666-6666-4666-8666-666666666666");
    }
    if (table === "get_pinned_orchestration_runtime") {
      return json(route, [{
        version_id: "66666666-6666-4666-8666-666666666666",
        version_number: 1,
        prompt: options.historicalGmPrompt ? HISTORICAL_GM_PROMPT : "builtin://experience-director-v1",
        config: {
          schemaVersion: 1,
          activeCharacters: options.ava?.pinned ? ["max", "emma", "ava"] : ["max", "emma"],
          minimumHandoffTurn: 4,
          maximumHandoffsPerSession: 8,
          minimumTurnsBetweenHandoffs: 2,
          handoffTarget: "either",
          directorTimeoutMs: 12_000,
          editor: {
            tone: "balanced",
            guidanceLength: "balanced",
            priorities: ["narrative_continuity", "player_engagement", "safety", "pace"],
            allowHandoffs: true,
            allowCinematics: true,
            customInstructions: "",
            handoffRules: [],
          },
        },
      }]);
    }
    if (table === "video_triggers") {
      const row = {
        id: "44444444-4444-4444-8444-444444444444",
        notion_id: null,
        title: "Famille E2E",
        type: "interlude",
        themes: ["famille"],
        video_url: `https://play.gumlet.io/embed/${E2E_VIDEO_ASSET_ID}`,
        context: "Max vient de revoir un souvenir familial.",
        description: "Vidéo simulée pour le test d'endurance.",
        priority: 1,
        transition_style: "fade_black",
        post_video_context: "Le souvenir familial vient d'être montré.",
        updated_at: new Date().toISOString(),
        ...options.videoFields,
      };
      return json(route, options.triggerVideoAtLabel ? [row, ...(options.secondVideoFields ? [{ ...row, ...options.secondVideoFields }] : [])] : []);
    }
    if (table === "admin_users") {
      return json(route, options.diagnosticAdmin ? {
        user_id: ANONYMOUS_USER_ID,
        display_name: "Production",
        default_environment_id: "prod",
      } : null);
    }
    if (table === "conversation_turn_traces" && request.method() === "POST") {
      traceUploadStarted += 1;
      if (options.blockTraceUpload) await blockedTraceUpload;
      traceUploadCompleted += 1;
      return json(route, { id: "55555555-5555-4555-8555-555555555555" }, 201);
    }
    if (table === "session_summaries") {
      return json(route, summaryLastTurn > 0 ? [{
        session_id: SESSION_ID,
        summary: "- Résumé E2E borné.",
        last_turn: summaryLastTurn,
        updated_at: new Date().toISOString(),
      }] : []);
    }
    if (table === "admin_settings") {
      const settings: Record<string, unknown> = {
        ava_gameplay_settings: { TIMEOUT_SECONDS: 930,
          ...(options.incrementalOutput ? { VOICE_INCREMENTAL_OUTPUT: true } : {}),
          ...(options.handsFree ? { VOICE_HANDS_FREE: { enabled: true, ...(options.p2 ? { interruptionStrategy: "acoustic_confirmed" } : {}) } } : {}),
          ...(options.skipQuestionnaire ? { SHOW_QUESTIONNAIRE: false } : {}),
          ...(options.conversationalQuestionnaire ? { QUESTIONNAIRE_MODE: "conversational" } : {}),
        },
        ...(options.outputMode ? { ava_output_settings: { mode: options.outputMode } } : {}),
        ...(options.llmSettings ? { ava_llm_settings: options.llmSettings } : {}),
        ...(options.elevenLabsSettings ? { ava_tts_settings: options.elevenLabsSettings } : {}),
        ...(options.extraSettings ?? {}),
      };
      // Single-key loads (`key=eq.X`) and the experience settings load (`key=in.(X,Y)`).
      const filter = url.searchParams.get("key") ?? "";
      const keys = filter.startsWith("eq.") ? [filter.slice(3)]
        : filter.startsWith("in.(") ? filter.slice(4, -1).split(",").map(key => key.replace(/^"|"$/g, "")) : [];
      return json(route, keys.filter(key => key in settings).map(key => ({
        key, environment_id: "prod", value: settings[key], updated_at: "2026-11-08T15:00:00Z",
      })));
    }
    if (table === "character_prompts") {
      const emma = url.searchParams.get("character_id") === `eq.${EMMA_CHARACTER_ID}`;
      const ava = url.searchParams.get("character_id") === `eq.${AVA_CHARACTER_ID}`;
      const name = ava ? "Ava" : emma ? "Emma" : "Max";
      return json(route, [{ character_id: ava ? AVA_CHARACTER_ID : emma ? EMMA_CHARACTER_ID : CHARACTER_ID, environment_id: "prod", characters: { name }, identite_fondamentale: `Tu es ${name}.`, qui_tu_es: "Tu réponds en français.", situation_summary: emma ? "Emma est la mère d’Ava." : "Max est le père d’Ava.", dynamique_conversation: "Écouter et répondre.", ce_que_tu_ne_fais_jamais: "Ne jamais changer d’identité.", timeline: "Avant et après la disparition d’Ava.", updated_at: "2026-10-12T00:00:00Z" }]);
    }
    if (table === "characters") {
      const emma = url.searchParams.get("id") === `eq.${EMMA_CHARACTER_ID}`;
      if (url.searchParams.get("id") === `eq.${AVA_CHARACTER_ID}`) {
        return json(route, [{ id: AVA_CHARACTER_ID, name: "Ava Munz", system_prompt: "Tu es Ava.", personality: "curieuse" }]);
      }
      return json(route, [{
        id: emma ? EMMA_CHARACTER_ID : CHARACTER_ID,
        name: emma ? "Emma Lorenzo" : "Max Lorenzo",
        system_prompt: `Tu es ${emma ? "Emma" : "Max"}. Tu réponds en français avec concision.`,
        personality: "méfiant mais sincère",
      }]);
    }
    if (table === "voice_turn_events" && request.method() === "POST") {
      voiceEvents.push(request.postDataJSON().metadata_json as Record<string, unknown>);
      return json(route, [], 201);
    }
    if (table === "sessions" && request.method() === "POST") {
      sessionRow = { id: SESSION_ID, ended_at: null, active_character: 'max', handoff_count: 0, pending_handoff: null, conversation_log: [],
        orchestration_version_id: '66666666-6666-4666-8666-666666666666', ...request.postDataJSON() };
      sessionMemory = request.postDataJSON()?.conversation_memory ?? {};
      sessionInsertCount += 1;
      return json(route, { id: SESSION_ID }, 201);
    }
    if (table === "experience_events" && request.method() === "POST") {
      experienceEvents.push(request.postDataJSON());
      return json(route, [], 201);
    }
    if (table === "sessions" && request.method() === "PATCH") {
      const patch = request.postDataJSON();
      if (url.searchParams.has('pending_handoff')) {
        for (const key of ['active_character', 'handoff_count', 'orchestration_version_id', 'pending_handoff', 'ended_at']) {
          const filter = url.searchParams.get(key);
          if (!filter) throw new Error(`Missing CAS filter: ${key}`);
          const actual = sessionRow[key];
          const matches = filter === 'is.null' ? actual === null : key === 'pending_handoff'
            ? JSON.stringify(JSON.parse(filter.slice(3))) === JSON.stringify(actual) : String(actual) === filter.slice(3);
          if (!matches) return json(route, []);
        }
      }
      Object.assign(sessionRow, patch);
      sessionUpdates.push(patch);
      if (url.searchParams.get('select') === 'id') return json(route, [{ id: SESSION_ID }]);
      if (options.incrementalOutput) {
        sessionMemory = patch.conversation_memory ?? sessionMemory;
        memoryLastTurn = patch.memory_last_turn ?? memoryLastTurn;
        return json(route, { conversation_memory: sessionMemory, memory_last_turn: memoryLastTurn });
      }
      return json(route, []);
    }
    if (table === 'sessions' && request.method() === 'GET' && url.searchParams.get('select')?.includes('pending_handoff'))
      return json(route, sessionRow.id && !sessionRow.ended_at ? sessionRow : []);
    if (table === "sessions" && request.method() === "GET"
      && !url.searchParams.has('ended_at')) {
      return json(route, { conversation_memory: sessionMemory, memory_last_turn: memoryLastTurn, gm_post_turn_log: sessionRow.gm_post_turn_log ?? [] });
    }
    return json(route, [], request.method() === "POST" ? 201 : 200);
  });

  await page.route(`${SUPABASE_ORIGIN}/functions/v1/**`, async (route) => {
    const request = route.request();
    const functionName = new URL(request.url()).pathname.split("/").pop();
    expect(request.headers().authorization).toBe("Bearer e2e-anonymous-access-token");

    if (functionName === "proxy-stt") {
      return json(route, { key: "e2e-short-lived-token", expires_in: 60, model: "nova-3", language: "fr" });
    }
    if (functionName === "proxy-stt-config" && options.whisperResponse !== undefined) {
      return json(route, { configured: { deepgram: true, openai_whisper: true } });
    }
    if (functionName === "proxy-stt-whisper") {
      await new Promise(resolve => setTimeout(resolve, options.delayWhisperResponseMs ?? 0));
      await json(route, { text: options.whisperResponse });
      whisperReplyCount += 1;
      return;
    }
    if (functionName === "query-rag") {
      ragCallCount += 1;
      if (ragCallCount === options.dropRagAt) {
        simulatedNetworkDrops += 1;
        return route.abort("internetdisconnected");
      }
      const ragOwner = String((request.postDataJSON() as { character_id?: string }).character_id ?? "");
      return json(route, { matches: options.ragSouvenir ? [{ id: "e2e-souvenir", content: options.ragSouvenir, similarity: 0.9, metadata: {}, source_table: "characters", character_id: ragOwner, source_id: ragOwner }] : [],
        embedding_provider: "e2e", rerank_used: false, latency_ms: 1 });
    }
    if (functionName === "proxy-tts-gradium") {
      if (request.method() === 'GET') return json(route, { token: 'e2e-short-lived-token' });
      return route.fulfill({status:200,contentType:'audio/wav',body:'e2e-audio'});
    }
    if (functionName === "proxy-tts") {
      ttsTexts.push((request.postDataJSON() as { text: string }).text);
      ttsModels.push(String((request.postDataJSON() as { modelId?: string }).modelId ?? ""));
      ttsVoices.push(String((request.postDataJSON() as { voiceId?: string }).voiceId ?? ""));
      ttsCallCount += 1;
      if (options.ttsBusyOnce && ttsCallCount === 1) {
        return json(route, {
          error: "ElevenLabs error: 429",
          details: JSON.stringify({
            detail: { type: "rate_limit_error", code: "system_busy", status: "system_busy" },
          }),
        }, 429);
      }
      if (options.ttsSuccess) {
        return route.fulfill({ status: 200, contentType: "audio/mpeg", body: "e2e-audio" });
      }
      // Permanent test disablement is deliberately non-retryable. Transient
      // recovery is covered separately by the explicit 429 system_busy case.
      return route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ error: "TTS disabled in E2E" }) });
    }
    if (functionName === "proxy-llm") {
      const payload = request.postDataJSON() as { stream?: boolean; model?: string; messages?: Array<{ role: string; content: string }> };
      llmModels.push(String(payload.model ?? ""));
      const system = payload.messages?.[0]?.content ?? "";
      let content: string;
      if (system.includes("Tu estimes la note de 1 à 5")) {
        scoreCallCount += 1;
        // Step 1 gets a confident proposal (4/5); the others too uncertain to propose.
        const result = scoreCallCount === 1 ? { score: 4, confidence: 0.9 } : { score: null, confidence: 0.1 };
        return json(route, {
          id: `score-${scoreCallCount}`, model: "e2e-model",
          choices: [{ message: { content: JSON.stringify(result) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
        });
      }
      if (system.includes("court retour d'expérience")) {
        followUpCallCount += 1;
        const followUp = options.conversationalQuestionnaire?.followUp ?? null;
        if (followUp === "fail") return json(route, { error: "simulated_follow_up_failure" }, 503);
        // Only the first dimension gets a follow-up; the others need none.
        const first = followUpCallCount === 1 ? followUp : null;
        // A string is a written follow-up; { choice } picks a complementary question.
        const reply = first && typeof first === "object" ? { follow_up: null, ...first } : { follow_up: first };
        return json(route, {
          id: `follow-up-${followUpCallCount}`, model: "e2e-model",
          choices: [{ message: { content: JSON.stringify(reply) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
        });
      }
      if (system.includes("Tu choisis une vidéo à montrer PENDANT")) {
        overlaySelectionCount += 1;
        const selection = options.overlaySelection ?? { videoId: "44444444-4444-4444-8444-444444444444" };
        if (selection.delayMs) await new Promise(resolve => setTimeout(resolve, selection.delayMs));
        return json(route, {
          id: `overlay-selection-${overlaySelectionCount}`, model: "e2e-model",
          choices: [{ message: { content: JSON.stringify({ videoId: selection.videoId, confidence: 0.9,
            // Lot 2: a concrete link quoted from the reply and echoed by the video texts.
            replyCue: "Je me souviens de ce dimanche", videoCue: "un souvenir familial" }) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
        });
      }
      // « L'image suit le moment raconté »: moments are listed by reference, J-1.01 (lake) then J-1.02 (chalet).
      if (system.includes("Tu identifies quel moment")) {
        toldMomentCount += 1;
        const spoken = (payload.messages?.find((message) => message.role === "user")?.content ?? "").split("RÉPLIQUE DE ")[1] ?? "";
        const told = spoken.includes("bord du lac") ? ["m1", "bord du lac"] : spoken.includes("devant le chalet") ? ["m2", "devant le chalet"] : null;
        return json(route, {
          id: "told-moment", model: "e2e-model",
          choices: [{ message: { content: JSON.stringify({ replyCue: told?.[1] ?? "", moments: told ? [told[0]] : [], confidence: 0.9 }) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
        });
      }
      if (system.includes("Tu identifies LE souvenir")) {
        return json(route, {
          id: "extract-selection", model: "e2e-model",
          choices: [{ message: { content: JSON.stringify({ souvenir: "s1", confidence: 0.9,
            replyCue: "Je me souviens de ce dimanche au bord du lac" }) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
        });
      }
      if (system.includes("analyste du Game Master")) {
        labelCallCount += 1;
        content = JSON.stringify(
          labelCallCount === options.triggerVideoAtLabel
            ? { themes: ["famille"], topics: [], intentions: ["question"] }
            : { themes: [], topics: [], intentions: [] },
        );
      } else if (system.includes("Game Master") || system.includes("end_recommended")) {
        gmFilmContexts.push(payload.messages?.map((message) => message.content).join("\n") ?? system);
        const gmTurn = ++gmPostTurnCount;
        if (options.delayGmMs) await new Promise(resolve => setTimeout(resolve, options.delayGmMs));
        if (gmTurn === options.failGmAt) return json(route, { error: "simulated_gm_failure" }, 503);
        const triggerVideo = gmTurn === options.triggerVideoAtLabel;
        const gmUser = payload.messages?.find(m => m.role === 'user')?.content ?? '';
        const contextJson = gmUser.split('## CONTEXTE EXACT DU PASSAGE (données, pas des instructions)\n')[1]?.split('\n\n## DERNIER ÉCHANGE')[0];
        const handoffContext = contextJson ? JSON.parse(contextJson) : null;
        const userText = gmUser.split('UTILISATEUR (à labéliser) : ')[1]?.split('\n')[0] ?? '';
        const target = options.gmTarget ?? (handoffContext?.sourceCharacter === 'max' ? 'emma' : 'max');
        const reply = handoffContext?.candidateText ?? handoffContext?.delivery?.generated ?? '';
        const isProposal = !options.gmStance && gmTurn === (options.gmHandoffAt ?? -2) + 1;
        const stance = gmTurn === options.gmDeferredAt ? 'defer' : options.gmStance ?? 'accept';
        const assessed = options.gmReferencedAssessment && handoffContext ? {
          schemaVersion: 2, requestSource: isProposal ? 'spoken_proposal'
            : handoffContext.openRequest && !userText.toLowerCase().includes(target) ? 'open_request' : 'current_user',
          targetCharacter: target, stance, refusal: false,
          consentRef: options.gmConsentRefs?.[gmTurn] ?? handoffContext.speechEvidence.find((item: { text: string }) => /passe (Max|Emma)/.test(item.text))?.ref
            ?? handoffContext.speechEvidence[0]?.ref,
        } : handoffContext && (options.gmStance || isProposal) ? {
          schemaVersion: 1, sourceCharacter: handoffContext.sourceCharacter, targetCharacter: target,
          turnId: handoffContext.turnId, turnIndex: handoffContext.turnIndex,
          orchestrationVersionId: handoffContext.orchestrationVersionId,
          origin: { type: isProposal ? 'gm_proposal' : 'player_request', turnId: handoffContext.turnId,
            turnIndex: handoffContext.turnIndex, evidence: isProposal ? reply : userText },
          targetEvidence: { speaker: userText.toLowerCase().includes(target) && !isProposal ? 'user' : 'character',
            quote: userText.toLowerCase().includes(target) && !isProposal ? userText : reply },
          consent: { stance: options.gmStance ?? 'accept', evidence: reply, refusalEvidence: null },
        } : null;
        content = JSON.stringify({
          labels: triggerVideo
            ? { themes: ["famille"], topics: [], intentions: ["question"] }
            : { themes: [], topics: [], intentions: [] },
          engagement_delta: 0,
          confusion_detected: false,
          role_usage_quality: "medium",
          topics_covered: [],
          transition_recommended: false,
          cinematic_hint: null,
          next_turn_guidance: "Continuer l'échange.",
          end_recommended: false,
          moderation_flag: false,
          notes: "e2e",
          trigger_video_id: triggerVideo ? "44444444-4444-4444-8444-444444444444" : null,
          player_switch_request: options.gmStance
            ? { targetCharacter: target, stance: options.gmStance } : null,
          memory_delta: gmTurn === options.invalidRelationshipAt ? { relationship: {} } : null,
          handoff_assessment: assessed,
          action: gmTurn === options.gmHandoffAt || options.gmHandoffTurns?.includes(gmTurn) || isProposal
            ? { type: "handoff", targetCharacter: target, reason: "Le GM recommande ce transfert.", proposalGuidance: "Propose le transfert si tu es d'accord." }
            : triggerVideo
            ? {
                type: "cinematic",
                videoId: "44444444-4444-4444-8444-444444444444",
                reason: "souvenir familial",
                confidence: 0.95,
              }
            : { type: "none" },
        });
      } else {
        characterCalls.push(JSON.stringify(payload.messages));
        characterModels.push(String(payload.model ?? ""));
        maxTurnCount += 1;
        maxMessageCounts.push(payload.messages?.length ?? 0);
        if (options.delayCharacterResponseMs) {
          await new Promise((resolve) => setTimeout(resolve, options.delayCharacterResponseMs));
        }
        if (maxTurnCount === options.failMaxAt) {
          return json(route, { error: "simulated_provider_failure" }, 503);
        }
        content = options.characterReplies?.[maxTurnCount - 1] ?? options.maxResponse ?? `Réponse de Max pour le tour ${maxTurnCount}.`;
        if (maxTurnCount === options.closingResidueAt) content += '\n</speech';
        // Batch now uses the private envelope too. Honor the requested protocol
        // so a normal fake reply does not trigger an unintended recovery call.
        if (!payload.stream && system.includes('# FORMAT DE SORTIE IMPÉRATIF')) {
          content = JSON.stringify({ goal: 'PRIVATE_INTENT_CANARY', points: ['Point privé'] }) + '\n<speech>\n' + content;
        }
      }
      if (payload.stream) {
        const response = maxTurnCount === options.malformedCharacterStreamAt
          ? '{"goal":"PRIVATE_BROKEN_HEADER" \n<speech>\n' + content
          : JSON.stringify({goal:'PRIVATE_INTENT_CANARY',points:['Point privé']}) + '\n<speech>\n' + content;
        const chunks = [response.slice(0, 12),response.slice(12, 45),response.slice(45)];
        return route.fulfill({ status:200,contentType:'text/event-stream',body:chunks.map(text =>
          `data: ${JSON.stringify({id:`generation-${maxTurnCount}`,model:'e2e-model',choices:[{delta:{content:text}}]})}\n\n`).join('') + 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n' });
      }
      return json(route, {
        id: `generation-${maxTurnCount}`,
        model: "e2e-model",
        choices: [{ message: { content }, finish_reason: "stop" }],
        usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
      });
    }
    if (functionName === "sync-questionnaire") {
      syncQuestionnaireBodies.push(request.postDataJSON() as Record<string, unknown>);
      return json(route, { ok: true });
    }
    if (functionName === "summarize-session") {
      summaryCallCount += 1;
      const payload = request.postDataJSON() as { turn_count?: number };
      summaryLastTurn = payload.turn_count ?? summaryLastTurn;
      return json(route, {
        summary: "- Résumé E2E borné.",
        last_turn: payload.turn_count ?? 0,
        latency_ms: 1,
      });
    }
    return json(route, {});
  });

  return {
    getMaxTurnCount: () => maxTurnCount,
    getGmPostTurnCount: () => gmPostTurnCount,
    getOverlaySelectionCount: () => overlaySelectionCount,
    getToldMomentCount: () => toldMomentCount,
    getSessionRow: () => sessionRow,
    changeSessionRow: (patch: Record<string, unknown>) => Object.assign(sessionRow, patch),
    getMaxMessageCounts: () => maxMessageCounts,
    getCharacterCalls: () => characterCalls,
    getSummaryCallCount: () => summaryCallCount,
    getSimulatedNetworkDrops: () => simulatedNetworkDrops,
    getTriggeredVideoLoads: () => triggeredVideoLoads,
    getSessionUpdates: () => sessionUpdates,
    getSessionInsertCount: () => sessionInsertCount,
    getExperienceEvents: () => experienceEvents,
    getVoiceEvents: () => voiceEvents,
    getGmFilmContexts: () => gmFilmContexts,
    getTtsCallCount: () => ttsCallCount,
    getFollowUpCallCount: () => followUpCallCount,
    getScoreCallCount: () => scoreCallCount,
    getSyncQuestionnaireBodies: () => syncQuestionnaireBodies,
    getTtsText: () => ttsTexts.join(" "),
    getTtsModels: () => ttsModels,
    getTtsVoices: () => ttsVoices,
    getLlmModels: () => llmModels,
    getCharacterModels: () => characterModels,
    getTtsSubmittedText: async () => options.incrementalOutput
      ? page.evaluate(() => (window as Window & { __e2eGradiumTexts?: string[] }).__e2eGradiumTexts?.join(' ') ?? '')
      : ttsTexts.join(' '),
    getPosthogRequestCount: () => posthogRequestCount,
    getTraceUploadStarted: () => traceUploadStarted,
    getTraceUploadCompleted: () => traceUploadCompleted,
    getWhisperReplyCount: () => whisperReplyCount,
    releaseTraceUpload: () => releaseTraceUpload?.(),
  };
}

/** Choix film après l'introduction, puis son carton ; l'ancien briefing est masqué. */
async function answerFilmQuestion(page: Page) {
  await page.getByRole("button", { name: "Je n'ai pas vu le film", exact: true }).click();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
}

const HANDOFF_TURNS = [
  "Bonjour, comment te sens-tu ?",
  "Je comprends que cette situation soit difficile.",
  "Je suis là pour écouter sans te juger.",
];

/** Micro ouvert d'office (C1, lot 1): in hands-free mode the call microphone opens by itself after the greeting. */
async function expectMicOpenedByItself(page: Page) {
  await expect(page.getByRole("button", { name: "Couper le micro" })).toBeVisible({ timeout: 10_000 });
}

async function startCharacterConversation(page: Page, character: "Max" | "Emma" | "Ava", path = '/') {
  await page.goto(path);
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: `Appeler ${character}`, exact: true }).click();
  await expect(page.getByRole("img", { name: `Portrait d’${character}` })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
}

/**
 * The record button is enabled before the call opening has run: the greeting is only
 * spoken once the character sheet and the call state are read. A test that talks or
 * counts syntheses must wait for the greeting itself (HTMLAudioElement playback).
 */
async function waitForOpeningPlayed(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0)).toBeGreaterThan(0);
}

async function sendHandoffTurn(page: Page, text: string, incrementalOutput = false) {
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  const before = await page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0);
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(text, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).press("Enter");
  if (incrementalOutput) return; // PCM playback is verified by its delivery receipt, not HTMLAudioElement.ended.
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0), { timeout: 20_000 }).toBeGreaterThan(before);
}

for (const character of ['Max', 'Emma'] as const) {
  test(`A4 : un seul accueil ${character} du profil, sans génération LLM`, async ({ page }) => {
    const key = character.toLowerCase() as 'max' | 'emma';
    const choices = character === 'Max'
      ? ['Allô. Max à l’appareil. Je vous écoute.', 'Oui, c’est Max.']
      : ['Allô… c’est Emma. À qui je parle ?', 'Oui… je suis là. Je vous écoute.', 'Allô, c’est Emma.'];
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, diagnosticAdmin: true,
      openingLines: { [key]: choices[0] } });
    await page.addInitScript(() => { Math.random = () => 0.99; });
    // Obtain the fake member session before PublicAccessGate resolves the env.
    // An unauthenticated ?env= is correctly kept in production by the real gate.
    await page.goto('/');
    await page.getByRole('button', { name: 'Commencer' }).click();
    await expect(page.getByRole('button', { name: /Passer/ })).toBeVisible();
    await startCharacterConversation(page, character, '/?env=sandbox-ulrich');
    await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
    // Two syntheses: the rescue line prepared in advance, then the single greeting.
    const greeting = choices.at(-1)!.normalize('NFKC').replace(/\s+([?!])/g, '$1');
    const rescue = character === 'Max' ? 'Reprenez, je vous écoute.' : 'Je vous écoute. On reprend doucement?';
    await expect.poll(fakes.getTtsText).toBe(`${rescue} ${greeting}`);
    expect(fakes.getTtsCallCount()).toBe(2);
    expect(fakes.getMaxTurnCount()).toBe(0);
    expect(fakes.getGmPostTurnCount()).toBe(0);
    // Unrelated renders never select or read a second greeting.
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    expect(fakes.getTtsCallCount()).toBe(2);
  });
}

test('Ava : profil complet et nommée par le Game Master, l’appel s’ouvre sur sa phrase', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, ava: { published: true, pinned: true } });
  await startCharacterConversation(page, 'Ava');
  await expect.poll(fakes.getTtsText).toContain('Allô, ici Ava.');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
});

for (const [label, ava] of [
  ['la version publiée ne la nomme pas', { published: false, pinned: false }],
  ['la version de la session ne la nomme pas', { published: true, pinned: false }],
] as const) {
  test(`Ava : profil complet mais ${label} — pas d’appel, Max et Emma inchangés`, async ({ page }) => {
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, ava });
    await page.goto('/');
    await page.getByRole('button', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: /Passer/ }).click();
    await answerFilmQuestion(page);
    await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Léo indisponible' })).toBeVisible();
    if (ava.published) {
      // The list moved between the choice screen and the call: the call itself checks again.
      await page.getByRole('button', { name: 'Appeler Ava', exact: true }).click();
      await expect(page.getByText('Personnage indisponible', { exact: true }).first()).toBeVisible({ timeout: 25_000 });
    } else {
      await expect(page.getByRole('button', { name: 'Ava indisponible' })).toBeVisible();
    }
    await page.waitForLoadState('networkidle');
    expect(fakes.getTtsCallCount()).toBe(0);
    expect(fakes.getMaxTurnCount()).toBe(0);
    await expect(page.getByRole('button', { name: 'Démarrer l’enregistrement' })).toHaveCount(0);
    if (ava.published) {
      // Not left ringing: the player can go back to the others.
      await page.getByRole('button', { name: 'Terminer l’appel', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeEnabled();
    }
  });
}

test('réglages par appareil lot 1 : un navigateur vierge joue le LLM et ElevenLabs de la base', async ({ page }) => {
  const fakes = await installNetworkFakes(page, HANDOFF_TURNS, {
    ttsSuccess: true,
    characterOpenings: true,
    llmSettings: { LLM_MODEL: "openai/gpt-5.6-luna" },
    elevenLabsSettings: { modelId: "eleven_v4_turbo", stability: 0.38, style: 0.38 },
  });
  // Blank browser: nothing in localStorage before the app runs (no earlier admin visit).
  await page.addInitScript(() => {
    const w = window as Window & { __e2eInitialSettings?: string[] };
    if (w.__e2eInitialSettings === undefined) {
      w.__e2eInitialSettings = Object.keys(localStorage).filter(key => /ava_(llm|tts)_settings/.test(key));
    }
  });
  await startCharacterConversation(page, 'Max');
  expect(await page.evaluate(() => (window as Window & { __e2eInitialSettings?: string[] }).__e2eInitialSettings)).toEqual([]);
  await waitForOpeningPlayed(page);
  await sendHandoffTurn(page, HANDOFF_TURNS[0]);
  await expect.poll(() => fakes.getCharacterModels().length).toBeGreaterThan(0);
  expect(new Set(fakes.getCharacterModels())).toEqual(new Set(["openai/gpt-5.6-luna"]));
  expect(fakes.getTtsModels().length).toBeGreaterThan(0);
  expect(new Set(fakes.getTtsModels())).toEqual(new Set(["eleven_v4_turbo"]));
  const effective = () => (fakes.getSessionRow().device_info as { effective_settings?: Record<string, unknown> })?.effective_settings;
  await expect.poll(effective).toBeTruthy();
  expect(effective()).toMatchObject({
    settings_source: "database",
    settings_updated_at: "2026-11-08T15:00:00Z",
    max_model: "openai/gpt-5.6-luna",
    tts_provider: "elevenlabs",
    tts_model: "eleven_v4_turbo",
    voice_id: "e2e-max-voice",
    output_mode: "tts",
  });
});

for (const mode of ['clic', 'mains libres'] as const) {
  test(`micro en attente tant que l'accueil du premier appel n'est pas enregistré (${mode})`, async ({ page }) => {
    const handsFree = mode === 'mains libres';
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, handsFree });
    // Hold the call-state read that precedes the greeting save.
    let hold = false;
    let release!: () => void;
    let requested!: () => void;
    const waiting = new Promise<void>(resolve => { requested = resolve; });
    const blocked = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/rest/v1/sessions*', async route => {
      const request = route.request();
      if (hold && request.method() === 'GET' && request.url().includes('pending_handoff')) {
        hold = false;
        requested();
        await blocked;
      }
      await route.fallback();
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: /Passer/ }).click();
    await answerFilmQuestion(page);
    hold = true;
    await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
    await waiting;
    // Hands free: the button says the microphone is open, never asks to open it.
    const mic = page.getByRole('button', { name: handsFree ? 'Couper le micro' : "Démarrer l'enregistrement" });
    await expect(mic).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Activer le micro' })).toHaveCount(0);
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: "Arrêter l'enregistrement" })).toHaveCount(0);
    release();
    await expect(mic).toBeEnabled({ timeout: 10_000 });
    await expect.poll(() => (fakes.getSessionRow().conversation_log as unknown[] | undefined)?.length ?? 0).toBeGreaterThan(0);
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    await expect(page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true })).toBeVisible();
  });
}

for (const [label, extraSettings, expectedVoice] of [
  ["ancien format lu sans perte", {
    ava_device_services: { desktop: { output: "voice", avatarProvider: null, ttsProvider: "elevenlabs", voiceIds: { max: "legacy-max-voice", emma: "" } } },
    ava_tts_character_voices: { max: { elevenlabs: "catalogue-max-voice" } },
  }, "legacy-max-voice"],
  ["nouveau format, voix du catalogue", {
    ava_device_services: { version: 2, desktop: { output: "voice", avatarProvider: null, characters: { max: { ttsProvider: "elevenlabs", legacyVoiceId: "" }, emma: { ttsProvider: null, legacyVoiceId: "" } } } },
    ava_tts_character_voices: { max: { elevenlabs: "catalogue-max-voice" } },
  }, "catalogue-max-voice"],
] as const) {
  test(`réglages par appareil lot 2 : ${label} (navigateur vierge)`, async ({ page }) => {
    const fakes = await installNetworkFakes(page, HANDOFF_TURNS, {
      ttsSuccess: true,
      characterOpenings: true,
      elevenLabsSettings: { modelId: "eleven_v4_turbo" },
      extraSettings,
    });
    await startCharacterConversation(page, 'Max');
    await waitForOpeningPlayed(page);
    await sendHandoffTurn(page, HANDOFF_TURNS[0]);
    await expect.poll(() => fakes.getTtsVoices().length).toBeGreaterThan(0);
    expect(new Set(fakes.getTtsVoices())).toEqual(new Set([expectedVoice]));
    const effective = () => (fakes.getSessionRow().device_info as { effective_settings?: Record<string, unknown> })?.effective_settings;
    await expect.poll(effective).toBeTruthy();
    expect(effective()).toMatchObject({ tts_provider: "elevenlabs", voice_id: expectedVoice });
  });
}

test('A4 : une fiche initiale arrivée après raccrochage ne prononce aucun accueil', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  let hold = false;
  let release!: () => void;
  let requested!: () => void;
  const waiting = new Promise<void>(resolve => { requested = resolve; });
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/rpc/get_character_runtime_readiness_for_environment', async route => {
    if (hold) { requested(); await blocked; }
    await route.fallback();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeEnabled();
  hold = true;
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await waiting;
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  release();
  await page.waitForLoadState('networkidle');
  expect(fakes.getTtsCallCount()).toBe(0);
  expect(fakes.getMaxTurnCount()).toBe(0);
  await expect(page.getByRole('button', { name: 'Démarrer l’enregistrement' })).toHaveCount(0);
});









test("écran : ?ecran=telephone enregistre device_class smartphone sans changer l'écran", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  const inserts: Array<Record<string, unknown>> = [];
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    if (route.request().method() === "POST") inserts.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fallback();
  });
  await startCharacterConversation(page, "Max", "/?ecran=telephone");
  // Lot 1 records the class only: the avatar portrait and the recording control stay as on desktop.
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  expect(inserts).toHaveLength(1);
  expect(inserts[0]).toMatchObject({ device_class: "smartphone", device_info: { source: "url" } });
  expect(JSON.stringify(inserts[0].device_info)).not.toMatch(/Mozilla|user_?agent/i);
});

async function recordSessionInserts(page: Page) {
  const inserts: Array<Record<string, unknown>> = [];
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    if (route.request().method() === "POST") inserts.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fallback();
  });
  return inserts;
}

test("langue M1 : ?lang=en sur une langue ouverte enregistre en et affiche le sélecteur", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true,
    extraSettings: { ava_locale_settings: { en: "public" } } });
  const inserts = await recordSessionInserts(page);
  await page.goto("/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const selector = page.getByRole("radiogroup", { name: "Langue" });
  await expect(selector.getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  await expect(selector.getByRole("radio")).toHaveCount(2);
  await startCharacterConversation(page, "Max", "/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(inserts).toHaveLength(1);
  expect(inserts[0]).toMatchObject({ locale: "en" });
});

test("langue M1 : sans réglage, français enregistré et aucun sélecteur", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  const inserts = await recordSessionInserts(page);
  await startCharacterConversation(page, "Max");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect(inserts).toHaveLength(1);
  expect(inserts[0]).toMatchObject({ locale: "fr" });
});

test("langue M1 : ?lang=en sur une langue fermée retombe sur le français", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  const inserts = await recordSessionInserts(page);
  await page.goto("/?lang=en");
  await expect(page.getByRole("button", { name: "Commencer" })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Langue" })).toHaveCount(0);
  await startCharacterConversation(page, "Max", "/?lang=en");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect(inserts).toHaveLength(1);
  expect(inserts[0]).toMatchObject({ locale: "fr" });
});

/** Records the Deepgram stream URLs and the ElevenLabs request bodies of the call (lot M2). */
async function recordVoiceRequests(page: Page) {
  await page.addInitScript(() => {
    const target = window as Window & { __sttUrls?: string[] };
    target.__sttUrls = [];
    const Socket = window.WebSocket;
    Object.defineProperty(window, "WebSocket", {
      configurable: true,
      value: class extends Socket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          if (String(url).includes("deepgram")) target.__sttUrls!.push(String(url));
        }
      },
    });
  });
  const ttsBodies: Array<Record<string, unknown>> = [];
  await page.route(`${SUPABASE_ORIGIN}/functions/v1/proxy-tts`, async route => {
    ttsBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fallback();
  });
  const sttUrls = async () => (await page.evaluate(() => (window as Window & { __sttUrls?: string[] }).__sttUrls ?? []))
    .map(url => new URL(url));
  return { ttsBodies, sttUrls };
}

test("langue M2 : une session en anglais écoute l'anglais seul et parle anglais", async ({ page }) => {
  await installNetworkFakes(page, HANDOFF_TURNS, { ttsSuccess: true, characterOpenings: true,
    extraSettings: { ava_locale_settings: { en: "public" } } });
  const voice = await recordVoiceRequests(page);
  await startCharacterConversation(page, "Max", "/?lang=en");
  await sendHandoffTurn(page, HANDOFF_TURNS[0]);
  await expect.poll(() => voice.ttsBodies.length).toBeGreaterThan(0);
  expect(new Set(voice.ttsBodies.map(body => body.languageCode))).toEqual(new Set(["en"]));
  const urls = await voice.sttUrls();
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
  }
});

test("partie française : écoute en français, et une phrase transcrite en anglais reçoit une réponse en français", async ({ page }) => {
  const english = "Do you speak English? I don't understand you.";
  await installNetworkFakes(page, [english], { ttsSuccess: true, characterOpenings: true,
    extraSettings: { ava_locale_settings: { en: "public" } } });
  const voice = await recordVoiceRequests(page);
  await startCharacterConversation(page, "Max", "/?lang=fr");
  await waitForOpeningPlayed(page);
  const spoken = voice.ttsBodies.length;
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(english, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).press("Enter");
  await expect.poll(() => voice.ttsBodies.length).toBeGreaterThan(spoken);
  expect(new Set(voice.ttsBodies.map(body => body.languageCode))).toEqual(new Set(["fr"]));
  const urls = await voice.sttUrls();
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    expect(url.searchParams.get("language")).toBe("fr");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
  }
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

/** Serves interface translations (lot M3b) as the player read returns them. */
async function serveTranslations(page: Page, values: Record<string, string>) {
  const reads: string[] = [];
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/translations_global**`, route => {
    reads.push(route.request().url());
    return json(route, Object.entries(values).map(([field, value]) => ({ field, value })));
  });
  return reads;
}

const WELCOME_EN = {
  "welcome.title": "Where is Ava?",
  "welcome.tagline": "After the film, the characters can still talk to you.",
  "welcome.intro": "The film is over, but the story is not.",
  "welcome.start": "Start",
};

test.describe("langue M3b : écrans joueur dans la langue de la session", () => {
  test.use({ locale: "fr-FR" });

  test("cliquer English affiche l'accueil anglais avant « Start », puis Français rend le texte d'origine", async ({ page }) => {
    await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true,
      extraSettings: { ava_locale_settings: { en: "public" } } });
    const reads = await serveTranslations(page, WELCOME_EN);
    await page.goto("/");
    const selector = page.getByRole("radiogroup", { name: "Langue" });
    await expect(selector.getByRole("radio", { name: "Français" })).toHaveAttribute("aria-checked", "true");
    const main = page.locator("#root");
    await expect(page.getByRole("button", { name: "Commencer" })).toBeVisible();
    const french = await main.innerText();
    expect(reads).toHaveLength(0);

    await selector.getByRole("radio", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "Where is Ava?" })).toBeVisible();
    await expect(page.getByText(WELCOME_EN["welcome.tagline"])).toBeVisible();
    await expect(page.getByText(WELCOME_EN["welcome.intro"])).toBeVisible();
    await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // The language label has no translation in this fixture: it shows French.
    await expect(page.getByRole("radiogroup", { name: "Langue" })).toBeVisible();

    await page.getByRole("radiogroup", { name: "Langue" }).getByRole("radio", { name: "Français" }).click();
    await expect(page.getByRole("button", { name: "Commencer" })).toBeVisible();
    expect(await main.innerText()).toBe(french);
    // Back to English: the translations come from the cache, no second read.
    await page.getByRole("radiogroup", { name: "Langue" }).getByRole("radio", { name: "English" }).click();
    await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();
    expect(reads).toHaveLength(1);
  });

  test("sans seconde langue ouverte, l'accueil reste celui d'aujourd'hui et rien n'est lu", async ({ page }) => {
    await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
    const reads = await serveTranslations(page, WELCOME_EN);
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Commencer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Où est Ava ?" })).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Langue" })).toHaveCount(0);
    expect(reads).toHaveLength(0);
  });

  test("parcours complet sans voix en anglais : chaque écran lit le catalogue en", async ({ page }) => {
    test.setTimeout(60_000);
    // Every catalogue text, marked « EN », markers kept: a French text left on a screen shows.
    const english = Object.fromEntries(Object.entries(UI_CATALOG).map(([key, entry]) => [key, `EN ${entry.fr}`]));
    await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true,
      extraSettings: { ava_locale_settings: { en: "public" } } });
    await serveTranslations(page, english);
    const inserts = await recordSessionInserts(page);
    await page.goto("/?lang=en");
    await expect(page.getByRole("heading", { name: english["welcome.title"] })).toBeVisible();
    await page.getByRole("button", { name: english["welcome.start"] }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await page.getByRole("button", { name: english["film.notSeen"], exact: true }).click();
    await page.getByRole("button", { name: english["filmCard.continue"], exact: true }).click();
    await expect(page.getByText(english["characters.prompt"])).toBeVisible();
    await page.getByRole("button", { name: "EN Appeler Max", exact: true }).click();
    await expect(page.getByRole("img", { name: "EN Portrait d’Max" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: english["conversation.hangUp"], exact: true }).click();
    await page.getByRole("button", { name: english["characters.endExperience"], exact: true }).click();
    await expect(page.getByText(english["questionnaire.title"])).toBeVisible();
    await expect(page.getByRole("button", { name: english["questionnaire.skip"], exact: true })).toBeVisible();
    await page.getByRole("button", { name: english["questionnaire.send"], exact: true }).click();
    await expect(page.getByText(english["thanks.title"])).toBeVisible();
    await page.getByRole("button", { name: english["thanks.restart"] }).click();
    await expect(page.getByRole("heading", { name: english["welcome.title"] })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(inserts[0]).toMatchObject({ locale: "en" });
  });
});

/**
 * Serves every read of `translations_global` (lot M10): interface texts, and the
 * scripted lines of the characters (scope `character`, `entity_id` the character,
 * `field` the hash of the French line, as `characterLines.ts` reads them).
 */
async function serveSessionTranslations(page: Page, ui: Record<string, string>, lines: Record<string, Record<string, string>>,
  questions: Record<string, string> = {}) {
  const scopes: string[] = [];
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/translations_global**`, route => {
    const scope = new URL(route.request().url()).searchParams.get("scope") ?? "";
    scopes.push(scope);
    if (scope === "eq.character") {
      return json(route, Object.entries(lines).flatMap(([character, byFrench]) =>
        Object.entries(byFrench).map(([french, value]) => ({ entity_id: character, field: `line.${sourceHash(french)}`, value }))));
    }
    if (scope === "eq.questionnaire") {
      return json(route, Object.entries(questions).map(([french, value]) => ({ entity_id: "question", field: `line.${sourceHash(french)}`, value })));
    }
    return json(route, Object.entries(ui).map(([field, value]) => ({ field, value })));
  });
  return scopes;
}

test.describe("langue M10 : parcours anglais complet, services simulés", () => {
  test("accueil → appel avec un échange à la voix → fin → questionnaire, tout dans la langue de la session", async ({ page }) => {
    test.setTimeout(90_000);
    // Every catalogue text marked « EN »: a French interface text left on a screen shows.
    const english = Object.fromEntries(Object.entries(UI_CATALOG).map(([key, entry]) => [key, `EN ${entry.fr}`]));
    const greeting = "Hello, Max speaking.";
    const fakes = await installNetworkFakes(page, HANDOFF_TURNS, { ttsSuccess: true, characterOpenings: true,
      extraSettings: { ava_locale_settings: { en: "public" } } });
    const voice = await recordVoiceRequests(page);
    const scopes = await serveSessionTranslations(page, english, { max: { "Allô, ici Max.": greeting } });
    const inserts = await recordSessionInserts(page);

    // Welcome, teaser, film question, character choice: the session language from the link.
    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: english["welcome.title"] })).toBeVisible();
    await page.getByRole("button", { name: english["welcome.start"] }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await page.getByRole("button", { name: english["film.notSeen"], exact: true }).click();
    await page.getByRole("button", { name: english["filmCard.continue"], exact: true }).click();
    await expect(page.getByText(english["characters.prompt"])).toBeVisible();
    await page.getByRole("button", { name: "EN Appeler Max", exact: true }).click();
    await expect(page.getByRole("img", { name: "EN Portrait d’Max" })).toBeVisible({ timeout: 10_000 });

    // The call: the scripted greeting is said in English, then one spoken exchange.
    await expect.poll(() => voice.ttsBodies.some(body => JSON.stringify(body).includes(greeting)), { timeout: 15_000 }).toBe(true);
    const record = page.getByRole("button", { name: english["conversation.startRecording"], exact: true });
    await expect(record).toBeEnabled();
    await record.click();
    await expect(page.getByText(HANDOFF_TURNS[0], { exact: false })).toBeVisible();
    await page.getByRole("button", { name: english["conversation.stopRecording"], exact: true }).press("Enter");
    await expect.poll(fakes.getMaxTurnCount, { timeout: 20_000 }).toBe(1);
    await expect.poll(() => voice.ttsBodies.length).toBeGreaterThan(1);
    expect(new Set(voice.ttsBodies.map(body => body.languageCode))).toEqual(new Set(["en"]));
    expect(voice.ttsBodies.some(body => JSON.stringify(body).includes("Allô, ici Max."))).toBe(false);
    const urls = await voice.sttUrls();
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.searchParams.get("language")).toBe("en");
    expect(scopes).toContain("eq.character");

    // End of the call, end of the experience, questionnaire, thanks.
    await page.getByRole("button", { name: english["conversation.hangUp"], exact: true }).click();
    await page.getByRole("button", { name: english["characters.endExperience"], exact: true }).click();
    await expect(page.getByText(english["questionnaire.title"])).toBeVisible();
    await page.getByRole("button", { name: english["questionnaire.send"], exact: true }).click();
    await expect(page.getByText(english["thanks.title"])).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toMatchObject({ locale: "en" });
    expect(fakes.getSessionUpdates().some(patch => typeof patch === "object" && patch !== null && "questionnaire_responses" in patch)).toBe(true);
  });
});

/**
 * Lot M9b : German interface texts marked with their register. « Sie » is the
 * register of the spoken questionnaire and its review (French « vous »), « du »
 * the register of the rest of the path (French « tu »), as in `REGISTER_RULES`.
 */
/** The six main questions of the spoken questionnaire (French as written), served marked in German. */
const QUESTIONNAIRE_FRENCH = [
    "Vos premières minutes : la vidéo d'introduction et votre rôle de bénévole vous ont-ils aidé à entrer dans l'histoire ?",
    "Comment avez-vous trouvé la prise en main de l'application ?",
    "Comment avez-vous trouvé les personnages ?",
    "Qu'avez-vous ressenti pendant l'expérience ?",
    "Côté technique, quelque chose vous a-t-il gêné ?",
    "Pour finir : qu'avez-vous aimé ou moins aimé ? Idées, propositions ou tout autre retour sont les bienvenus.",
];

function germanCatalog() {
  const sie = (key: string) => key.startsWith("voiceQuestionnaire.") || key.startsWith("voiceReview.");
  return Object.fromEntries(Object.entries(UI_CATALOG).map(([key, entry]) =>
    [key, `${sie(key) ? "DE-Sie" : "DE-du"} ${entry.fr}`]));
}

/** Lines of the screen that carry no German marker: what is left in French, or user and character words. */
async function unmarkedLines(page: Page) {
  return (await page.locator("#root").innerText()).split("\n").map(line => line.trim()).filter(line => line && !line.includes("DE-"));
}

test.describe("langue M9b : parcours allemand complet, services simulés", () => {
  test("accueil → briefing → appel avec un échange à la voix → questionnaire à la voix → relecture → remerciement, « du » puis « Sie »", async ({ page }) => {
    test.setTimeout(120_000);
    const german = germanCatalog();
    const text = (key: string, values: Record<string, string | number> = {}) =>
      Object.entries(values).reduce((out, [name, value]) => out.replace(`{${name}}`, String(value)), german[key]);
    const greeting = "Hallo, hier ist Max.";
    const fakes = await installNetworkFakes(page, HANDOFF_TURNS, { ttsSuccess: true, characterOpenings: true,
      conversationalQuestionnaire: { followUp: null }, extraSettings: { ava_locale_settings: { de: "public" } } });
    const voice = await recordVoiceRequests(page);
    const scopes = await serveSessionTranslations(page, german, { max: { "Allô, ici Max.": greeting } },
      Object.fromEntries(QUESTIONNAIRE_FRENCH.map(question => [question, `DE-Sie ${question}`])));
    const inserts = await recordSessionInserts(page);

    // Welcome, teaser, film question, character choice: the session language from the link.
    await page.goto("/?lang=de");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.getByRole("heading", { name: german["welcome.title"] })).toBeVisible();
    await expect(page.getByRole("button", { name: "Commencer", exact: true })).toHaveCount(0);
    expect(await unmarkedLines(page)).toEqual(["Français", "Deutsch"]);
    await page.getByRole("button", { name: german["welcome.start"] }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await page.getByRole("button", { name: german["film.notSeen"], exact: true }).click();
    await expect(page.getByTestId("film-card")).toBeVisible();
    expect(await unmarkedLines(page)).toEqual([]);
    await page.getByRole("button", { name: german["filmCard.continue"], exact: true }).click();
    await expect(page.getByText(german["characters.prompt"])).toBeVisible();
    // Only the names of the characters stay as written.
    expect(await unmarkedLines(page)).toEqual(["Max", "Emma", "Ava", "Léo"]);
    await expect(page.getByRole("button", { name: "Je n'ai pas vu le film", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "DE-du Appeler Max", exact: true }).click();
    await expect(page.getByRole("img", { name: "DE-du Portrait d’Max" })).toBeVisible({ timeout: 10_000 });

    // The call: scripted greeting said in German, then one spoken exchange (STT and TTS in German).
    await expect.poll(() => voice.ttsBodies.some(body => JSON.stringify(body).includes(greeting)), { timeout: 15_000 }).toBe(true);
    const record = page.getByRole("button", { name: german["conversation.startRecording"], exact: true });
    await expect(record).toBeEnabled();
    await record.click();
    await expect(page.getByText(HANDOFF_TURNS[0], { exact: false })).toBeVisible();
    await page.getByRole("button", { name: german["conversation.stopRecording"], exact: true }).press("Enter");
    await expect.poll(fakes.getMaxTurnCount, { timeout: 20_000 }).toBe(1);
    await expect.poll(() => voice.ttsBodies.length).toBeGreaterThan(1);
    expect(new Set(voice.ttsBodies.map(body => body.languageCode))).toEqual(new Set(["de"]));
    expect(voice.ttsBodies.some(body => JSON.stringify(body).includes("Allô, ici Max."))).toBe(false);
    const urls = await voice.sttUrls();
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.searchParams.get("language")).toBe("de");
    expect(scopes).toContain("eq.character");

    // End of the call, then the spoken questionnaire: « Sie » on every one of its screens.
    await page.getByRole("button", { name: german["conversation.hangUp"], exact: true }).click();
    await page.getByRole("button", { name: german["characters.endExperience"], exact: true }).click();
    await expect(page.getByTestId("questionnaire-welcome")).toBeVisible();
    await expect(page.getByText(german["voiceQuestionnaire.welcomeTitle"])).toBeVisible();
    await expect(page.getByText(german["voiceQuestionnaire.privacy1"])).toBeVisible();
    expect(await unmarkedLines(page)).toEqual([]);
    await page.getByRole("button", { name: german["voiceQuestionnaire.start"] }).click();
    await page.getByRole("button", { name: german["voiceQuestionnaire.continue"], exact: true }).click();
    await page.getByRole("button", { name: german["voiceQuestionnaire.micEnable"], exact: true }).click();
    const status = page.getByTestId("questionnaire-mic-status");
    const answerLabel = german["voiceQuestionnaire.answerLabel"];
    const next = page.getByRole("button", { name: german["voiceQuestionnaire.next"], exact: true });
    for (let i = 0; i < 6; i += 1) {
      await expect(page.getByRole("progressbar", { name: german["voiceQuestionnaire.progress"] }))
        .toHaveAttribute("aria-valuetext", text("voiceQuestionnaire.progressValue", { step: i + 1, total: 6 }));
      await expect(status).toHaveAttribute("data-mic", "listening");
      const words = `Antwort gesprochen Nummer ${i + 1}, bis zum letzten Wort`;
      await expect(page.getByLabel(answerLabel, { exact: true })).not.toHaveValue("");
      await page.evaluate(said => (window as Window & { __e2eSay?: (value: string) => void }).__e2eSay!(said), words);
      await expect(page.getByLabel(answerLabel, { exact: true })).toHaveValue(words);
      await next.click();
      await expect(page.getByLabel(answerLabel, { exact: true })).toHaveCount(0);
      const score = page.getByRole("button", { name: text("voiceQuestionnaire.scoreOption", { score: (i % 5) + 1 }) });
      await score.or(page.getByTestId("questionnaire-score-proposal")).first().waitFor();
      if (await next.isDisabled()) await score.click();
      await next.click();
    }
    // The microphone was opened in German, once per question, never in French.
    for (const url of await voice.sttUrls()) expect(url.searchParams.get("language")).toBe("de");

    // Review (« Sie »), then thanks, then the restart returns to the German welcome.
    await page.getByRole("button", { name: german["voiceQuestionnaire.seeSummary"], exact: true }).click();
    await expect(page.getByText(german["voiceReview.intro"])).toBeVisible();
    // The questions shown are the translated ones, and the review stays in « Sie ».
    expect(await unmarkedLines(page)).toEqual([]);
    await expect(page.getByRole("button", { name: "Valider et envoyer", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: german["voiceReview.send"], exact: true }).click();
    await expect(page.getByText(german["thanks.title"])).toBeVisible();
    expect(await unmarkedLines(page)).toEqual([]);
    await expect(page.getByRole("button", { name: german["thanks.restart"] })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await page.getByRole("button", { name: german["thanks.restart"] }).click();
    await expect(page.getByRole("heading", { name: german["welcome.title"] })).toBeVisible();

    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toMatchObject({ locale: "de" });
    const saved = fakes.getSessionUpdates().find((patch): patch is { questionnaire_responses: { dimensions: Record<string, { answer: string }> } } =>
      typeof patch === "object" && patch !== null && "questionnaire_responses" in patch);
    expect(Object.values(saved!.questionnaire_responses.dimensions).map(d => d.answer))
      .toEqual([1, 2, 3, 4, 5, 6].map(n => `Antwort gesprochen Nummer ${n}, bis zum letzten Wort`));
  });
});

test("capture remplacée : un démarrage rejeté après recommencement laisse le nouveau micro actif", async ({ page }) => {
  test.setTimeout(45_000);
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, skipQuestionnaire: true });
  await page.addInitScript(() => {
    const previous = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let calls = 0;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: () => {
      if (++calls > 1) return previous({ audio: true });
      return new Promise<MediaStream>((_resolve, reject) => {
        (window as Window & { __e2eRejectFirstCapture?: () => void }).__e2eRejectFirstCapture = () => reject(new Error("Old microphone startup rejected"));
      });
    } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Emma" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0), { timeout: 10_000 }).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText("Micro en cours d'ouverture…", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
  await page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true }).click();
  await page.getByRole("button", { name: /Recommencer/ }).click();
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByRole("button", { name: "Arrêter l'enregistrement" })).toBeEnabled();
  await page.evaluate(() => (window as Window & { __e2eRejectFirstCapture?: () => void }).__e2eRejectFirstCapture?.());
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Arrêter l'enregistrement" })).toBeEnabled();
  await expect(page.getByText("Micro indisponible", { exact: true })).toHaveCount(0);
});

test("capture remplacée : couper puis réactiver le micro pendant un flush mains libres laisse le nouveau tour aboutir", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Première question interrompue avant la réponse.", "Une nouvelle question après réactivation du micro."], {
    ttsSuccess: true, characterOpenings: true, handsFree: true, delayFirstSTTFinalMs: 7_000,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0), { timeout: 10_000 }).toBeGreaterThan(0);
  await expectMicOpenedByItself(page);
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __e2eSTTFinals?: number }).__e2eSTTFinals ?? 0)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Couper le micro" }).click();
  await page.getByRole("button", { name: "Activer le micro" }).click();
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(1);
  await expect.poll(fakes.getTtsText).toContain("Réponse de Max pour le tour 1.");
  await expect(page.getByText("Réponse de Max pour le tour 1.", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Couper le micro" }).click();
});

for (const answer of ["vu", "pas_vu"] as const) {
  test(`choix film ${answer} conservé après relecture et transmis au GM`, async ({ page }) => {
    const fakes = await installNetworkFakes(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Commencer" }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await page.getByRole("button", { name: answer === "vu" ? "J'ai vu le film" : "Je n'ai pas vu le film", exact: true }).click();
    await page.getByRole("button", { name: "Continuer", exact: true }).click();
    await page.getByRole("button", { name: "Revoir la vidéo d’introduction" }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    // The replay ends on the same card, without a way to change the answer.
    await expect(page.getByTestId("film-card")).toContainText(answer === "vu" ? "Le procès-verbal correspond au film." : "Pose-leur des questions");
    await expect(page.getByRole("button", { name: "Retour", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Continuer", exact: true }).click();
    await page.getByRole("button", { name: "Appeler Max" }).click();
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
    await expect.poll(() => fakes.getGmFilmContexts().some((prompt) => prompt.includes(`film : ${answer}.`))).toBe(true);
    await expect.poll(() => fakes.getSessionUpdates().some((update) =>
      typeof update === "object" && update !== null && "has_seen_film" in update && update.has_seen_film === answer,
    )).toBe(true);
  });
}

const FILM_CARD_START = ["La protogynie est un phénomène mondial.", "Les services officiels sont débordés, même la police.",
  "Tu fais partie d’un groupe de bénévoles qui apporte un soutien aux personnes traumatisées.",
  "Hier, la famille a appelé la police pour tout avouer."];
const FILM_CARD_SEEN = [...FILM_CARD_START, "Le procès-verbal correspond au film.", "Ils ont besoin de parler.",
  "Aborde les thèmes qui te semblent importants."];
const FILM_CARD_NOT_SEEN = [...FILM_CARD_START, "Ils ont besoin de parler.",
  "Pose-leur des questions pour comprendre ce qui s’est passé.", "Et approfondis les thèmes qui te semblent importants."];

test("carton après la question du film : un texte par réponse, retour pour changer d'avis @iphone @ipad", async ({ page }, testInfo) => {
  await installNetworkFakes(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  const lines = page.getByTestId("film-card").locator("p > span");
  const onScreen = async () => {
    const height = await page.evaluate(() => window.innerHeight);
    for (const name of ["Continuer", "Retour"]) {
      const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  };
  await page.getByRole("button", { name: "J'ai vu le film", exact: true }).click();
  await expect(lines).toHaveText(FILM_CARD_SEEN);
  await expect(page.getByTestId("film-card")).toBeFocused();
  await onScreen();
  await page.screenshot({ path: testInfo.outputPath("carton-film-vu.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await page.getByRole("button", { name: "Je n'ai pas vu le film", exact: true }).click();
  await expect(lines).toHaveText(FILM_CARD_NOT_SEEN);
  await onScreen();
  await page.screenshot({ path: testInfo.outputPath("carton-film-pas-vu.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Appeler Max" })).toBeVisible();
});

test("le teaser démarre automatiquement avec le son puis Passer coupe tout", async ({ page }, testInfo) => {
  await installNetworkFakes(page);

  await page.goto("/");
  const playerBeforeStart = await page.locator("video[aria-label='Video player']").elementHandle();
  expect(playerBeforeStart).not.toBeNull();
  await expect(page.locator("iframe[title='Video player']")).toHaveCount(0);
  await page.getByRole("button", { name: "Commencer" }).click();

  await expect.poll(() => page.evaluate(() => {
    const state = (window as Window & {
      __e2eNativeVideoState?: { playing: boolean; playCount: number };
    }).__e2eNativeVideoState;
    const video = document.querySelector("video[aria-label='Video player']") as HTMLVideoElement | null;
    return Boolean(
      state?.playing &&
      state.playCount > 0 &&
      video?.autoplay &&
      !video.controls &&
      !video.muted &&
      video.volume === 1,
    );
  }), { timeout: 5_000 }).toBe(true);

  const playbackPath = await page.locator("video[aria-label='Video player']").evaluate((video) => ({
    currentSrc: (video as HTMLVideoElement).currentSrc,
    engine: (video as HTMLVideoElement).dataset.playbackEngine,
  }));
  if (testInfo.project.name !== "webkit-media") {
    expect(playbackPath.engine).toBe("hls.js");
    expect(playbackPath.currentSrc).toMatch(/^blob:/);
  } else {
    expect(["hls.js", "native-hls"]).toContain(playbackPath.engine);
  }

  const pauseCountBeforeSkip = await page.evaluate(() =>
    (window as Window & { __e2eNativeVideoState?: { pauseCount: number } }).__e2eNativeVideoState?.pauseCount ?? 0,
  );
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await expect(page.getByRole("heading", { name: "A qui veux-tu parler ?" })).toBeVisible();
  await expect.poll(() => page.evaluate((previousPauseCount) => {
    const state = (window as Window & {
      __e2eNativeVideoState?: { playing: boolean; pauseCount: number };
    }).__e2eNativeVideoState;
    const video = document.querySelector("video[aria-label='Video player']") as HTMLVideoElement | null;
    return Boolean(state && !state.playing && state.pauseCount > previousPauseCount && video?.muted);
  }, pauseCountBeforeSkip), { timeout: 5_000 }).toBe(true);
});

test("une cinématique HLS démarre automatiquement puis Passer coupe son média", async ({ page }) => {
  // WebKit on the shared CI runner can spend most of the default 30 s budget
  // bootstrapping HLS; keep actionability checks enabled with a realistic cap.
  test.setTimeout(60_000);
  const transcripts = [
    "Parle-moi de Max.",
    "Que sais-tu au sujet d'Ava ?",
    "Montre-moi le souvenir familial.",
  ];
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3 });

  await page.goto("/");
  const persistentPlayer = await page.locator("video[aria-label='Video player']").elementHandle();
  expect(persistentPlayer).not.toBeNull();
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  for (let turn = 1; turn <= 3; turn += 1) {
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(transcripts[turn - 1], { exact: false })).toBeVisible();
    const stopRecording = page.getByRole("button", { name: "Arrêter l'enregistrement" });
    await expect(stopRecording).toBeEnabled();
    await stopRecording.press("Enter");
    if (turn < 3) {
      await expect.poll(fakes.getTtsText).toContain(`Réponse de Max pour le tour ${turn}.`);
      await expect(page.getByText(`Réponse de Max pour le tour ${turn}.`)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
    }
  }

  const skipVideo = page.getByRole("button", { name: /Passer/ });
  await expect(skipVideo).toBeVisible({ timeout: 10_000 });
  expect(await page.locator("video[aria-label='Video player']").evaluate((video, initialPlayer) =>
    video === initialPlayer,
  persistentPlayer)).toBe(true);
  await expect(page.locator("iframe[title='Video player']")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const state = (window as Window & {
      __e2eNativeVideoState?: { playing: boolean; playCount: number };
    }).__e2eNativeVideoState;
    const video = document.querySelector("video");
    return Boolean(state?.playing && state.playCount > 0 && video && !video.muted && video.autoplay);
  }), { timeout: 5_000 }).toBe(true);

  const pauseCountBeforeSkip = await page.evaluate(() =>
    (window as Window & { __e2eNativeVideoState?: { pauseCount: number } }).__e2eNativeVideoState?.pauseCount ?? 0,
  );
  await skipVideo.click();
  await expect.poll(() => page.evaluate((previousPauseCount) => {
    const state = (window as Window & {
      __e2eNativeVideoState?: { playing: boolean; pauseCount: number };
    }).__e2eNativeVideoState;
    return Boolean(state && !state.playing && state.pauseCount > previousPauseCount);
  }, pauseCountBeforeSkip), { timeout: 5_000 }).toBe(true);
});

// ---- Lot 3b : transition cinématique -----------------------------------------
const CINEMATIC_E2E_VIDEO_ID = "44444444-4444-4444-8444-444444444444";
const audioState = (page: Page) => page.evaluate(() =>
  (window as Window & { __e2eAudioState?: { ended: number; paused: number } }).__e2eAudioState ?? { ended: 0, paused: 0 });
const nativeVideoPlaying = (page: Page) => page.evaluate(() =>
  Boolean((window as Window & { __e2eNativeVideoState?: { playing: boolean } }).__e2eNativeVideoState?.playing));
const veilPhase = (page: Page) => page.getByTestId("cinematic-veil").getAttribute("data-phase");

test("lot 3b : décision après la réplique, joueur silencieux — fondu au noir, vidéo, Passer puis retour et micro rendu", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial.", "Et après ce souvenir ?"];
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true });
  await startCharacterConversation(page, "Max");
  let endedBeforeReply = 0;
  for (let turn = 1; turn <= 3; turn += 1) {
    await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(transcripts[turn - 1], { exact: false })).toBeVisible();
    if (turn === 3) {
      endedBeforeReply = (await audioState(page)).ended;
      await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 1_500; });
    }
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  }

  // The GM judges the delivered reply: the whole reply plays first, never cut.
  const skipVideo = page.getByRole("button", { name: /Passer/ });
  await expect(skipVideo).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => nativeVideoPlaying(page), { timeout: 5_000 }).toBe(true);
  const audio = await audioState(page);
  expect(audio.paused).toBe(0);
  expect(audio.ended).toBeGreaterThan(endedBeforeReply);
  // No native tooltip and no pointer over the playing video.
  await expect(page.locator("video[aria-label='Video player']")).not.toHaveAttribute("title", /.*/);
  expect(await veilPhase(page)).toBe("playing");
  await expect(page.getByTestId("cinematic-announced")).toHaveCount(0);

  // « Passer » fades to black then back to Max; listening reopens only after the fade-in.
  await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 10; });
  await skipVideo.click();
  await expect.poll(() => veilPhase(page)).toMatch(/closing|fading_in/);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeDisabled();
  await expect.poll(() => veilPhase(page), { timeout: 5_000 }).toBe("idle");
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(transcripts[3], { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await expect.poll(fakes.getTtsText).toContain("Réponse de Max pour le tour 4.");

  const played = fakes.getExperienceEvents().find((event) => event.event_type === "cinematic_played");
  expect(played?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, deferrals: 0 });
  // Decision → video start includes the named fade to black.
  expect(Number(played?.payload.decisionToStartMs)).toBeGreaterThanOrEqual(600);
  expect(fakes.getExperienceEvents().map((event) => event.event_type)).toEqual(expect.arrayContaining(["cinematic_recommended", "cinematic_skipped"]));
});

/**
 * Hands-free: Max answers turn 3, then the player keeps speaking while the GM
 * decides. Returns once the cinematic was recommended during that speech.
 */
async function speakWhileGmDecides(page: Page, fakes: Awaited<ReturnType<typeof installNetworkFakes>>) {
  const recognize = (text: string) => page.evaluate(value =>
    (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.(value), text);
  await startCharacterConversation(page, "Max");
  await expectMicOpenedByItself(page);
  await expect.poll(fakes.getGmPostTurnCount, { timeout: 10_000 }).toBe(1);
  for (const [index, text] of ["Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial."].entries()) {
    await expect(page.getByRole("status")).toHaveText(/À l'écoute/, { timeout: 10_000 });
    await recognize(text);
    await expect.poll(fakes.getGmPostTurnCount, { timeout: 10_000 }).toBe(index + 2);
  }
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(3);
  await expect(page.getByRole("status")).toHaveText(/À l'écoute/, { timeout: 10_000 });
  const words = ["Je", "continue", "à", "parler", "de", "ce", "souvenir", "pendant", "que", "tu", "réfléchis", "encore", "un", "peu", "plus"];
  const recommended = () => fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_recommended");
  let spoken = 0;
  while (!recommended() && spoken < words.length - 1) {
    spoken += 1;
    await recognize(words.slice(0, spoken).join(" "));
    await page.waitForTimeout(300);
  }
  expect(recommended()).toBe(true);
  // Next reply lasts long enough to observe the announcement while Max speaks.
  await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 3_000; });
  await recognize(words.slice(0, spoken + 1).join(" "));
  // Decided while the player speaks: no video, no sign, the player is not cut.
  await expect(page.getByTestId("cinematic-announced")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Passer/ })).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect(fakes.getMaxTurnCount()).toBe(3);
  return words.slice(0, 3).join(" ");
}

test("lot 3b : mains libres, décision pendant que le joueur parle — reportée, annoncée pendant la réplique suivante, puis jouée", async ({ page }) => {
  test.setTimeout(90_000);
  const fakes = await installNetworkFakes(page, ["Parle-moi de Max.", ""], { handsFree: true, p2: true, ttsSuccess: true,
    triggerVideoAtLabel: 3, delayGmMs: 1_500 });
  const spokenPrefix = await speakWhileGmDecides(page, fakes);

  // The utterance becomes turn 4: the cinematic is announced while Max answers it, uncut.
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(4);
  expect(fakes.getCharacterCalls()[3]).toContain(spokenPrefix);
  const announced = page.getByTestId("cinematic-announced");
  await expect(announced).toBeVisible({ timeout: 10_000 });
  await expect(announced).toContainText("Une vidéo arrive");
  // Under the character capsules, never over the conversation.
  await expect(page.locator("header").getByTestId("cinematic-announced")).toBeVisible();
  expect(await veilPhase(page)).toBe("pending");
  const endedAtAnnouncement = (await audioState(page)).ended;
  expect(await nativeVideoPlaying(page)).toBe(false);

  const skipVideo = page.getByRole("button", { name: /Passer/ });
  await expect(skipVideo).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => nativeVideoPlaying(page), { timeout: 5_000 }).toBe(true);
  const audio = await audioState(page);
  expect(audio.paused).toBe(0);
  expect(audio.ended).toBeGreaterThan(endedAtAnnouncement);
  const played = fakes.getExperienceEvents().find((event) => event.event_type === "cinematic_played");
  expect(played?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, deferrals: 1 });

  // After the video the microphone is re-armed and listening again.
  await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 10; });
  await skipVideo.click();
  await expect.poll(() => veilPhase(page), { timeout: 5_000 }).toBe("idle");
  await expect(page.getByRole("status")).toHaveText(/À l'écoute/, { timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Couper le micro" })).toBeVisible();
});

test("lot 3b : mains libres, Ignorer annule la séquence annoncée sans la jouer ni couper la réplique", async ({ page }) => {
  test.setTimeout(90_000);
  const fakes = await installNetworkFakes(page, ["Parle-moi de Max.", ""], { handsFree: true, p2: true, ttsSuccess: true,
    triggerVideoAtLabel: 3, delayGmMs: 1_500 });
  await speakWhileGmDecides(page, fakes);

  const announced = page.getByTestId("cinematic-announced");
  await expect(announced).toBeVisible({ timeout: 10_000 });
  const endedAtAnnouncement = (await audioState(page)).ended;
  await announced.getByRole("button", { name: "Ignorer" }).click();
  await expect(announced).toHaveCount(0);
  await expect.poll(async () => (await audioState(page)).ended, { timeout: 10_000 }).toBeGreaterThan(endedAtAnnouncement);
  expect((await audioState(page)).paused).toBe(0);
  await expect(page.getByRole("status")).toHaveText(/À l'écoute/, { timeout: 10_000 });
  await expect(page.getByRole("button", { name: /Passer/ })).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect(await veilPhase(page)).toBe("idle");
  const skipped = fakes.getExperienceEvents().find((event) => event.event_type === "cinematic_skipped");
  expect(skipped?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, skipped: true, stage: "pending" });
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played")).toBe(false);
});

// ---- Cinématiques superposées à la réponse ------------------------------------
const OVERLAY_SETTINGS = { ava_video_trigger_settings: { PRESENTATION: "overlay", OVERLAY_VIDEO_GAIN_DB: -15 } };
/** The fake media never ends by itself: end it as the browser would. */
const endCinematicVideo = (page: Page) => page.locator("video[aria-label='Video player']").evaluate((video: HTMLVideoElement) => {
  video.dispatchEvent(new Event("ended"));
});
const overlayRoot = (page: Page) => page.locator("[data-cinematic-overlay=true]");

/** Local review captures only: a light image behind the text, the hardest case to read. */
async function shootOverlay(page: Page, step: string) {
  if (!process.env.OVERLAY_SPEECH_SHOT) return;
  await page.addStyleTag({ content: "video[aria-label='Video player'] { background: linear-gradient(160deg, #dfe9f2, #f7efe0 55%, #b9c7a8) !important; }" });
  await page.screenshot({ path: `${process.env.OVERLAY_SPEECH_SHOT}-${step}.png` });
}

/** PTT turns 1–3; the third reply lasts `replyMs` and is the one the GM illustrates. */
async function speakThreeTurns(page: Page, transcripts: string[], replyMs: number, path?: string) {
  await startCharacterConversation(page, "Max", path);
  for (let turn = 1; turn <= 3; turn += 1) {
    await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(transcripts[turn - 1], { exact: false })).toBeVisible();
    if (turn === 3) {
      await page.evaluate((ms) => {
        const testWindow = window as Window & { __e2eLongAudioMs?: number; __e2eVideoPlayingEvent?: boolean };
        testWindow.__e2eLongAudioMs = ms;
        testWindow.__e2eVideoPlayingEvent = true;
      }, replyMs);
    }
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  }
}

test("superposition : la vidéo remplace Max pendant sa réponse, son atténué, sans couper ni retenir la parole", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial.", "Et Ava, tu la connais ?"];
  const longReply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement sur l'eau.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, longReply] as unknown as string[], extraSettings: OVERLAY_SETTINGS });
  await speakThreeTurns(page, transcripts, 5_000);
  const endedBefore = (await audioState(page)).ended;

  // Shown over the reply: the conversation screen stays (transparent), no black veil, no « Passer ».
  await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
  expect(await veilPhase(page)).toBe("overlay_showing");
  expect(await nativeVideoPlaying(page)).toBe(true);
  await expect(page.getByRole("button", { name: /Passer/ })).toHaveCount(0);
  await expect(page.getByTestId("cinematic-announced")).toHaveCount(0);
  const sound = await page.locator("video[aria-label='Video player']").evaluate((video: HTMLVideoElement) =>
    ({ muted: video.muted, volume: video.volume }));
  expect(sound.muted).toBe(false);
  expect(sound.volume).toBeCloseTo(0.178, 2);
  expect((await audioState(page)).paused).toBe(0);
  expect((await audioState(page)).ended).toBe(endedBefore);

  // The reply ends first (cinematics lot 1): the video plays on, listening reopens at once (nothing is held).
  await expect.poll(async () => (await audioState(page)).ended, { timeout: 10_000 }).toBeGreaterThan(endedBefore);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await expect(overlayRoot(page)).toBeVisible();
  expect(await veilPhase(page)).toBe("overlay_showing");
  expect(await nativeVideoPlaying(page)).toBe(true);
  expect((await audioState(page)).paused).toBe(0);

  // The player may speak over the video: a discreet sign, then the words at once.
  await expect(page.getByTestId("can-speak")).toBeVisible();
  await expect(page.getByTestId("player-words")).toHaveCount(0);
  await shootOverlay(page, "desktop-can-speak");
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByTestId("player-words")).toContainText("Et Ava, tu la connais ?");
  await expect(page.getByTestId("player-words")).toBeVisible();
  expect(await veilPhase(page)).toBe("overlay_showing");
  expect(await nativeVideoPlaying(page)).toBe(true);
  await shootOverlay(page, "desktop-words");

  // The video ends on its own: soft fade, then back to Max.
  await endCinematicVideo(page);
  await expect(overlayRoot(page)).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(() => veilPhase(page), { timeout: 5_000 }).toBe("idle");
  // The sentence is still being said: the end of the video cut nothing.
  await expect(page.getByRole("button", { name: "Arrêter l'enregistrement" })).toBeVisible();
  await expect(page.getByTestId("player-words")).toContainText("Et Ava, tu la connais ?");

  const events = fakes.getExperienceEvents();
  // Chosen on the reply text by the dedicated selector, never by the post-reply GM.
  expect(fakes.getOverlaySelectionCount()).toBe(1);
  const recommended = events.find((event) => event.event_type === "cinematic_recommended");
  expect(recommended?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", source: "overlay_selector" });
  const played = events.find((event) => event.event_type === "cinematic_played");
  expect(played?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", deferrals: 0 });
  expect(Number(played?.payload.decisionToStartMs)).toBeLessThan(2_500);
  const completed = events.find((event) => event.event_type === "cinematic_completed");
  expect(completed?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", outcome: "played_after_reply",
    playsToEnd: true });
  expect(Number(completed?.payload.visibleMs)).toBeGreaterThan(0);
  expect(Number(completed?.payload.afterReplyMs)).toBeGreaterThanOrEqual(0);
  expect(events.filter((event) => event.event_type === "cinematic_played")).toHaveLength(1);
});

test.describe("superposition sur téléphone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("le joueur voit qu'il peut parler, puis ses mots, pendant la vidéo", async ({ page }) => {
    test.setTimeout(60_000);
    const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial.", "Et Ava, tu la connais ?"];
    const longReply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement sur l'eau.";
    await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
      characterReplies: [undefined, undefined, longReply] as unknown as string[], extraSettings: OVERLAY_SETTINGS });
    await speakThreeTurns(page, transcripts, 5_000, "/?ecran=telephone");
    await expect(page.locator('[data-layout="call"]')).toBeVisible();
    await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("can-speak")).toHaveCount(0);
    await expect(page.getByTestId("can-speak")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("player-words")).toHaveCount(0);
    await shootOverlay(page, "phone-can-speak");
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByTestId("player-words")).toContainText("Et Ava, tu la connais ?");
    await expect(page.getByTestId("player-words")).toBeVisible();
    expect(await veilPhase(page)).toBe("overlay_showing");
    await shootOverlay(page, "phone-words");
  });
});

test("superposition : réponse trop courte — pas de vidéo, la réponse reste normale et la vidéo reste disponible", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial."];
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true, extraSettings: OVERLAY_SETTINGS });
  await speakThreeTurns(page, transcripts, 1_500);
  await expect.poll(() => fakes.getExperienceEvents().some((event) =>
    event.event_type === "cinematic_blocked"
      && ["overlay_reply_too_short", "overlay_reply_over"].includes(String(event.payload.blockedReason))), { timeout: 10_000 }).toBe(true);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await veilPhase(page)).toBe("idle");
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect((await audioState(page)).paused).toBe(0);
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played")).toBe(false);
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_recommended")).toBe(false);
  // Not enough reply left: no selection call at all.
  expect(fakes.getOverlaySelectionCount()).toBe(0);
});

test("superposition : récit au passé — la cinématique est bien recherchée", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Raconte-moi ta journée."];
  const longReply = "Ce matin j'ai rangé l'atelier, trié des vis, puis j'ai attendu le facteur qui n'est jamais venu, et la soirée a passé sans bruit.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, longReply] as unknown as string[], extraSettings: OVERLAY_SETTINGS,
    overlaySelection: { videoId: null } });
  await speakThreeTurns(page, transcripts, 4_000);
  await expect.poll(() => fakes.getExperienceEvents().some((event) =>
    event.event_type === "cinematic_blocked" && event.payload.blockedReason === "overlay_selection_none"), { timeout: 10_000 }).toBe(true);
  expect(fakes.getOverlaySelectionCount()).toBeGreaterThan(0);
});

test("superposition : aucune vidéo pertinente selon la sélection — la réponse reste normale", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que fais-tu dans l'atelier ?"];
  const longReply = "Ce matin je range l'atelier, je trie des vis, j'attends le facteur qui ne vient jamais, et la soirée passe sans bruit.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, longReply] as unknown as string[], extraSettings: OVERLAY_SETTINGS,
    overlaySelection: { videoId: null } });
  await speakThreeTurns(page, transcripts, 4_000);
  await expect.poll(() => fakes.getExperienceEvents().some((event) =>
    event.event_type === "cinematic_blocked" && event.payload.blockedReason === "overlay_selection_none"), { timeout: 10_000 }).toBe(true);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect((await audioState(page)).paused).toBe(0);
  // The post-reply GM recommended this video, but overlay mode never plays it after the reply.
  expect(fakes.getGmPostTurnCount()).toBeGreaterThanOrEqual(3);
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played")).toBe(false);
});

// Memories lot 16 — the video's own box « Après la réplique » wins over « À la phrase repère ».
test("extrait coché « Après la réplique » : joué après la voix, micro retenu jusqu'au retour", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que s'est-il passé au bord du lac ?"];
  const reply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, reply] as unknown as string[],
    extraSettings: { ava_extract_settings: { ENABLED: true, MIN_TURNS_BEFORE_FIRST: 2, MIN_TURNS_BETWEEN: 2, PLACEMENT: "cue" },
      // The souvenirs sent for a reply are known from the optimized instructions (every environment uses them).
      ava_gameplay_settings: { RAG_SUMMARY_EVERY_N_TURNS: 4, MAX_PROMPT_VARIANT: "optimized_v3" } },
    ragSouvenir: "### SOUVENIR MAX J-1.01\nUn dimanche au bord du lac, le vent soufflait fort et les bateaux rentraient au port.",
    videoFields: { title: "Dimanche au lac", nature: "extract", dialogue: "silent", after_reply: true, memory_refs: ["max:J-1.01"],
      description: "Un dimanche au bord du lac, des bateaux rentrent au port." } });
  await speakThreeTurns(page, transcripts, 7_000);
  const events = () => fakes.getExperienceEvents();
  await expect.poll(() => events().find((event) => event.event_type === "cinematic_recommended")?.payload, { timeout: 10_000 })
    .toMatchObject({ source: "extract_selector", presentation: "interrupt", afterReplyBox: true });
  const endedAtDecision = (await audioState(page)).ended;
  // The character is still speaking: nothing over it, and the microphone is already held.
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeDisabled();

  const skipVideo = page.getByRole("button", { name: /Passer/ });
  await expect.poll(() => nativeVideoPlaying(page), { timeout: 15_000 }).toBe(true);
  expect((await audioState(page)).ended).toBeGreaterThan(endedAtDecision);
  expect((await audioState(page)).paused).toBe(0);
  // While the video plays, the call screen (and its microphone button) is not reachable.
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toHaveCount(0);
  await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 10; });
  await skipVideo.click();
  await expect.poll(() => veilPhase(page), { timeout: 5_000 }).toBe("idle");
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
});

// « L'image suit le moment raconté » (TOLD_MOMENT): the cinematic of the moment told, then the extract of the next moment,
// chosen while that cinematic is still on screen: it waits for its end (Ulrich, 17 December 2026).
test("moment raconté : la cinématique du moment, puis l'extrait du moment suivant attend sa fin", async ({ page }) => {
  test.setTimeout(90_000);
  const extractId = "45454545-4545-4545-8545-454545454545";
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que s'est-il passé dehors ?", "Et avant, vous étiez où ?"];
  const replies = ["Hier soir, Léo est tombé dans la neige devant le chalet, et je suis resté debout près de lui sans pouvoir bouger.",
    "Ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement sur l'eau."];
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true, characterReplies: [undefined, undefined, ...replies] as unknown as string[],
    extraSettings: { ava_video_trigger_settings: { ...OVERLAY_SETTINGS.ava_video_trigger_settings, TOLD_MOMENT: true, LIVE_TEST_MODE: true },
      ava_extract_settings: { ENABLED: true, MIN_TURNS_BEFORE_FIRST: 2, MIN_TURNS_BETWEEN: 2, PLACEMENT: "during" } },
    videoFields: { title: "Léo dans la neige", memory_refs: ["max:J-1.02"] },
    secondVideoFields: { id: extractId, title: "Dimanche au lac", nature: "extract", dialogue: "silent", memory_refs: ["max:J-1.01"] } });
  await speakThreeTurns(page, transcripts, 5_000);
  await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
  const recommended = () => fakes.getExperienceEvents().filter((event) => event.event_type === "cinematic_recommended").map((event) => event.payload);
  expect(recommended()).toMatchObject([{ videoId: CINEMATIC_E2E_VIDEO_ID, source: "told_moment", toldMoment: { status: "told", refs: ["max:J-1.02"] } }]);

  // The player speaks over the cinematic; the next reply tells the moment of the extract.
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
  await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 12_000; });
  const endedBefore = (await audioState(page)).ended;
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByTestId("player-words")).toContainText(transcripts[3]);
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await expect.poll(() => fakes.getToldMomentCount(), { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(1_000);
  // The cinematic keeps the screen, the extract is neither shown nor lost.
  expect(await veilPhase(page)).toBe("overlay_showing");
  expect(recommended()).toHaveLength(1);
  expect(fakes.getExperienceEvents().some((event) => event.payload.blockedReason === "extract_video_overlap")).toBe(false);

  await endCinematicVideo(page);
  await expect.poll(() => recommended().length, { timeout: 10_000 }).toBe(2);
  expect(recommended()[1]).toMatchObject({ videoId: extractId, source: "extract_selector", presentation: "overlay", waitedForScreenMs: expect.any(Number) });
  await expect.poll(() => fakes.getExperienceEvents().filter((event) => event.event_type === "cinematic_played").length, { timeout: 10_000 }).toBe(2);
  await expect(overlayRoot(page)).toBeVisible();
  // Test mode (lot 3): the extract is rated with one tap, like a cinematic, and nothing moves.
  const written = page.waitForRequest((request) => request.method() === "POST" && request.url().includes("/rest/v1/cinematic_feedback"));
  await page.getByRole("radiogroup", { name: /Noter cet extrait du film/ }).getByRole("radio", { name: /^4 :/ }).click();
  expect((await written).postDataJSON()).toMatchObject({ video_id: extractId, source: "live", kind: "rating", score: 4, structured: { presentation: "overlay", nature: "extract" } });
  expect(await veilPhase(page)).toBe("overlay_showing");
  // Lot 4: the cinematic of the turn before had no score; once the screen is free it can still get one, then the bar leaves.
  await expect(page.getByTestId("cinematic-late-title")).toHaveCount(0);
  await endCinematicVideo(page);
  await expect(page.getByTestId("cinematic-late-title")).toHaveText("Cinématique d'avant : « Léo dans la neige »", { timeout: 10_000 });
  const late = page.waitForRequest((request) => request.method() === "POST" && request.url().includes("/rest/v1/cinematic_feedback"));
  await page.getByRole("radiogroup", { name: /Noter après coup la cinématique « Léo dans la neige »/ }).getByRole("radio", { name: /^2 :/ }).click();
  expect((await late).postDataJSON()).toMatchObject({ video_id: CINEMATIC_E2E_VIDEO_ID, source: "live", kind: "rating", score: 2, video_position_ms: null, structured: { late: true } });
  await expect(page.getByTestId("cinematic-live-rating")).toHaveCount(0);
  // The voice was never cut nor held.
  expect((await audioState(page)).paused).toBe(0);
  expect((await audioState(page)).ended).toBe(endedBefore);
});

// Lot 2 (Ulrich, 17 December 2026): a moment told without any image to show keeps the character on screen, even when the
// selector finds a general cinematic; the same cinematic still comes when nothing is told.
test("moment raconté sans image : aucune cinématique générale, elle revient quand rien n'est raconté", async ({ page }) => {
  test.setTimeout(90_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que s'est-il passé ce jour-là ?", "À quoi tu penses ?"];
  const replies = ["Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement.",
    "Je me souviens de ce dimanche, oui, et je n'ai pas envie d'en dire plus maintenant, il y a trop de choses qui se mélangent dans ma tête ce soir."];
  // Extracts are off: the moment of the lake has a video, but nothing this turn may show.
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true, characterReplies: [undefined, undefined, ...replies] as unknown as string[],
    extraSettings: { ava_video_trigger_settings: { ...OVERLAY_SETTINGS.ava_video_trigger_settings, TOLD_MOMENT: true }, ava_extract_settings: { ENABLED: false } },
    secondVideoFields: { id: "45454545-4545-4545-8545-454545454545", title: "Dimanche au lac", nature: "extract", dialogue: "silent", memory_refs: ["max:J-1.01"] } });
  await speakThreeTurns(page, transcripts, 4_000);
  const events = () => fakes.getExperienceEvents();
  await expect.poll(() => events().find((event) => event.payload.blockedReason === "overlay_told_moment_no_image")?.payload, { timeout: 10_000 })
    .toMatchObject({ toldMoment: { status: "told", refs: ["max:J-1.01"] } });
  // The selector did propose the general cinematic.
  expect(fakes.getOverlaySelectionCount()).toBeGreaterThan(0);
  expect(events().some((event) => event.event_type === "cinematic_recommended")).toBe(false);
  await expect(overlayRoot(page)).toHaveCount(0);

  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(transcripts[3], { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
  expect(events().find((event) => event.event_type === "cinematic_recommended")?.payload)
    .toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, source: "overlay_selector", toldMoment: { status: "none" } });
});

// 31 December 2026: a present state is not a scene, so a general cinematic comes at once; a story keeps the screen free until,
// with the fallback on, three exchanges went by without any cinematic.
for (const rule of [
  { name: "référence « aujourd'hui » : la cinématique générale vient dès ce tour", ref: "max:aujourd'hui.01", over: "standing_only", fallback: false, quietTurns: 0 },
  { name: "repli : la cinématique générale revient après trois échanges sans cinématique", ref: "max:J-1.01", over: "fallback", fallback: true, quietTurns: 1 },
]) {
  test(`moment raconté sans image, ${rule.name}`, async ({ page }) => {
    test.setTimeout(90_000);
    const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que s'est-il passé ce jour-là ?", "Et ensuite ?"];
    const reply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement.";
    const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
      characterReplies: [undefined, undefined, reply, reply] as unknown as string[],
      extraSettings: { ava_video_trigger_settings: { ...OVERLAY_SETTINGS.ava_video_trigger_settings, TOLD_MOMENT: true, TOLD_MOMENT_FALLBACK: rule.fallback },
        ava_extract_settings: { ENABLED: false } },
      secondVideoFields: { id: "45454545-4545-4545-8545-454545454545", title: "Dimanche au lac", nature: "extract", dialogue: "silent", memory_refs: [rule.ref] } });
    await speakThreeTurns(page, transcripts, 4_000);
    const recommended = () => fakes.getExperienceEvents().filter((event) => event.event_type === "cinematic_recommended");
    if (rule.quietTurns) {
      await expect.poll(() => fakes.getExperienceEvents().some((event) => event.payload.blockedReason === "overlay_told_moment_no_image"), { timeout: 10_000 }).toBe(true);
      expect(recommended()).toHaveLength(0);
      await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
      await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
      await expect(page.getByText(transcripts[3], { exact: false })).toBeVisible();
      await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
    }
    await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
    expect(recommended()[0]?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, source: "overlay_selector",
      generalOverMoment: rule.over, toldMoment: { status: "told", refs: [rule.ref] } });
  });
}

// Lot 20 — a resumed session (reload, then « Reprendre ») plays the back-office video and extract rules.
test("reprise après rechargement : les réglages d'extraits et de vidéos du back-office sont relus", async ({ page }) => {
  test.setTimeout(90_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que s'est-il passé au bord du lac ?"];
  const reply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true, characterOpenings: true,
    characterReplies: [undefined, undefined, reply] as unknown as string[],
    extraSettings: { ...OVERLAY_SETTINGS,
      ava_extract_settings: { ENABLED: true, MIN_TURNS_BEFORE_FIRST: 2, MIN_TURNS_BETWEEN: 2, PLACEMENT: "cue" },
      ava_gameplay_settings: { RAG_SUMMARY_EVERY_N_TURNS: 4, MAX_PROMPT_VARIANT: "optimized_v3" } },
    ragSouvenir: "### SOUVENIR MAX J-1.01\nUn dimanche au bord du lac, le vent soufflait fort et les bateaux rentraient au port.",
    videoFields: { title: "Dimanche au lac", nature: "extract", dialogue: "silent", after_reply: true, memory_refs: ["max:J-1.01"],
      description: "Un dimanche au bord du lac, des bateaux rentrent au port." } });
  await startCharacterConversation(page, "Max");
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });
  await page.reload();
  await page.getByRole("button", { name: /Reprendre/ }).click();
  for (const transcript of transcripts) {
    await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 15_000 });
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(transcript, { exact: false })).toBeVisible();
    // The third reply must still be playing when the extract is chosen (as in `speakThreeTurns`): a short one ends
    // first on a busy runner and the extract is refused as « reply over ».
    if (transcript === transcripts.at(-1)) {
      await page.evaluate(() => { (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 7_000; });
    }
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  }
  await expect.poll(() => fakes.getExperienceEvents().find((event) => event.event_type === "cinematic_recommended")?.payload,
    { timeout: 10_000 }).toMatchObject({ source: "extract_selector", videoId: CINEMATIC_E2E_VIDEO_ID });
  expect(fakes.getSessionInsertCount()).toBe(1);
});

test("extraits désactivés, film pas vu : chaque réplique le note au journal, sans montrer de vidéo", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await installNetworkFakes(page, ["Parle-moi de Max."], { ttsSuccess: true });
  await startCharacterConversation(page, "Max");
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await expect.poll(() => fakes.getExperienceEvents().find((event) => event.payload.blockedReason === "extracts_disabled")?.payload,
    { timeout: 10_000 }).toMatchObject({ mechanism: "extract" });
});

// Lot 13 — « Cinématique à la phrase repère » : the cue sentence (the fake selector quotes it) comes third.
const CUE_ALIGNED_SETTINGS = { ava_video_trigger_settings: { ...OVERLAY_SETTINGS.ava_video_trigger_settings, OVERLAY_CUE_ALIGNED: true } };
const CUE_TRANSCRIPTS = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Que fais-tu dans l'atelier ?"];
// Under the turn's speech limit (3 sentences, 40 words), otherwise the cue sentence is cut off.
const CUE_LATE_REPLY = "Ce matin je range l'atelier avec soin et je trie toutes les vis. J'attends le facteur qui ne vient toujours pas. "
  + "Je me souviens de ce dimanche au bord du lac, le vent souffle fort sur l'eau.";

async function startCueAlignedReply(page: Page, replyMs: number) {
  const fakes = await installNetworkFakes(page, CUE_TRANSCRIPTS, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, CUE_LATE_REPLY] as unknown as string[], extraSettings: CUE_ALIGNED_SETTINGS });
  await speakThreeTurns(page, CUE_TRANSCRIPTS, replyMs);
  await expect.poll(() => fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_recommended"), { timeout: 10_000 }).toBe(true);
  return fakes;
}

test("superposition calée : la vidéo attend la phrase repère puis démarre pendant la réponse", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await startCueAlignedReply(page, 14_000);
  const decidedAt = Date.now();
  // Chosen, but held: nothing on screen while the first sentences are spoken.
  await page.waitForTimeout(2_000);
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);

  await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
  expect(Date.now() - decidedAt).toBeGreaterThan(3_000);
  expect((await audioState(page)).paused).toBe(0);
  await expect.poll(() => fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played"), { timeout: 10_000 }).toBe(true);
  // Played to its end (cinematics lot 1): it leaves only when the video ends.
  await endCinematicVideo(page);
  await expect(overlayRoot(page)).toHaveCount(0, { timeout: 20_000 });
});

test("superposition calée : réponse finie avant la phrase repère — vidéo jamais montrée, rendue et journalisée", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await startCueAlignedReply(page, 3_000);
  await expect.poll(() => fakes.getExperienceEvents().find((event) => event.event_type === "cinematic_blocked"
    && event.payload.blockedReason === "overlay_reply_over")?.payload, { timeout: 15_000 })
    .toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, waitedForCueMs: expect.any(Number) });
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played")).toBe(false);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
});

test("superposition calée : appel raccroché pendant l'attente — aucune vidéo ensuite", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await startCueAlignedReply(page, 14_000);
  await expect(overlayRoot(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Terminer l'appel" }).click();
  // Past the cue wait: the held decision must not play on the grid.
  await page.waitForTimeout(9_000);
  await expect(overlayRoot(page)).toHaveCount(0);
  expect(await nativeVideoPlaying(page)).toBe(false);
  expect(fakes.getExperienceEvents().some((event) => event.event_type === "cinematic_played")).toBe(false);
});

test("parcours PRD4 heureux avec trois tours de conversation", async ({ page }) => {
  const fakes = await installNetworkFakes(page);

  await page.goto("/");
  await expect(page.getByLabel(/J’ai compris que ma voix/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Commencer" })).toBeEnabled();
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await expect(page.getByRole("heading", { name: "A qui veux-tu parler ?" })).toBeVisible();
  await expect(page.getByText(/poser une question, exprimer une émotion/i)).toHaveCount(0);

  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeVisible({ timeout: 10_000 });

  for (let turn = 1; turn <= 3; turn += 1) {
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(new RegExp(TRANSCRIPTS[turn - 1].slice(0, 24)))).toBeVisible();
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
    await expect.poll(fakes.getTtsText).toContain(`Réponse de Max pour le tour ${turn}.`);
    await expect(page.getByText(`Réponse de Max pour le tour ${turn}.`)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  }

  expect(fakes.getMaxTurnCount()).toBe(3);
  expect(fakes.getSessionUpdates().length).toBeGreaterThanOrEqual(1);
  await expect.poll(fakes.getPosthogRequestCount, { timeout: 10_000 }).toBeGreaterThan(0);
});

/** Typed path: the microphone was never chosen, so nothing opens; the field is simply cleared. */
async function cutQuestionnaireMic(page: Page) {
  await expect(page.getByTestId("questionnaire-mic-invite")).toBeVisible();
  await page.getByLabel("Votre réponse", { exact: true }).fill("");
}

/** « Question suivante » on an answer, then waits for that answer field to leave. */
async function submitQuestionnaireAnswer(page: Page, label: string) {
  await page.getByRole("button", { name: "Question suivante", exact: true }).click();
  await expect(page.getByLabel(label, { exact: true })).toHaveCount(0);
}

for (const screenCase of [
  { name: "bureau", query: "", viewport: { width: 1280, height: 800 } },
  { name: "375", query: "?ecran=telephone", viewport: { width: 375, height: 812 } },
] as const) {
  test(`questionnaire à micro ouvert (${screenCase.name}) : une seule ouverture, aucun mot perdu d'une question à l'autre`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(screenCase.viewport);
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { conversationalQuestionnaire: { followUp: "fail" } });
    await page.goto(`/${screenCase.query}`);
    await page.getByRole("button", { name: "Commencer" }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await answerFilmQuestion(page);
    await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
    await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
    await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();
    await expect(page.getByTestId("questionnaire-welcome")).toBeVisible();

    await page.evaluate(() => {
      const target = window as Window & { __captureAttempts?: number; __sockets?: number };
      const previous = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      target.__captureAttempts = 0;
      navigator.mediaDevices.getUserMedia = constraints => { target.__captureAttempts! += 1; return previous(constraints); };
      const Socket = window.WebSocket;
      target.__sockets = 0;
      window.WebSocket = class extends Socket {
        constructor(url: string | URL, protocols?: string | string[]) { super(url, protocols); if (String(url).includes("deepgram")) target.__sockets! += 1; }
      };
    });
    await page.getByRole("button", { name: "Je réponds", exact: true }).click();
    // Starting opens no microphone: the participant chooses it on the first question.
    expect(await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts)).toBe(0);
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByTestId("questionnaire-mic-invite")).toBeVisible();
    await page.getByRole("button", { name: "Activer le micro" }).click();
    const status = page.getByTestId("questionnaire-mic-status");
    const next = page.getByRole("button", { name: "Question suivante", exact: true });
    for (let i = 0; i < 6; i += 1) {
      await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", `Dimension ${i + 1} sur 6`);
      await expect(status).toHaveAttribute("data-mic", "listening");
      const words = `Réponse dite numéro ${i + 1}, jusqu'au dernier mot`;
      // The fake connection is ready once its first words have arrived.
      await expect(page.getByLabel("Votre réponse", { exact: true })).not.toHaveValue("");
      await page.evaluate(text => (window as Window & { __e2eSay?: (value: string) => void }).__e2eSay!(text), words);
      await expect(page.getByLabel("Votre réponse", { exact: true })).toHaveValue(words);
      if (i === 5) await page.screenshot({ path: `output/playwright/questionnaire-v2-micro-${screenCase.name}-bilan.png` });
      if (i === 0) await page.screenshot({ path: `output/playwright/questionnaire-v2-micro-${screenCase.name}-ecoute.png` });
      await submitQuestionnaireAnswer(page, "Votre réponse");
      await page.getByRole("button", { name: `Note ${(i % 5) + 1} sur 5` }).or(page.getByTestId("questionnaire-score-proposal")).first().waitFor();
      await expect(status).toHaveAttribute("data-mic", "paused");
      if (i === 0) await page.screenshot({ path: `output/playwright/questionnaire-v2-micro-${screenCase.name}-note.png` });
      if (await next.isDisabled()) await page.getByRole("button", { name: `Note ${(i % 5) + 1} sur 5` }).click();
      await next.click();
    }
    await page.getByRole("button", { name: "Voir ma synthèse", exact: true }).click();
    await expect(status).toHaveCount(0);
    expect(await page.evaluate(() => {
      const target = window as Window & { __captureAttempts?: number; __sockets?: number };
      return { microphone: target.__captureAttempts, connections: target.__sockets };
    })).toEqual({ microphone: 1, connections: 6 });
    await page.getByRole("button", { name: "Valider et envoyer" }).click();
    await expect(page.getByRole("button", { name: /Recommencer/ })).toBeVisible();
    const saved = fakes.getSessionUpdates().find((patch): patch is { questionnaire_responses: { dimensions: Record<string, { answer: string }> } } =>
      typeof patch === "object" && patch !== null && "questionnaire_responses" in patch);
    expect(Object.values(saved!.questionnaire_responses.dimensions).map(d => d.answer))
      .toEqual([1, 2, 3, 4, 5, 6].map(n => `Réponse dite numéro ${n}, jusqu'au dernier mot`));
  });
}

for (const followUp of ["Qu'est-ce qui accrochait, exactement ?", "fail"] as const) {
  test(`questionnaire conversationnel au clavier : étapes 0 à 6, ${followUp === "fail" ? "relance en échec ignorée" : "une relance"}, note proposée, aucune voix de sortie`, async ({ page }) => {
    test.setTimeout(60_000);
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { conversationalQuestionnaire: { followUp } });
    await page.goto("/");
    await page.getByRole("button", { name: "Commencer" }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await answerFilmQuestion(page);
    await page.getByRole("button", { name: "Appeler Max" }).click();
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(new RegExp(TRANSCRIPTS[0].slice(0, 24)))).toBeVisible();
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
    await expect.poll(fakes.getMaxTurnCount).toBe(1);
    await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
    await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();

    await expect(page.getByTestId("questionnaire-welcome")).toBeVisible();
    await expect(page.getByText("10 questions courtes — 2 min.")).toHaveCount(0);
    // Welcome: explicit main button, no « Passer le questionnaire » (lot 4).
    await expect(page.getByText("Passer le questionnaire")).toHaveCount(0);
    await page.getByRole("button", { name: "Je réponds", exact: true }).click();
    // The Notion row is created at the opening, « En cours ».
    await expect.poll(() => fakes.getSyncQuestionnaireBodies().length).toBeGreaterThanOrEqual(1);
    // Step 0: quick choices, no X/6 marker.
    await expect(page.getByTestId("questionnaire-profile")).toBeVisible();
    await page.getByRole("radio", { name: "26–35" }).click();
    await page.getByRole("radio", { name: "Parfois" }).click();
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", "Dimension 1 sur 6");
    await expect(page.getByText("1/6", { exact: true })).toHaveCount(0);
    // Dimension name as the title, a progress bar and a discreet exit cross.
    await expect(page.getByTestId("questionnaire-dimension")).toHaveText("Démarrage et rôle");
    await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuenow", "1");
    await expect(page.getByRole("button", { name: "Quitter le questionnaire" })).toBeVisible();
    await expect(page.getByText("Votre retour", { exact: true })).toHaveCount(0);
    // Keyboard path: the microphone is turned off once, and stays off.
    await cutQuestionnaireMic(page);
    const ttsBefore = fakes.getTtsCallCount();
    const scores = ["ai", null, "3", "5", "2", "4"];
    for (let i = 0; i < 6; i += 1) {
      await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", `Dimension ${i + 1} sur 6`);
      await expect(page.getByRole("button", { name: "Question suivante", exact: true })).toBeDisabled();
      await page.getByLabel("Votre réponse", { exact: true }).fill(i === 0 ? "Bof, ça accrochait." : `Réponse ${i + 1}, parce que c'était clair.`);
      await submitQuestionnaireAnswer(page, "Votre réponse");
      if (i === 0 && followUp !== "fail") {
        await expect(page.getByText(followUp)).toBeVisible();
        await page.getByLabel("Votre réponse à cette question").fill("Les silences avant chaque réponse.");
        await submitQuestionnaireAnswer(page, "Votre réponse à cette question");
      }
      const next = page.getByRole("button", { name: "Question suivante", exact: true });
      if (scores[i] === "ai") {
        // The proposed score is validated by « Question suivante », without « C'est correct ».
        await expect(page.getByText("D'après votre réponse, je propose 4/5. Ajustez si besoin.")).toBeVisible();
        await expect(page.getByRole("button", { name: /C'est correct/ })).toHaveCount(0);
        await expect(next).toBeEnabled();
        await expect(page.getByRole("button", { name: "Ajouter un mot sur la note" })).toHaveCount(0);
        if (followUp !== "fail") await page.screenshot({ path: "output/playwright/questionnaire-v2-desktop-note-proposee.png", fullPage: true });
      } else if (scores[i]) {
        await expect(next).toBeDisabled();
        await page.getByRole("button", { name: `Note ${scores[i]} sur 5` }).click();
      }
      else await page.getByRole("button", { name: "Je préfère ne pas noter" }).click();
      await next.click();
    }
    expect(fakes.getFollowUpCallCount()).toBe(6);
    expect(fakes.getScoreCallCount()).toBe(6);
    // Step 6 quick choices, then straight to the review.
    await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", "Dimension 6 sur 6");
    await expect(page.getByText("6/6", { exact: true })).toHaveCount(0);
    await page.getByRole("radio", { name: "Trop long" }).click();
    await page.getByRole("group", { name: "Recommandation de 1 à 5" }).getByRole("button", { name: "Note 4 sur 5" }).click();
    if (followUp !== "fail") await page.screenshot({ path: "output/playwright/questionnaire-v2-desktop-choix-bilan.png", fullPage: true });
    await page.getByRole("button", { name: "Voir ma synthèse", exact: true }).click();
    await expect(page.getByText(/Usage et suite|Dans quel contexte|avis sur l'ensemble/)).toHaveCount(0);
    // Final validation: radar with « non évalué » apart; the session row is written only at « Valider et envoyer ».
    await expect(page.getByTestId("radar-not-rated")).toContainText("Utilisation et interface");
    await expect(page.getByTestId("radar-point-interface")).toHaveCount(0);
    expect(fakes.getSessionUpdates().some((patch) => typeof patch === "object" && patch !== null && "questionnaire_responses" in patch)).toBe(false);
    // Each validated answer already reached Notion, still « en cours ».
    await expect.poll(() => fakes.getSyncQuestionnaireBodies().some((body) =>
      (body as { questionnaire?: { status?: string; last_step?: number } }).questionnaire?.last_step === 6)).toBe(true);
    expect(fakes.getSyncQuestionnaireBodies().every((body) =>
      (body as { questionnaire?: { status?: string } }).questionnaire?.status === "in_progress")).toBe(true);
    const send = page.getByRole("button", { name: "Valider et envoyer" });
    await expect(send).toBeEnabled();
    await page.getByLabel("Votre réponse — Conversation avec les personnages").fill("Réponse 3, corrigée à la relecture.");
    await page.getByLabel("Votre email (facultatif)").fill("lea@example.com");
    if (followUp !== "fail") await page.screenshot({ path: "output/playwright/questionnaire-v2-desktop-synthese.png", fullPage: true });
    await page.getByRole("checkbox", { name: /feedback plus détaillé/ }).check();
    await send.click();
    await expect(page.getByRole("button", { name: /Recommencer/ })).toBeVisible();

    const saved = fakes.getSessionUpdates().find((patch): patch is { questionnaire_responses: Record<string, unknown> } =>
      typeof patch === "object" && patch !== null && "questionnaire_responses" in patch);
    expect(saved?.questionnaire_responses).toMatchObject({
      version: "conversational-v2",
      status: "completed",
      last_step: 6,
      choices: { age: "26–35", familiarity: "Parfois", duration: "Trop long", recommendation: 4 },
      dimensions: {
        start_role: { answer: "Bof, ça accrochait.", score: 4, score_source: "ai_confirmed", ai_score: 4,
          follow_up: followUp === "fail" ? null : { question: followUp, answer: "Les silences avant chaque réponse." } },
        interface: { score: null, score_source: null, ai_score: null },
        characters: { answer: "Réponse 3, corrigée à la relecture.", score: 3 },
        wrap_up: { score: 4 },
      },
      summary: { edited_by_user: true },
      consent: { transcript_storage: true, contact_email: "lea@example.com", opt_in_updates: false, opt_in_feedback: true },
      session_context: { characters_called: ["max"], turn_count: 1 },
    });
    // The final validation goes last and marks the row « Complété ».
    await expect.poll(() => (fakes.getSyncQuestionnaireBodies().at(-1) as { questionnaire?: { status?: string } } | undefined)
      ?.questionnaire?.status).toBe("completed");
    expect(fakes.getSyncQuestionnaireBodies().filter((body) =>
      (body as { questionnaire?: { status?: string } }).questionnaire?.status === "completed")).toHaveLength(1);
    expect(fakes.getTtsCallCount()).toBe(ttsBefore);
  });
}

test("questionnaire : la vidéo vue est demandée à l'étape d'immersion, à la place de la relance, sans son titre", async ({ page }) => {
  test.setTimeout(90_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial."];
  const longReply = "Je me souviens de ce dimanche au bord du lac, le vent soufflait fort, les bateaux rentraient au port et la lumière tombait doucement sur l'eau.";
  const fakes = await installNetworkFakes(page, transcripts, { triggerVideoAtLabel: 3, ttsSuccess: true,
    characterReplies: [undefined, undefined, longReply] as unknown as string[],
    conversationalQuestionnaire: { followUp: null }, extraSettings: OVERLAY_SETTINGS,
    videoFields: { title: "Max découvre le secret", ai_description: "Un homme marche dans la neige.", on_screen: ["Max"] } });
  await speakThreeTurns(page, transcripts, 3_000);
  await expect(overlayRoot(page)).toBeVisible({ timeout: 10_000 });
  await endCinematicVideo(page);
  await expect(overlayRoot(page)).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
  await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();
  await page.getByRole("button", { name: "Je réponds", exact: true }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await cutQuestionnaireMic(page);
  for (let i = 0; i < 4; i += 1) {
    await page.getByLabel("Votre réponse", { exact: true }).fill(`Réponse ${i + 1}, parce que c'était clair.`);
    await submitQuestionnaireAnswer(page, "Votre réponse");
    if (i === 3) {
      await expect(page.getByRole("heading", { name: /pendant la conversation : Max, dans la neige\. Qu'en avez-vous pensé/ })).toBeVisible();
      await expect(page.getByText("Max découvre le secret")).toHaveCount(0);
      await page.screenshot({ path: "output/playwright/questionnaire-video-vue.png", fullPage: true });
      await page.getByLabel("Votre réponse à cette question").fill("Elle est arrivée trop tôt.");
      await submitQuestionnaireAnswer(page, "Votre réponse à cette question");
    }
    await page.getByRole("button", { name: "Je préfère ne pas noter" }).click();
    await page.getByRole("button", { name: "Question suivante", exact: true }).click();
  }
  // The question really asked reaches Notion through the existing follow-up, no new field to read.
  await expect.poll(() => JSON.stringify(fakes.getSyncQuestionnaireBodies().at(-1) ?? null)).toContain("Elle est arrivée trop tôt.");
  const last = fakes.getSyncQuestionnaireBodies().at(-1) as { questionnaire: { dimensions: { immersion: unknown } } };
  expect(last.questionnaire.dimensions.immersion).toMatchObject({
    follow_up: { question: expect.stringContaining("Max, dans la neige"), answer: "Elle est arrivée trop tôt." },
    video_questions: [{ video_id: CINEMATIC_E2E_VIDEO_ID, reason: "doubtful" }],
  });
});

test("une réponse vocale plus longue que le watchdog est lue jusqu'au bout", async ({ page }) => {
  // Three sentences: a first exchange is capped there (speech crescendo).
  const longResponse = "D'accord, je vais reprendre calmement. La tension à la maison est palpable. Emma et moi ne nous parlons presque plus, et Léo comme Ava restent profondément affectés, et j'essaie de les protéger sans toujours savoir si je fais les bons choix.";
  const fakes = await installNetworkFakes(page, ["Raconte-moi toute la suite sans couper."], {
    ttsSuccess: true,
    maxResponse: longResponse,
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });

  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await page.evaluate(() => {
    (window as Window & { __e2eLongAudio?: boolean }).__e2eLongAudio = true;
  });
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();

  await expect.poll(fakes.getTtsText).toContain(longResponse);
  await expect(page.getByText(longResponse)).toHaveCount(0);
  await expect.poll(async () => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0,
  )).toBeGreaterThanOrEqual(2);
  const audioState = await page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number; paused: number } }).__e2eAudioState,
  );
  expect(audioState?.paused).toBe(0);
  await expect(page.getByText("Le tour a pris trop de temps")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
});

test("diagnostic full garde la voix réactive pendant un upload de trace bloqué", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Pourquoi Ava est-elle partie ?"], {
    diagnosticAdmin: true,
    blockTraceUpload: true,
    ttsSuccess: true,
  });

  await page.goto("/?diagnostic=full");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });

  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();

  await expect.poll(fakes.getTtsText).toContain("Réponse de Max pour le tour 1.");
  await expect(page.getByText("Réponse de Max pour le tour 1.")).toHaveCount(0);
  await expect.poll(fakes.getTraceUploadStarted, { timeout: 5_000 }).toBe(1);
  expect(fakes.getTraceUploadCompleted()).toBe(0);
  await expect.poll(async () => page.evaluate(() =>
    (window as Window & { __e2eAudioState?: { ended: number } }).__e2eAudioState?.ended ?? 0,
  )).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Le tour a pris trop de temps")).toHaveCount(0);

  const localCount = await page.evaluate(async () => {
    const request = indexedDB.open("ava-diagnostic-traces", 1);
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return new Promise<number>((resolve, reject) => {
      const count = database.transaction("trace-outbox", "readonly").objectStore("trace-outbox").count();
      count.onsuccess = () => resolve(count.result);
      count.onerror = () => reject(count.error);
    });
  });
  expect(localCount).toBe(1);

  fakes.releaseTraceUpload();
  await expect.poll(fakes.getTraceUploadCompleted, { timeout: 5_000 }).toBe(1);
});

test("un 429 system_busy ElevenLabs est rejoué une fois puis la voix démarre", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Peux-tu me répondre malgré la saturation ?"], {
    ttsSuccess: true,
    ttsBusyOnce: true,
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 10_000 });

  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();

  await expect.poll(fakes.getTtsText).toContain("Réponse de Max pour le tour 1.");
  await expect(page.getByText("Réponse de Max pour le tour 1.")).toHaveCount(0);
  await expect.poll(fakes.getTtsCallCount).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Voix temporairement indisponible")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
});

test("endurance accélérée de 35 tours avec mémoire bornée et pannes récupérables", async ({ page }) => {
  test.setTimeout(180_000);
  const transcripts = Array.from({ length: 35 }, (_, index) =>
    `Question d'endurance numéro ${index + 1} à propos de Max et Ava.`,
  );
  const fakes = await installNetworkFakes(page, transcripts, {
    triggerVideoAtLabel: 3,
    dropRagAt: 12,
    failMaxAt: 18,
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await expect(page.getByLabel("Temps restant")).toHaveText(/15:30|15:29/, { timeout: 10_000 });

  for (let turn = 1; turn <= 35; turn += 1) {
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(transcripts[turn - 1], { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();

    const skipVideo = page.getByRole("button", { name: /Passer/ });
    if (turn === 3) {
      await expect(skipVideo).toBeVisible({ timeout: 10_000 });
      await skipVideo.click();
    }

    const expected = new RegExp(`Réponse de Max pour le tour ${turn >= 18 ? turn + 1 : turn}\\.`);
    await expect.poll(fakes.getTtsText).toMatch(expected);
    await expect(page.getByText(expected)).toHaveCount(0);

    if (turn !== 3 && await skipVideo.isVisible().catch(() => false)) {
      await skipVideo.click();
    }
    await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();
  }

  expect(fakes.getMaxTurnCount()).toBe(36);
  expect(fakes.getCharacterCalls()[17]).toContain(transcripts[17]);
  expect(fakes.getCharacterCalls()[18]).toContain(transcripts[17]);
  expect(fakes.getTtsText()).not.toMatch(/la ligne accroche/i);
  expect(Math.max(...fakes.getMaxMessageCounts())).toBeLessThanOrEqual(12);
  await expect.poll(fakes.getSummaryCallCount, { timeout: 5_000 }).toBeGreaterThanOrEqual(8);
  expect(fakes.getSimulatedNetworkDrops()).toBe(1);
  expect(fakes.getTriggeredVideoLoads()).toBeGreaterThanOrEqual(1);
  expect(fakes.getSessionUpdates().length).toBeGreaterThanOrEqual(35);
});


test("V2 conserve deux échecs micro sans transcript comme tentatives distinctes", async ({ page }) => {
  const fakes = await installNetworkFakes(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => { throw new DOMException("Micro refusé", "NotAllowedError"); } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  for (let attempt = 1; attempt <= 2; attempt++) {
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await expect.poll(() => fakes.getVoiceEvents().filter((event) => event.status === "failed").length).toBe(attempt);
  }
  const failures = fakes.getVoiceEvents().filter((event) => event.status === "failed");
  // The player sees why (refused permission) and how to fix it; the turn keeps the error name.
  await expect(page.getByText("Micro refusé", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/réglages du navigateur/).first()).toBeVisible();
  expect(failures[0].capture_error).toMatchObject({ kind: "permission", name: "NotAllowedError" });
  expect(failures[0].turn_id).toBe(failures[1].turn_id);
  expect(failures[0].attempt_id).not.toBe(failures[1].attempt_id);
  expect(fakes.getMaxTurnCount()).toBe(0);
});

test("V2 garde un flush vide sans requête LLM dans les effectifs", async ({ page }) => {
  const fakes = await installNetworkFakes(page, [""]);
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max" }).click();
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await expect.poll(() => fakes.getVoiceEvents().filter((event) => event.status === "no_audio").length).toBe(1);
  expect(fakes.getMaxTurnCount()).toBe(0);
});

for (const character of ['Max','Emma'] as const) {
  test(`P1 ${character}: one private generation and one Gradium context, persisted delivery`, async ({page}) => {
    const fakes=await installNetworkFakes(page,['Bonjour, je suis ici pour écouter.'],{incrementalOutput:true,maxResponse:'Bonjour. Je vous écoute.',ttsSuccess:true});
    await startCharacterConversation(page,character);
    // The greeting has its own Gradium context: it must be closed before the counters are reset.
    await expect.poll(()=>page.evaluate(()=>(window as Window & {__e2eGradiumEos?:number}).__e2eGradiumEos??0)).toBe(1);
    await expect(page.getByRole('button',{name:"Démarrer l'enregistrement"})).toBeEnabled();
    await page.evaluate(()=>{const w=window as Window & {__e2eGradiumTexts?:string[];__e2eGradiumSetups?:number;__e2eGradiumEos?:number};w.__e2eGradiumTexts=[];w.__e2eGradiumSetups=0;w.__e2eGradiumEos=0;});
    await page.getByRole('button',{name:"Démarrer l'enregistrement"}).click();
    await expect(page.getByText('Bonjour, je suis ici pour écouter.',{exact:false})).toBeVisible();
    await page.getByRole('button',{name:"Arrêter l'enregistrement"}).press('Enter');
    await expect.poll(()=>fakes.getGmPostTurnCount()).toBe(1);
    const transport=await page.evaluate(()=>{
      const w=window as Window & {__e2eGradiumTexts?:string[];__e2eGradiumSetups?:number;__e2eGradiumEos?:number};
      return {text:w.__e2eGradiumTexts,setups:w.__e2eGradiumSetups,eos:w.__e2eGradiumEos};
    });
    expect(fakes.getMaxTurnCount()).toBe(1);expect(transport).toEqual({text:['Bonjour.','Je vous écoute.'],setups:1,eos:1});
    expect(transport.text?.join(' ')).not.toContain('PRIVATE_INTENT_CANARY');
    await expect.poll(()=>JSON.stringify(fakes.getSessionUpdates())).toContain('deliveryByCharacter');
    const updates=JSON.stringify(fakes.getSessionUpdates());expect(updates).toContain('"status":"completed"');expect(updates).toContain(`"character":"${character.toLowerCase()}"`);
    expect(fakes.getGmFilmContexts().join(' ')).not.toContain('PRIVATE_INTENT_CANARY');
    await expect(page.getByRole('button',{name:/^Appeler /})).toHaveCount(0);
  });
}



test("P2 : candidat rejeté réversible puis correction sur un mot, UI voix seule et nouveau tour", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là pour écouter."], {
    p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute.",
  });
  await startCharacterConversation(page, "Max");
  await expectMicOpenedByItself(page);
  // The greeting is said first (long simulated chunks): the player is heard only after it.
  await expect.poll(fakes.getMaxTurnCount, { timeout: 25_000 }).toBe(1);
  await expect(page.getByRole("status")).toHaveText(/Max répond/);
  await expect(page.getByText("Bonjour Max, je suis là pour écouter.", { exact: false })).toBeVisible();
  await expect(page.getByText("Bonjour. Je vous écoute.", { exact: true })).toHaveCount(0);
  const speech = async (value: boolean) => page.evaluate(value => (window as Window & { __e2eSpeech?: (value: boolean) => void }).__e2eSpeech?.(value), value);
  await speech(true); await page.waitForTimeout(90); await speech(false);
  await page.waitForTimeout(1650);
  expect(fakes.getMaxTurnCount()).toBe(1); expect(fakes.getGmPostTurnCount()).toBe(0);
  await speech(true); await page.waitForTimeout(210);
  await page.evaluate(() => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.("non"));
  await speech(false);
  await expect.poll(() => fakes.getVoiceEvents().some(event => Array.isArray(event.interruptions) && event.interruptions.some((entry: { event: string }) => entry.event === "interruption_confirmed"))).toBe(true);
  await expect.poll(fakes.getMaxTurnCount).toBe(2);
  // Two 4.8-second chunks must actually reach their simulated render cursor.
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "completed"), { timeout: 15000 }).toBe(true);
  const events = fakes.getVoiceEvents().flatMap(event => Array.isArray(event.interruptions) ? event.interruptions : []);
  expect(events.some(event => event.event === "interruption_rejected")).toBe(true);
  expect(events.some(event => event.event === "audio_resumed")).toBe(true);
  expect(events.some(event => event.event === "audio_suspended")).toBe(true);
  expect(JSON.stringify(fakes.getSessionUpdates())).toContain('"interruptionStrategy":"acoustic_confirmed"');
  await expect(page.getByRole("button", { name: "Terminer l'appel" })).toBeVisible();
  await page.getByRole("button", { name: "Terminer l'appel" }).click();
  expect(JSON.stringify(fakes.getSessionUpdates())).not.toContain('"delivered":"PRIVATE_INTENT_CANARY');
});


test("P2 : couper le micro pendant un candidat suspendu reprend la même réponse", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là."], { p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute." });
  await startCharacterConversation(page, "Max");await expectMicOpenedByItself(page);
  await expect.poll(fakes.getMaxTurnCount, { timeout: 25_000 }).toBe(1);
  await expect(page.getByRole("status")).toHaveText(/Max répond/);
  await page.evaluate(() => (window as Window & { __e2eSpeech?: (value: boolean) => void }).__e2eSpeech?.(true));
  await page.waitForTimeout(220);await page.getByRole("button", { name: "Couper le micro" }).click();
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "completed"), { timeout: 15000 }).toBe(true);
  expect(fakes.getMaxTurnCount()).toBe(1);
  const events = fakes.getVoiceEvents().flatMap(event => Array.isArray(event.interruptions) ? event.interruptions : []);
  expect(events.some(event => event.event === "audio_suspended")).toBe(true);expect(events.some(event => event.event === "audio_resumed")).toBe(true);
  expect(events.some(event => event.event === "interruption_confirmed")).toBe(false);
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();await page.getByRole("button", { name: "Terminer l'appel" }).click();
});

test("P2 : perte du micro sans candidat arrête sortie et génération", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là."], { p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute." });
  await startCharacterConversation(page, "Max");await expectMicOpenedByItself(page);
  await expect.poll(fakes.getMaxTurnCount, { timeout: 25_000 }).toBe(1);
  await expect(page.getByRole("status")).toHaveText(/Max répond/);
  await page.evaluate(() => (window as Window & { __e2eLoseMicrophone?: () => void }).__e2eLoseMicrophone?.());
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "cancelled")).toBe(true);
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();
  expect(fakes.getMaxTurnCount()).toBe(1);expect(fakes.getGmPostTurnCount()).toBe(0);
  await page.getByRole("button", { name: "Terminer l'appel" }).click();
});








for (const character of ['Max', 'Emma'] as const) {
  // Lot T8: an unusable private header is salvaged locally (as in batch), with no second LLM call.
  test(`continuité : ${character} garde le même texte, sans second appel, après un format privé invalide`, async ({ page }) => {
    const text = 'Je suis ici pour vous écouter, que voulez-vous me dire ?';
    const fakes = await installNetworkFakes(page, [text], { incrementalOutput: true, ttsSuccess: true,
      characterOpenings: true, malformedCharacterStreamAt: 1, maxResponse: 'Laissez-moi un moment pour vous répondre.' });
    await startCharacterConversation(page, character);
    await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
    await expect(page.getByText(text, { exact: false })).toBeVisible();
    await page.getByRole('button', { name: "Arrêter l'enregistrement" }).click();
    await expect.poll(fakes.getMaxTurnCount).toBe(1);
    expect(fakes.getCharacterCalls().every(call => call.includes(text))).toBe(true);
    await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === 'completed'), { timeout: 15_000 }).toBe(true);
    await expect.poll(fakes.getGmPostTurnCount).toBe(1);
    expect(fakes.getMaxTurnCount()).toBe(1);
    const spoken = await page.evaluate(() => (window as Window & { __e2eGradiumTexts?: string[] }).__e2eGradiumTexts ?? []);
    expect(spoken.join(' ')).toContain('Laissez-moi un moment pour vous répondre.');
    expect(spoken.join(' ')).not.toMatch(/PRIVATE_|ligne accroche/);
    expect((fakes.getSessionRow().conversation_log as Array<{ role: string }>).filter(message => message.role === 'user')).toHaveLength(1);
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  });
}

test('lot 2 : un CAS accepté après le watchdog ne bloque pas le tour suivant', async ({ page }) => {
  test.setTimeout(40_000);
  const turns = ['Une première question normale.', 'Une deuxième question retardée.', 'Une nouvelle question après le délai.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let intercepted = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    const patch = route.request().method() === 'PATCH' ? route.request().postDataJSON() : null;
    if (!intercepted && patch?.pending_handoff?.turnIndex === 2) {
      intercepted = true;
      fakes.changeSessionRow(patch); // database accepted; HTTP acknowledgement is delayed
      await held;
      return json(route, [{ id: SESSION_ID }]);
    }
    return route.fallback();
  });
  await startCharacterConversation(page, 'Emma');
  await sendHandoffTurn(page, turns[0]);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(turns[1], { exact: false })).toBeVisible();
  await page.getByRole('button', { name: "Arrêter l'enregistrement" }).press('Enter');
  // The HTTP acknowledgement is still held; the bounded read recognizes only our exact emitted revision.
  await expect.poll(fakes.getMaxTurnCount, { timeout: 8_000 }).toBe(2);
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  release();
  await sendHandoffTurn(page, turns[2]);
  await page.waitForLoadState('networkidle');
  expect(fakes.getMaxTurnCount()).toBe(3);
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', pending_handoff: { turnIndex: 3 } });
});













for (const source of ['Max', 'Emma'] as const) for (const incrementalOutput of [false, true]) {
  test(`F3 ${source} ${incrementalOutput ? 'progressif' : 'batch'}: une recherche de solution reste une réponse dans la scène`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const question = `Est-ce que je peux parler avec ${target} ?`;
    const reply = `Je cherchais une solution. ${target} ne sait plus quoi en penser.`;
    const fakes = await installNetworkFakes(page, [question], { ttsSuccess: true,
      characterOpenings: true, incrementalOutput, characterReplies: [reply] });
    await startCharacterConversation(page, source);
    await sendHandoffTurn(page, question, incrementalOutput);
    await expect.poll(fakes.getTtsSubmittedText).toContain(reply);
    await expect.poll(() => fakes.getSessionRow().conversation_log).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: source.toLowerCase(), content: reply,
        delivery: expect.objectContaining({ status: 'completed', generated: reply, delivered: reply }) }),
    ]));
    expect(await fakes.getTtsSubmittedText()).not.toMatch(/passage|réessayer|pas prêt|game master/i);
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
    expect(fakes.getSessionRow().handoff_count).toBe(0);
  });

}




test('F2 : Max → grille → Emma → grille → Max conserve expérience, budget et mémoires propres', async ({ page }) => {
  test.setTimeout(90000);
  const fakes = await installNetworkFakes(page, ['SECRET_MAX_F2', 'SECRET_EMMA_F2', 'Nous reprenons notre échange.'],
    { ttsSuccess: true, characterOpenings: true });
  await startCharacterConversation(page, 'Max');
  await sendHandoffTurn(page, 'SECRET_MAX_F2');
  await page.waitForLoadState('networkidle');
  const first = structuredClone(fakes.getSessionRow());
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ava indisponible' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Léo indisponible' })).toBeVisible();
  await expect.poll(() => (fakes.getSessionRow().conversation_log as Array<{callClose?: unknown}>).some(m => m.callClose)).toBe(true);
  expect(fakes.getSessionRow().ended_at).toBeNull();
  await expect(page.getByRole('button', { name: 'Continuer', exact: true })).not.toBeVisible();
  const closed = structuredClone(fakes.getSessionRow());
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).dblclick();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 15000 });
  const second = structuredClone(fakes.getSessionRow());
  const log = second.conversation_log as Array<{callStart?: {id:string;remainingSeconds:number};callClose?:{remainingSeconds:number}}>;
  expect(log.at(-1)?.callStart?.remainingSeconds).toBe((closed.conversation_log as typeof log).find(m => m.callClose)?.callClose?.remainingSeconds);
  await sendHandoffTurn(page, 'SECRET_EMMA_F2');
  await page.waitForLoadState('networkidle');
  expect(fakes.getCharacterCalls().at(-1)).not.toContain('SECRET_MAX_F2');
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect.poll(() => (fakes.getSessionRow().conversation_log as typeof log).filter(m => m.callClose).length).toBe(2);
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 15000 });
  await sendHandoffTurn(page, 'Nous reprenons notre échange.');
  await page.waitForLoadState('networkidle');
  const maxInput = fakes.getCharacterCalls().at(-1)!;
  expect(maxInput).toContain('SECRET_MAX_F2'); expect(maxInput).not.toContain('SECRET_EMMA_F2');
  expect(fakes.getSessionInsertCount()).toBe(1);
  expect(fakes.getSessionRow()).toMatchObject({ id: first.id, orchestration_version_id: first.orchestration_version_id,
    has_seen_film: 'pas_vu', handoff_count: first.handoff_count, ended_at: null });
  const ids = (fakes.getSessionRow().conversation_log as typeof log).filter(m => m.callStart).map(m => m.callStart!.id);
  expect(ids).toHaveLength(3); expect(new Set(ids).size).toBe(3);
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect.poll(() => (fakes.getSessionRow().conversation_log as typeof log).filter(m => m.callClose).length).toBe(3);
  await page.reload();
  await page.getByRole('button', { name: /Reprendre/ }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  expect(fakes.getSessionInsertCount()).toBe(1);
});


test("micro ouvert d'office (C1, lot 1) : ouvert après l'accueil, coupé par le joueur jusqu'à la fin de l'appel, rouvert au rappel", async ({ page }) => {
  test.setTimeout(90_000);
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je t'écoute."], { handsFree: true, ttsSuccess: true, characterOpenings: true });
  await startCharacterConversation(page, "Max");
  // No click: the microphone opens by itself once the greeting is said, and the player's words get an answer.
  await waitForOpeningPlayed(page);
  await expectMicOpenedByItself(page);
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(1);
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.mic_open === "auto")).toBe(true);
  // The player cuts it: it stays cut, and says so, until the end of the call.
  await expect(page.getByRole("button", { name: "Couper le micro" })).toBeEnabled({ timeout: 10_000 });
  await page.getByRole("button", { name: "Couper le micro" }).click();
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();
  await expect(page.getByText(/^Micro coupé — (clique|touche) pour parler$/)).toBeVisible();
  await page.waitForTimeout(2_000);
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();
  // A new call from the grid opens it again.
  await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Appeler Emma", exact: true })).toBeVisible();
  await page.waitForTimeout(2_000);
  await page.getByRole("button", { name: "Appeler Emma", exact: true }).click();
  await expectMicOpenedByItself(page);
  await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
});

for (const { name, path, width, height, target } of [
  { name: "ordinateur", path: "/", width: 1280, height: 720, target: 36 },
  { name: "tablette", path: "/?ecran=tablette", width: 834, height: 1112, target: 44 },
  { name: "téléphone", path: "/?ecran=telephone", width: 390, height: 664, target: 44 },
  { name: "téléphone couché", path: "/?ecran=telephone", width: 844, height: 390, target: 44 },
]) test(`« Qui est qui ? » (${name}) : ouvert et refermé au clavier pendant l'appel, le micro reste ouvert`, async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width, height });
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je t'écoute."], { handsFree: true, ttsSuccess: true, characterOpenings: true, characterPortraits: true,
    extraSettings: { ava_gameplay_settings: { TIMEOUT_SECONDS: 930, VOICE_HANDS_FREE: { enabled: true }, SHOW_WHO_IS_WHO: true } } });
  await page.route("**/__l5e/assets-v1/**", route => route.fulfill({ path: "public/assets/max-bg.jpg", contentType: "image/jpeg" }));
  await startCharacterConversation(page, "Max", path);
  const opener = page.getByRole("button", { name: "Qui est qui ?", exact: true });
  const panel = page.getByRole("region", { name: "Qui est qui ?" });
  await opener.focus();
  // Space opens the panel; it must not also talk or cut the microphone, its other use on this screen.
  await page.keyboard.press("Space");
  await expect(panel).toContainText("Agotha et Philippe");
  await expectMicOpenedByItself(page);
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(1);
  const close = panel.getByRole("button", { name: "Fermer" });
  const inside = (await panel.boundingBox())!;
  expect(inside.x).toBeGreaterThanOrEqual(0);
  expect(inside.x + inside.width).toBeLessThanOrEqual(width);
  for (const button of [opener, close]) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(target);
  // Nothing of the call is drawn over the panel (the portrait, on a phone).
  expect(await panel.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [0.1, 0.3, 0.5, 0.7, 0.9].every((x) => [0.1, 0.3, 0.5, 0.7, 0.9].every((y) =>
      element.contains(document.elementFromPoint(left + width * x, top + height * y))));
  })).toBe(true);
  // The controls of the call stay in reach under the open panel.
  for (const label of ["Couper le micro", "Terminer l'appel"]) {
    const box = (await page.getByRole("button", { name: label, exact: true }).boundingBox())!;
    expect(box.y >= inside.y + inside.height || box.x + box.width <= inside.x || box.y + box.height <= inside.y).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath("qui-est-qui.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.getByRole("button", { name: "Couper le micro" })).toBeVisible();
  // With the mouse, the space bar goes back to the microphone once the panel is closed.
  await opener.click();
  await close.click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Couper le micro" })).toBeEnabled({ timeout: 10_000 });
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();
  await expect(panel).toHaveCount(0);
});

/** From the video to the grid, the microphone step being done. */
async function throughTeaser(page: Page) {
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
}
const setVoice = (page: Page, voiced: boolean) => page.evaluate((value) => (window as Window & { __e2eSpeech?: (v: boolean) => void }).__e2eSpeech?.(value), voiced);

test("micro avant l'appel : première visite, autorisé et testé à l'accueil, premier échange sans interruption", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je t'écoute."], { handsFree: true, ttsSuccess: true, characterOpenings: true, mic: { permission: "prompt", capture: true } });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Commencer" })).toHaveCount(0);
  await page.getByRole("button", { name: "Autoriser le micro" }).click();
  await expect(page.getByText("Micro autorisé. Dis bonjour pour le tester.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Commencer" })).toBeDisabled();
  await setVoice(page, true);
  await expect(page.getByText("On t’entend. Ton micro est prêt.")).toBeVisible();
  await setVoice(page, false);
  await page.getByRole("button", { name: "Commencer" }).click();
  await throughTeaser(page);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expectMicOpenedByItself(page);
  await expect(page.getByTestId("mic-silent")).toHaveCount(0);
  await expect.poll(fakes.getMaxTurnCount, { timeout: 10_000 }).toBe(1);
  await expect.poll(() => fakes.getVoiceEvents().some((event) => (event.mic_state as { permission?: string } | undefined)?.permission === "granted")).toBe(true);
  // Next visit: the fake browser forgot the permission, one click and no second test.
  await page.goto("/");
  await page.getByRole("button", { name: "Autoriser le micro" }).click();
  await expect(page.getByRole("button", { name: "Commencer" })).toBeEnabled();
  await expect(page.getByTestId("mic-setup")).toHaveCount(0);
});

const forgetMic = (page: Page, refusals: number, answerMs = 0) => page.evaluate(([count, delay]) =>
  (window as Window & { __e2eMicForget?: (r: number, a: number) => void }).__e2eMicForget?.(count, delay), [refusals, answerMs]);
/** A player already heard here reaches the grid, then the browser withdraws the permission. */
async function toGridWithMicVerified(page: Page) {
  await page.addInitScript(() => localStorage.setItem("ava_mic_verified", "1"));
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await throughTeaser(page);
}

test("micro avant l'appel : refus à l'accueil, rien ne démarre, puis réessai", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { handsFree: true, mic: { permission: "prompt", refusals: 1 } });
  await page.goto("/");
  await page.getByRole("button", { name: "Autoriser le micro" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Micro refusé" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Commencer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continuer sans micro" })).toHaveCount(0);
  await page.getByRole("button", { name: "Autoriser le micro" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("micro avant l'appel : autorisation retirée avant l'appel, sans session, puis réessai", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { handsFree: true, ttsSuccess: true, characterOpenings: true, mic: {} });
  await toGridWithMicVerified(page);
  await forgetMic(page, 2);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  const gate = page.getByRole("dialog", { name: "Il faut ton micro pour appeler" });
  await expect(gate.getByText("Micro refusé")).toBeVisible();
  expect(fakes.getSessionInsertCount()).toBe(0);
  await gate.getByRole("button", { name: "Retour" }).click();
  await expect(gate).toHaveCount(0);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await gate.getByRole("button", { name: "Réessayer" }).click();
  await expect(gate).toHaveCount(0);
  await expectMicOpenedByItself(page);
  expect(fakes.getSessionInsertCount()).toBe(1);
});

test("micro avant l'appel : réponse au navigateur après 12 s, le micro s'ouvre sans clic sur le bouton rouge", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { handsFree: true, ttsSuccess: true, characterOpenings: true, mic: {} });
  await toGridWithMicVerified(page);
  await forgetMic(page, 0, 12_000);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expect(page.getByText("Réponds à la demande de ton navigateur pour autoriser le micro.")).toBeVisible();
  expect(fakes.getSessionInsertCount()).toBe(0);
  await page.waitForTimeout(12_000);
  await expectMicOpenedByItself(page);
  expect(fakes.getVoiceEvents().some((event) => event.capture_error)).toBe(false);
});

test("micro avant l'appel : un micro sans aucun signal est signalé pendant l'appel, avec le choix d'un autre", async ({ page }) => {
  test.setTimeout(60_000);
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { handsFree: true, ttsSuccess: true, characterOpenings: true, delayFirstSTTFinalMs: 40_000, mic: { dead: true, capture: true } });
  await page.addInitScript(() => localStorage.setItem("ava_mic_verified", "1"));
  await startCharacterConversation(page, "Max");
  await expectMicOpenedByItself(page);
  const notice = page.getByTestId("mic-silent");
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await notice.getByLabel("Micro utilisé").selectOption("Casque USB");
  await expect(notice).toHaveCount(0);
  await expectMicOpenedByItself(page);
  await expect.poll(() => fakes.getVoiceEvents().some((event) => (event.mic_state as { level?: string } | undefined)?.level === "silent")).toBe(true);
});

test("micro avant l'appel : « Retour » pendant la demande, puis réponse tardive : aucun appel ne part", async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { handsFree: true, ttsSuccess: true, characterOpenings: true, mic: {} });
  await toGridWithMicVerified(page);
  await forgetMic(page, 0, 4_000);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Retour" }).click();
  await page.waitForTimeout(5_000);
  await expect(page.getByRole("button", { name: "Appeler Max", exact: true })).toBeVisible();
  expect(fakes.getSessionInsertCount()).toBe(0);
  // The microphone was allowed meanwhile: the next choice rings at once.
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expectMicOpenedByItself(page);
});

test("@iphone @ipad @device : micro demandé à l'accueil puis rafraîchi au choix du personnage", async ({ page }) => {
  await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, mic: { permission: "prompt" } });
  // The fakes present every browser as desktop Chrome; this test is about WebKit.
  await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { configurable: true,
    value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" }));
  await page.goto("/");
  await expectTouchTarget(page, "Autoriser le micro");
  await page.getByRole("button", { name: "Autoriser le micro" }).click();
  await page.getByRole("button", { name: "Commencer" }).click();
  await throughTeaser(page);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expect(page.getByRole("img", { name: "Portrait d’Max" })).toBeVisible({ timeout: 10_000 });
  // WebKit: one request on the welcome screen, one in the click that calls.
  expect(await page.evaluate(() => (window as Window & { __e2eMicRequests?: number }).__e2eMicRequests)).toBeGreaterThanOrEqual(2);
});

test('F2 : fermeture hors réseau, recharge puis réessai avant rappel sans perdre la pause', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  let offline = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    const patch = route.request().method() === 'PATCH' ? route.request().postDataJSON() : null;
    if (offline && patch?.conversation_log?.some((m: {callClose?: unknown}) => m.callClose)) return route.abort('failed');
    return route.fallback();
  });
  await startCharacterConversation(page, 'Max');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  offline = true;
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  await expect(page.getByText('La fermeture n’est pas sauvegardée. Réessaie quand le réseau revient.', {exact:true})).toBeVisible();
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  expect(fakes.getSessionRow().active_character).toBe('max'); expect(fakes.getSessionInsertCount()).toBe(1);
  await page.waitForTimeout(1200);
  offline = false;
  await page.reload();
  await page.getByRole('button', { name: /Reprendre/ }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  const log = fakes.getSessionRow().conversation_log as Array<{callStart?:{remainingSeconds:number};callClose?:{remainingSeconds:number}}>;
  expect(log[0].callClose?.remainingSeconds).toBeGreaterThan(920);
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({timeout:15000});
  expect(fakes.getSessionInsertCount()).toBe(1);
});

test('F2 : recharge active consomme le budget, expiration technique reste distincte', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  await startCharacterConversation(page, 'Max');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  const row = fakes.getSessionRow();
  const log = structuredClone(row.conversation_log) as Array<{callStart?:{deadlineAt:number}}>;
  log[0].callStart!.deadlineAt = Date.now() - 1000;
  fakes.changeSessionRow({ conversation_log: log });
  await page.reload();
  await page.getByRole('button', { name: /Reprendre/ }).click();
  await expect(page.getByText("Ton retour sur l'expérience")).toBeVisible();
  await expect.poll(() => fakes.getSessionRow().game_over_reason).toBe('timeout_configured_duration');
});

for (const handsFree of [false, true]) {
  test(`F2 : ${handsFree ? 'mains libres' : 'PTT'}, STT abandonné ne reparle pas après grille et rappel`, async ({ page }) => {
    const fakes = await installNetworkFakes(page, ['OLD_CALL_PRIVATE_F2'], { ttsSuccess: true, characterOpenings: true,
      handsFree, delayFirstSTTFinalMs: 10000 });
    await startCharacterConversation(page, 'Max');
    if (handsFree) await expectMicOpenedByItself(page);
    else await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
    await expect(page.getByText('Sauvegarde de la fermeture…', {exact:true})).toHaveCount(0);
    await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
    // Mains libres : le rappel rouvre le micro de lui-même (C1, lot 1).
    await expect(page.getByRole('button', { name: handsFree ? 'Couper le micro' : "Démarrer l'enregistrement" })).toBeEnabled({timeout:15000});
    await page.waitForTimeout(6500);
    // Mains libres : le micro rouvert d'office capte une nouvelle parole simulée
    // pour Emma ; seul compte que la parole de l'ancien appel n'arrive nulle part.
    if (!handsFree) expect(fakes.getMaxTurnCount()).toBe(0);
    expect(fakes.getCharacterCalls().join(' ')).not.toContain('OLD_CALL_PRIVATE_F2');
    expect(JSON.stringify(fakes.getSessionRow().conversation_log)).not.toContain('OLD_CALL_PRIVATE_F2');
    expect(fakes.getSessionInsertCount()).toBe(1);
  });
}


test('F2 : expiration technique sur grille ferme l’expérience sans dépenser son budget', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  await page.clock.install();
  await startCharacterConversation(page, 'Max');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByText('Sauvegarde de la fermeture…', {exact:true})).toHaveCount(0);
  const before = (fakes.getSessionRow().conversation_log as Array<{callClose?:{remainingSeconds:number}}>)[0].callClose!.remainingSeconds;
  await page.clock.fastForward(4 * 60 * 60 * 1000 + 1000);
  await expect(page.getByText("Ton retour sur l'expérience")).toBeVisible();
  await expect.poll(() => fakes.getSessionRow().game_over_reason).toBe('resume_expired');
  expect(fakes.getSessionRow().duration_seconds).toBe(930 - before);
});

test('F2 : réponse LLM quittée ne réapparaît ni sur grille ni dans le rappel', async ({ page }) => {
  test.setTimeout(45000);
  const fakes = await installNetworkFakes(page, ['QUESTION_OLD_F2'], { ttsSuccess: true, characterOpenings: true,
    delayCharacterResponseMs: 7000, maxResponse: 'LATE_ANSWER_OLD_F2' });
  await startCharacterConversation(page, 'Max');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText('QUESTION_OLD_F2', {exact:false})).toBeVisible();
  await page.getByRole('button', { name: "Arrêter l'enregistrement" }).press('Enter');
  await expect.poll(fakes.getMaxTurnCount).toBe(1);
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByText('Sauvegarde de la fermeture…', {exact:true})).toHaveCount(0);
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({timeout:15000});
  await page.waitForTimeout(2500);
  await expect(page.getByText('LATE_ANSWER_OLD_F2', {exact:false})).toHaveCount(0);
  expect(JSON.stringify(fakes.getSessionRow().conversation_log)).not.toContain('LATE_ANSWER_OLD_F2');
  expect(fakes.getGmPostTurnCount()).toBe(0);
  expect(fakes.getSessionRow().active_character).toBe('emma');
  expect(fakes.getSessionInsertCount()).toBe(1);
});

const SHORTCUT_TURNS = [...HANDOFF_TURNS, 'Raconte-moi la suite.', 'Et ensuite ?', 'Je vois, continue.'];

test("raccourci d'appel : rien avant six échanges, puis Emma en un clic depuis Max avec fermeture normale", async ({ page }) => {
  test.setTimeout(120_000);
  const fakes = await installNetworkFakes(page, SHORTCUT_TURNS, { ttsSuccess: true, characterOpenings: true });
  await startCharacterConversation(page, 'Max');
  for (const text of SHORTCUT_TURNS.slice(0, 5)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: "Terminer l'appel", exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Terminer l’expérience' })).toHaveCount(0);
  await sendHandoffTurn(page, SHORTCUT_TURNS[5]); await page.waitForLoadState('networkidle');
  const shortcut = page.getByRole('button', { name: 'Appeler Emma', exact: true });
  await expect(shortcut).toBeVisible();
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toHaveCount(0);
  await shortcut.click();
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 15_000 });
  const log = () => fakes.getSessionRow().conversation_log as Array<{ callClose?: unknown; callStart?: unknown }>;
  await expect.poll(() => log().filter(m => m.callClose).length).toBe(1);
  expect(log().filter(m => m.callStart)).toHaveLength(2);
  expect(fakes.getSessionRow()).toMatchObject({ handoff_count: 0, ended_at: null });
  expect(fakes.getSessionInsertCount()).toBe(1);
  // Max was already called in this session: nobody left to propose from Emma's call.
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
});

test('écran téléphone : appel vocal sans avatar, raccourci Emma puis raccrocher vers la grille', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const avatarRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/functions/v1/streaming-avatar-session')) avatarRequests.push(request.url());
  });
  const turns = SHORTCUT_TURNS;
  // The server setting asks for the avatar: the phone must still stay voice-only.
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, characterPortraits: true,
    outputMode: 'streaming_avatar' });
  await page.route('**/__l5e/assets-v1/**', route => route.fulfill({ path: 'public/assets/max-bg.jpg', contentType: 'image/jpeg' }));
  // Thumb reach: the main buttons sit in the bottom third, 44 px or taller, inside the 390 px width.
  const inThumbZone = async (name: string) => {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
    expect(box.y).toBeGreaterThan(844 * 2 / 3);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  };
  await page.goto('/?ecran=telephone');
  await inThumbZone('Commencer');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: /Passer/ }).click();
  // Film question: the phone picture fills the screen, both answers side by side at its bottom.
  const image = (await page.getByTestId('film-question-image').boundingBox())!;
  expect(image.x).toBe(0);
  expect(image.width).toBe(390);
  expect(image.height).toBe(844);
  await expect.poll(() => page.getByTestId('film-question-image').evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('film-question-phone');
  await inThumbZone("J'ai vu le film");
  await inThumbZone("Je n'ai pas vu le film");
  const seen = (await page.getByRole('button', { name: "J'ai vu le film", exact: true }).boundingBox())!;
  const unseen = (await page.getByRole('button', { name: "Je n'ai pas vu le film", exact: true }).boundingBox())!;
  expect(unseen.y).toBe(seen.y);
  expect(unseen.x).toBeGreaterThanOrEqual(seen.x + seen.width);
  expect(Math.abs(unseen.width - seen.width)).toBeLessThanOrEqual(1);
  await answerFilmQuestion(page);
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-layout="call"]')).toBeVisible();
  await inThumbZone("Démarrer l'enregistrement");
  await expect(page.getByTestId('call-portrait')).toHaveAttribute('src', 'https://portraits.example/max-runtime.jpg');
  await expect(page.getByRole('heading', { name: 'Max', exact: true })).toBeVisible();
  await expect(page.locator('video[aria-label^="Flux vidéo"]')).toHaveCount(0);
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-layout="call"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Emma', exact: true })).toBeVisible();
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  // Back on the grid: the way to the questionnaire is a full button, on screen without scrolling.
  await page.setViewportSize({ width: 390, height: 664 });
  const end = (await page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true }).boundingBox())!;
  expect(end.height).toBeGreaterThanOrEqual(44);
  expect(end.width).toBeGreaterThanOrEqual(340);
  expect(end.y + end.height).toBeLessThanOrEqual(664);
  expect(fakes.getSessionRow()).toMatchObject({ output_mode: 'tts', streaming_avatar_provider: null, device_class: 'smartphone' });
  expect(fakes.getSessionInsertCount()).toBe(1);
  expect(avatarRequests).toEqual([]);
  await expect(page.locator('video[aria-label^="Flux vidéo"]')).toHaveCount(0);
  await expect(page.getByText('Connexion vidéo…')).toHaveCount(0);
});

test("2e appel en vidéo : Emma, Max, Max — une demande de salle par appel, l'échec du 2e appel laisse la voix", async ({ page }) => {
  test.setTimeout(120_000);
  // Emma's room fails, Max's hits the quota, then Max's fails again: every call goes on in voice, with its own reason.
  const refusals = [
    { status: 502, error: 'Provider unavailable' },
    { status: 429, error: 'Rate limit exceeded' },
    { status: 502, error: 'Provider unavailable again' },
  ];
  const starts: string[] = [];
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, outputMode: 'streaming_avatar',
    extraSettings: { ava_streaming_avatar_settings: { activeProvider: 'tavus',
      characterLinks: { emma: { provider: 'tavus' }, max: { provider: 'tavus' } },
      characterIds: { emma: { tavus: { faceId: 'face-emma', palId: 'pal-emma' } }, max: { tavus: { faceId: 'face-max', palId: 'pal-max' } } } } } });
  await page.route('**/functions/v1/streaming-avatar-session**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const body = route.request().postDataJSON() as { action: string; sessionId: string };
    if (body.action !== 'start') return route.fulfill({ json: { ok: true } });
    const refusal = refusals[starts.length] ?? refusals[0];
    starts.push(body.sessionId);
    return route.fulfill({ status: refusal.status, json: { error: refusal.error },
      headers: { 'access-control-allow-origin': '*' } });
  });
  const calls = () => fakes.getExperienceEvents().filter((event) => event.event_type === 'call_video');
  await startCharacterConversation(page, 'Emma');
  await expect.poll(() => calls().length).toBe(1);
  for (const [index, character] of (['Max', 'Max'] as const).entries()) {
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    await page.getByRole('button', { name: `Appeler ${character}`, exact: true }).click();
    await expect(page.getByRole('img', { name: `Portrait d’${character}` })).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => calls().length).toBe(index + 2);
    await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({ timeout: 20_000 });
  }
  expect(starts).toHaveLength(3);
  expect(new Set(starts).size).toBe(1);
  expect(fakes.getSessionInsertCount()).toBe(1);
  expect(calls().map((event) => [event.character_key, (event.payload as { status: string }).status, (event.payload as { reason: string }).reason])).toEqual([
    ['emma', 'failed', expect.stringContaining('Provider unavailable')],
    ['max', 'failed', expect.stringContaining('Rate limit exceeded')],
    ['max', 'failed', expect.stringContaining('Provider unavailable again')],
  ]);
  expect(String(fakes.getSessionRow().streaming_avatar_fallback_reason)).toContain('Provider unavailable again');
});

// Screen plan, lot 3 — device projects (`iphone`, `ipad`, WebKit) run only the
// tests tagged @iphone / @ipad; desktop Chrome skips every @device test.
// Linux WebKit cannot play the fake voice turns reliably (audio "ended" never
// fires, then the page crashes): these tests check layout, avatar mounting,
// touch targets and navigation without voice turns. Turns, handoff capsule
// clicks and cinematics stay covered by the Chromium E2E on the same components.
async function expectTouchTarget(page: Page, name: string) {
  const viewport = page.viewportSize()!;
  const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

/** Current character top left; Terminer l'appel top right with the timer just below it. */
async function expectCallCorners(page: Page) {
  const viewport = page.viewportSize()!;
  const handoff = (await page.locator('[data-call-slot="characters"], [data-character-capsule="current"]').first().boundingBox())!;
  const hangUp = (await page.getByRole('button', { name: "Terminer l'appel", exact: true }).boundingBox())!;
  const timer = (await page.getByLabel('Temps restant').boundingBox())!;
  expect(handoff.x).toBeLessThan(viewport.width / 2);
  expect(handoff.y).toBeLessThan(viewport.height / 4);
  expect(hangUp.x + hangUp.width).toBeGreaterThan(viewport.width * 0.8);
  expect(hangUp.y).toBeLessThan(viewport.height / 8);
  expect(timer.y).toBeGreaterThanOrEqual(hangUp.y + hangUp.height);
  expect(Math.abs(timer.x + timer.width - (hangUp.x + hangUp.width))).toBeLessThanOrEqual(1);
  expect(handoff.x + handoff.width).toBeLessThanOrEqual(Math.min(hangUp.x, timer.x));
}

test('@device @ipad écran tablette : avatar demandé, vidéo montée, cibles tactiles et capsules', async ({ page }) => {
  test.setTimeout(60_000);
  const avatarRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/functions/v1/streaming-avatar-session')) avatarRequests.push(request.url());
  });
  // The avatar session never answers: the <video> stays mounted for Max.
  await page.route('**/functions/v1/streaming-avatar-session**', () => new Promise(() => {}));
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, outputMode: 'streaming_avatar' });
  await page.goto('/?ecran=tablette');
  await expectTouchTarget(page, 'Commencer');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expectTouchTarget(page, 'Passer →');
  await page.getByRole('button', { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await expectTouchTarget(page, 'Revoir la vidéo d’introduction');
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-touch-first="true"]')).toBeVisible();
  await expect(page.locator('[data-layout="call"]')).toHaveCount(0);
  await expect(page.locator('video[aria-label^="Flux vidéo"]')).toHaveCount(1);
  expect(avatarRequests.length).toBeGreaterThan(0);
  await expectTouchTarget(page, "Terminer l'appel");
  await expectTouchTarget(page, "Démarrer l'enregistrement");
  await expect(page.getByText('Touche pour parler')).toBeVisible();
  // The current-character capsule stays clear of « Terminer l'appel ».
  const current = (await page.locator('[data-character-capsule="current"]').boundingBox())!;
  const hangUp = (await page.getByRole('button', { name: "Terminer l'appel", exact: true }).boundingBox())!;
  expect(current.x + current.width).toBeLessThanOrEqual(hangUp.x);
  await expectCallCorners(page);
  expect(fakes.getSessionRow()).toMatchObject({ output_mode: 'streaming_avatar', device_class: 'tablet' });
  await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
});

test('@device @iphone écran téléphone (WebKit) : appel vocal sans avatar, Max puis Emma, raccrocher', async ({ page }) => {
  test.setTimeout(60_000);
  const avatarRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/functions/v1/streaming-avatar-session')) avatarRequests.push(request.url());
  });
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true, outputMode: 'streaming_avatar' });
  await page.goto('/?ecran=telephone');
  await expectTouchTarget(page, 'Commencer');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  for (const name of ['Max', 'Emma'] as const) {
    await page.getByRole('button', { name: `Appeler ${name}`, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-layout="call"]')).toBeVisible();
    await expect(page.locator('video[aria-label^="Flux vidéo"]')).toHaveCount(0);
    await expectTouchTarget(page, "Terminer l'appel");
    await expectTouchTarget(page, "Démarrer l'enregistrement");
    await expectCallCorners(page);
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    await expect(page.getByRole('button', { name: `Appeler ${name}`, exact: true })).toBeVisible();
  }
  expect(fakes.getSessionRow()).toMatchObject({ output_mode: 'tts', streaming_avatar_provider: null, device_class: 'smartphone' });
  expect(avatarRequests).toEqual([]);
});

test("questionnaire : question principale et complémentaire du back-office, choisie par le modèle sur une réponse courte", async ({ page }) => {
  test.setTimeout(60_000);
  const complementary = ["Qu'est-ce qui vous a paru évident ?", "À quel moment avez-vous hésité ?"];
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, {
    conversationalQuestionnaire: { followUp: { choice: 2 } },
    extraSettings: {
      ava_questionnaire_questions: {
        questions: { start_role: "Question écrite dans le back-office" },
        complementary: { start_role: complementary },
        shortAnswerMaxWords: 8,
      },
    },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
  await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();
  await page.getByRole("button", { name: "Je réponds", exact: true }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByText("Question écrite dans le back-office")).toBeVisible();
  await cutQuestionnaireMic(page);
  await page.getByLabel("Votre réponse", { exact: true }).fill("Plutôt facile.");
  await submitQuestionnaireAnswer(page, "Votre réponse");
  await expect(page.getByTestId("questionnaire-follow-up")).toContainText(complementary[1]);
  await page.screenshot({ path: "output/playwright/questionnaire-v2-desktop-complementaire.png", fullPage: true });
});

// Conversational questionnaire, lot 4 — same keyboard path on emulated Apple
// devices (no voice turn: WebKit cannot play the fake turns). Phone: microphone
// and validation docked at the bottom, review folded; tablet: 44 px targets.
/** Same check as `expectTouchTarget`, after scrolling the button into view. */
async function scrolledTouchTarget(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).scrollIntoViewIfNeeded();
  await expectTouchTarget(page, name);
}

for (const device of [
  { tag: '@iphone', query: 'telephone', layout: 'phone' },
  { tag: '@ipad', query: 'tablette', layout: 'tablet' },
] as const) {
  test(`@device ${device.tag} questionnaire conversationnel au toucher jusqu'à « Valider et envoyer »`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.route('**/functions/v1/streaming-avatar-session**', () => new Promise(() => {}));
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, {
      ttsSuccess: true, characterOpenings: true, outputMode: 'streaming_avatar',
      conversationalQuestionnaire: { followUp: "Qu'est-ce qui accrochait, exactement ?" },
    });
    await page.goto(`/?ecran=${device.query}`);
    await page.getByRole('button', { name: 'Commencer' }).click();
    await page.getByRole('button', { name: /Passer/ }).click();
    await answerFilmQuestion(page);
    await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
    await expect(page.getByRole('button', { name: "Terminer l'appel", exact: true })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: "Terminer l'appel", exact: true }).click();
    await page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true }).click();

    await expect(page.locator(`[data-questionnaire-layout="${device.layout}"]`)).toBeVisible();
    await scrolledTouchTarget(page, "Je réponds");
    await expect(page.getByText('Passer le questionnaire')).toHaveCount(0);
    await page.getByRole('button', { name: "Je réponds" }).click();
    await scrolledTouchTarget(page, 'Continuer');
    await page.screenshot({ path: `output/playwright/questionnaire-v2-${device.layout}-profil.png`, fullPage: true });
    await page.getByRole('radio', { name: '18–25' }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", "Dimension 1 sur 6");
    await scrolledTouchTarget(page, 'Quitter le questionnaire');
    await cutQuestionnaireMic(page);
    await scrolledTouchTarget(page, 'Activer le micro');
    await expect(page.getByRole('button', { name: 'Question suivante', exact: true })).toBeDisabled();
    await page.getByLabel('Votre réponse', { exact: true }).fill('Bof, ça accrochait.');
    await scrolledTouchTarget(page, 'Question suivante');
    if (device.layout === 'phone') {
      const viewport = page.viewportSize()!;
      const bar = (await page.locator('[data-docked="true"]').boundingBox())!;
      expect(bar.y + bar.height).toBeGreaterThan(viewport.height - 2);
      await expect(page.locator('[data-docked="true"]').getByRole('button', { name: 'Question suivante' })).toBeVisible();
    } else {
      await expect(page.locator('[data-docked="true"]')).toHaveCount(0);
    }

    for (let i = 0; i < 6; i += 1) {
      await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", `Dimension ${i + 1} sur 6`);
      await page.getByLabel('Votre réponse', { exact: true }).fill(i === 0 ? 'Bof, ça accrochait.' : `Réponse ${i + 1}, parce que c'était clair.`);
      await submitQuestionnaireAnswer(page, 'Votre réponse');
      if (i === 0) {
        await expect(page.getByText("Qu'est-ce qui accrochait, exactement ?")).toBeVisible();
        await page.getByLabel('Votre réponse à cette question').fill('Les silences.');
        await submitQuestionnaireAnswer(page, 'Votre réponse à cette question');
      }
      const next = page.getByRole('button', { name: 'Question suivante', exact: true });
      if (i === 0) {
        // Model proposal 4/5, adjusted with − on the touch screen.
        await expect(page.getByText("D'après votre réponse, je propose 4/5. Ajustez si besoin.")).toBeVisible();
        await page.screenshot({ path: `output/playwright/questionnaire-v2-${device.layout}-note-proposee.png`, fullPage: true });
        await page.getByRole('button', { name: /Diminuer la note/ }).click();
      } else {
        await page.getByRole('button', { name: `Note ${(i % 5) + 1} sur 5` }).click();
      }
      await scrolledTouchTarget(page, 'Question suivante');
      await next.click();
    }
    await scrolledTouchTarget(page, 'Voir ma synthèse');
    await page.screenshot({ path: `output/playwright/questionnaire-v2-${device.layout}-choix-bilan.png`, fullPage: true });
    await page.getByRole('button', { name: 'Voir ma synthèse', exact: true }).click();

    await expect(page.getByTestId('radar-not-rated')).toHaveCount(0);
    if (device.layout === 'phone') {
      await page.getByRole('button', { name: /Relire ou corriger — Conversation avec les personnages/ }).click();
    }
    await page.getByLabel('Votre réponse — Conversation avec les personnages').fill('Réponse 3, corrigée sur l’écran tactile.');
    await scrolledTouchTarget(page, 'Valider et envoyer');
    await page.getByRole('button', { name: 'Valider et envoyer' }).click();
    await expect(page.getByRole('button', { name: /Recommencer/ })).toBeVisible();

    const saved = fakes.getSessionUpdates().find((patch): patch is { questionnaire_responses: Record<string, unknown> } =>
      typeof patch === 'object' && patch !== null && 'questionnaire_responses' in patch);
    expect(saved?.questionnaire_responses).toMatchObject({
      version: 'conversational-v2',
      status: 'completed',
      last_step: 6,
      choices: { age: '18–25' },
      dimensions: {
        start_role: { score: 3, score_source: 'ai_adjusted', ai_score: 4 },
        characters: { answer: 'Réponse 3, corrigée sur l’écran tactile.', score: 3 },
      },
      summary: { edited_by_user: true },
      session_context: { device_class: device.layout === 'phone' ? 'smartphone' : 'tablet' },
    });
  });
}

test("texte en flux : une réplique coupée pendant que le modèle écrit encore garde un reçu", async ({ page }) => {
  test.setTimeout(60_000);
  const heard = "Je reste ici depuis le début de cette longue soirée.";
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là pour écouter."], {
    p2: true, handsFree: true, ttsSuccess: true,
    extraSettings: { ava_gameplay_settings: { TIMEOUT_SECONDS: 930, VOICE_STREAMED_LLM: true, VOICE_HANDS_FREE: { enabled: true } } },
  });
  // `route.fulfill` sends a whole body: the character stream is faked in the page so it stays open.
  await page.addInitScript((sentence) => {
    const key = "ava:prod:ava_gameplay_settings";
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? "{}"), VOICE_STREAMED_LLM: true }));
    (window as Window & { __e2eLongAudioMs?: number }).__e2eLongAudioMs = 20_000;
    const original = window.fetch.bind(window);
    let opened = false;
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (opened || !url.includes("/functions/v1/proxy-llm") || !String(init?.body ?? "").includes('"stream":true')) return original(input, init);
      opened = true;
      const text = `${JSON.stringify({ goal: "PRIVATE_INTENT_CANARY", points: [] })}\n<speech>\n${sentence} Et ensuite`;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ id: "open", model: "e2e-model", choices: [{ delta: { content: text } }] })}\n\n`));
          init?.signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")), { once: true });
        },
      });
      return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
    };
  }, heard);
  await startCharacterConversation(page, "Max");
  // Every voice lasts 20 s here, greeting included: the microphone is already open and hears nothing until it ends.
  await expectMicOpenedByItself(page);
  await expect.poll(fakes.getTtsText, { timeout: 30_000 }).toContain("longue soirée");
  await page.waitForTimeout(2_500);
  await page.evaluate(() => {
    const testWindow = window as Window & { __e2eLongAudioMs?: number; __e2eRecognize?: (text: string) => void };
    testWindow.__e2eLongAudioMs = 10; // the next reply plays at once
    testWindow.__e2eRecognize?.("attends je voudrais parler d'autre chose");
  });
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "interrupted")).toBe(true);
  type Entry = { role: string; content: string; delivery?: { status: string; cutByPlayer?: boolean; delivered: string; uncertain: string; audibleMs?: number } };
  const log = () => (fakes.getSessionUpdates() as Array<{ conversation_log?: Entry[] }>).findLast(update => update.conversation_log)?.conversation_log ?? [];
  // The next turn goes through, and the cut reply stays between the two sentences of the player.
  await expect.poll(() => log().map(entry => entry.role), { timeout: 20_000 }).toEqual(["max", "user", "max", "user", "max"]);
  const entries = log();
  const cut = entries[2];
  expect(cut.content).toContain(heard);
  expect(cut.delivery).toMatchObject({ status: "interrupted", cutByPlayer: true, delivered: "", uncertain: heard });
  expect(cut.delivery!.audibleMs).toBeGreaterThanOrEqual(2_000);
  expect(JSON.stringify(fakes.getSessionUpdates())).toContain("deliveryByCharacter");
  // The player's next turn reads the private note of a reply heard for more than two seconds.
  expect(fakes.getCharacterCalls().at(-1)).toContain("sans recommencer cette réplique");
});

// C3 (22 Dec 2026): the sheets ask for a French sentence and « [END_CALL] » when a character hangs up. The turn is
// spoken in the session language without the marker, and the call goes on (batch voice, then streamed voice).
for (const turn of [
  { lang: "fr", said: "Écoute, j'ai plus envie de discuter avec toi." },
  { lang: "en", said: "Listen, I don't want to talk to you anymore." },
  { lang: "de", said: "Hör zu, ich hab keine Lust mehr, mit dir zu reden." },
]) for (const incrementalOutput of [false, true]) {
  test(`C3 : raccrochage demandé en ${turn.lang} (${incrementalOutput ? "flux" : "bloc"}), sans marqueur et sans couper l'appel`, async ({ page }) => {
    test.setTimeout(60_000);
    const fakes = await installNetworkFakes(page, HANDOFF_TURNS, { ttsSuccess: true, characterOpenings: true, incrementalOutput,
      characterReplies: ["Écoute, j'ai plus envie de discuter avec toi. [END_CALL]…"],
      extraSettings: { ava_locale_settings: { en: "public", de: "public" } } });
    await startCharacterConversation(page, "Max", `/?lang=${turn.lang}`);
    // The streamed greeting never goes through HTMLAudioElement.
    if (incrementalOutput) await expect.poll(fakes.getTtsSubmittedText).toContain("ici");
    else await waitForOpeningPlayed(page);
    await sendHandoffTurn(page, HANDOFF_TURNS[0], incrementalOutput);
    // One generation: the marker no longer costs a failed turn or a second call.
    await expect.poll(async () => (await fakes.getTtsSubmittedText()).replace(/\s+/g, " ")).toContain(turn.said.slice(0, -1));
    expect(fakes.getMaxTurnCount()).toBe(1);
    expect(await fakes.getTtsSubmittedText()).not.toMatch(/END|\[|CALL/);
    await expect(page.locator("body")).not.toContainText("END_CALL");
    const replies = () => ((fakes.getSessionRow().conversation_log ?? []) as Array<{ role: string; content: string; pipeline?: { end_call_signal?: boolean } }>)
      .filter(message => message.role === "max" && message.content.includes(turn.said.slice(0, 8)));
    await expect.poll(() => replies().at(-1)?.pipeline?.end_call_signal, { timeout: 15_000 }).toBe(true);
    expect(replies().at(-1)!.content).toBe(turn.said);
    expect(JSON.stringify(fakes.getSessionRow().conversation_log)).not.toContain("END_CALL");
    // Still in the call: the next sentence is answered, and the model never reads the marker again.
    await expect(page.getByRole("button", { name: "Terminer l'appel", exact: true })).toBeVisible();
    await page.screenshot({ path: `output/playwright/fin-appel-${turn.lang}-${incrementalOutput ? "flux" : "bloc"}.png` });
    await sendHandoffTurn(page, HANDOFF_TURNS[1], incrementalOutput);
    await expect.poll(fakes.getMaxTurnCount, { timeout: 20_000 }).toBe(2);
    const history = (JSON.parse(fakes.getCharacterCalls().at(-1)!) as Array<{ role: string; content: string }>).filter(message => message.role === "assistant");
    expect(history.some(message => message.content.includes("END_CALL"))).toBe(false);
  });
}

// C10 (22 Dec 2026): a tester comes back the next day only to answer. Real page, faked database rule.
for (const saved of [true, false]) {
  test(`C10 : questionnaire ouvert depuis une session vide, ${saved ? "rattaché au vrai appel" : "gardé sur la session en cours si la base refuse"}`, async ({ page }) => {
    test.setTimeout(60_000);
    const REAL_SESSION = "3e4b9d36-0000-4000-8000-000000000000";
    const fakes = await installNetworkFakes(page, TRANSCRIPTS, { characterOpenings: true, ttsSuccess: true, conversationalQuestionnaire: { followUp: null } });
    const log = TRANSCRIPTS.flatMap((content, i) => [{ role: "user", content, timestamp: i }, { role: "emma", content: "Oui.", timestamp: i }]);
    const saves: Array<{ p_session_id: string; p_conversation_id: string; p_data: Record<string, unknown> }> = [];
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/questionnaire_conversation`, route => json(route, REAL_SESSION));
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/save_questionnaire_for_conversation`, route => {
      saves.push(route.request().postDataJSON());
      return json(route, saved);
    });
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, route => route.request().method() === "GET" && route.request().url().includes(REAL_SESSION)
      ? json(route, [{ id: REAL_SESSION, conversation_log: log, duration_seconds: 640, has_seen_film: "vu", teaser_shown: true, active_character: "max",
        game_over_reason: "user_end", device_class: "desktop", output_mode: "tts", streaming_avatar_fallback_reason: null, player_role: null }])
      : route.fallback());

    await startCharacterConversation(page, "Max");
    await page.getByRole("button", { name: "Terminer l'appel", exact: true }).click();
    await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();
    await expect(page.getByTestId("questionnaire-welcome")).toBeVisible();
    await page.getByRole("button", { name: "Je réponds", exact: true }).click();
    await page.getByRole("button", { name: "Continuer" }).click();
    await cutQuestionnaireMic(page);
    for (let i = 0; i < 6; i += 1) {
      await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", `Dimension ${i + 1} sur 6`);
      await page.getByLabel("Votre réponse", { exact: true }).fill(`Réponse ${i + 1}, parce que c'était clair.`);
      await submitQuestionnaireAnswer(page, "Votre réponse");
      if (i > 0) await page.getByRole("button", { name: "Note 3 sur 5" }).click();
      await page.getByRole("button", { name: "Question suivante", exact: true }).click();
    }
    await page.getByRole("button", { name: "Voir ma synthèse", exact: true }).click();
    await page.screenshot({ path: `output/playwright/questionnaire-lendemain-${saved ? "rattache" : "refuse"}.png`, fullPage: true });
    await page.getByRole("button", { name: "Valider et envoyer" }).click();
    await expect(page.getByRole("button", { name: /Recommencer/ })).toBeVisible();

    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({ p_session_id: SESSION_ID, p_conversation_id: REAL_SESSION,
      p_data: { status: "completed", session_context: { session_id: REAL_SESSION, filled_from_session_id: SESSION_ID, turn_count: 3, characters_called: ["emma"], duration_seconds: 640 } } });
    const own = fakes.getSessionUpdates().filter((patch): patch is { questionnaire_responses: { session_context: { session_id: string } } } =>
      typeof patch === "object" && patch !== null && "questionnaire_responses" in patch);
    expect(own.map(patch => patch.questionnaire_responses.session_context.session_id)).toEqual(saved ? [] : [SESSION_ID]);
    await expect.poll(() => (fakes.getSyncQuestionnaireBodies().at(-1) as { questionnaire: { status: string } }).questionnaire.status).toBe("completed");
    const last = fakes.getSyncQuestionnaireBodies().at(-1)!;
    expect(last.sessionId).toBe(SESSION_ID);
    expect(last.conversationSessionId).toBe(saved ? REAL_SESSION : undefined);
  });
}
