import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";

const HISTORICAL_GM_PROMPT = readFileSync(new URL("../../src/agents/fixtures/gm-published-sandbox-v7.txt", import.meta.url), "utf8");

const PROJECT_ID = "iralfqlslqndgvexixis";
const SUPABASE_ORIGIN = `https://${PROJECT_ID}.supabase.co`;
const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const CHARACTER_ID = "22222222-2222-4222-8222-222222222222";
const EMMA_CHARACTER_ID = "22222222-2222-4222-8222-222222222223";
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
  triggerVideoAtLabel?: number;
  ttsSuccess?: boolean;
  maxResponse?: string;
  ttsBusyOnce?: boolean;
  diagnosticAdmin?: boolean;
  blockTraceUpload?: boolean;
  characterOpenings?: boolean;
  openingLines?: Partial<Record<'max' | 'emma', string>>;
  characterPortraits?: boolean;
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
  const experienceEvents: Array<{ event_type: string; event_key: string; turn_index?: number; payload: Record<string, unknown> }> = [];
  const voiceEvents: Array<Record<string, unknown>> = [];
  const gmFilmContexts: string[] = [];
  let sessionMemory: Record<string, unknown> = {};
  let sessionRow: Record<string, unknown> = {};
  let memoryLastTurn = 0;

  await page.addInitScript(({ transcripts, simulateAudio, batchAudio, handsFree, skipQuestionnaire, conversational, delayFirstSTTFinalMs, incrementalOutput, gradiumDropAt, p2 }: { transcripts: string[]; simulateAudio: boolean; batchAudio: boolean; handsFree: boolean; skipQuestionnaire: boolean; conversational: boolean; delayFirstSTTFinalMs: number; incrementalOutput: boolean; gradiumDropAt: number; p2: boolean }) => {
    let websocketIndex = 0;
    let gradiumIndex = 0;
    type E2ETestWindow = Window & {
      __e2eLongAudio?: boolean;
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
          setTimeout(() => this.onmessage?.(new MessageEvent("message", {
            data: JSON.stringify({
              type: "Results",
              is_final: false,
              channel: { alternatives: [{ transcript }] },
            }),
          })), 50);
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
      start() { this.state = "recording"; }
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

    if (p2) {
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
        const samples = Float32Array.from({ length: 320 }, (_, i) => voiced ? Math.sin(i * 2 * Math.PI * 200 / 16000) * 0.06 : 0);
        for (const port of ports) port.onmessage?.({ data: { type: "frame", samples } });
      }, 20);
    }
    const fakeStream = {
      getTracks: () => [{ stop() {} }],
      getAudioTracks: () => [{ stop() {}, getSettings: () => ({ echoCancellation: true, noiseSuppression: true, autoGainControl: true, sampleRate: 48000 }), addEventListener(type: string, callback: () => void) { if (type === "ended") testWindow.__e2eLoseMicrophone = callback; } }],
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => fakeStream },
    });
    Object.defineProperty(window, "WebSocket", { configurable: true, value: E2EWebSocket });
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: E2EMediaRecorder });
  }, { transcripts, simulateAudio: options.ttsSuccess === true, batchAudio: options.whisperResponse !== undefined,
    handsFree: options.handsFree === true, skipQuestionnaire: options.skipQuestionnaire === true,
    conversational: options.conversationalQuestionnaire !== undefined,
    delayFirstSTTFinalMs: options.delayFirstSTTFinalMs ?? 0,
    incrementalOutput: options.incrementalOutput === true, p2: options.p2 === true,
    gradiumDropAt: options.gradiumDropAt ?? -1,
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
      return json(route, [{ character_key: character, display_name: character === "emma" ? "Emma" : "Max", enabled: true, ready: true,
        character_id: character === "emma" ? EMMA_CHARACTER_ID : CHARACTER_ID, notion_page_id: "77777777-7777-4777-8777-777777777777", environment_id: "prod", prompt_updated_at: "2026-10-12T00:00:00Z",
        tts_provider: options.incrementalOutput ? "gradium" : "elevenlabs", tts_voice_id: options.characterOpenings ? (character === "emma" ? "e2e-emma-voice" : "e2e-max-voice") : null, opening_line: options.openingLines?.[character as 'max' | 'emma'] ?? (options.characterOpenings ? `Allô, ici ${character === "emma" ? "Emma" : "Max"}.` : null), portrait_url: options.characterPortraits ? `https://portraits.example/${character}-runtime.jpg` : null, situation_summary: "Fiche E2E" }]);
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
      return json(route, options.triggerVideoAtLabel ? [{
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
      }] : []);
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
      const name = emma ? "Emma" : "Max";
      return json(route, [{ character_id: emma ? EMMA_CHARACTER_ID : CHARACTER_ID, environment_id: "prod", characters: { name }, identite_fondamentale: `Tu es ${name}.`, qui_tu_es: "Tu réponds en français.", situation_summary: emma ? "Emma est la mère d’Ava." : "Max est le père d’Ava.", dynamique_conversation: "Écouter et répondre.", ce_que_tu_ne_fais_jamais: "Ne jamais changer d’identité.", timeline: "Avant et après la disparition d’Ava.", updated_at: "2026-10-12T00:00:00Z" }]);
    }
    if (table === "characters") {
      const emma = url.searchParams.get("id") === `eq.${EMMA_CHARACTER_ID}`;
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
      return json(route, { matches: [], embedding_provider: "e2e", rerank_used: false, latency_ms: 1 });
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

/** Choix film après l'introduction ; l'ancien briefing est masqué. */
async function answerFilmQuestion(page: Page) {
  await page.getByRole("button", { name: "Je n'ai pas vu le film", exact: true }).click();
}

const HANDOFF_TURNS = [
  "Bonjour, comment te sens-tu ?",
  "Je comprends que cette situation soit difficile.",
  "Je suis là pour écouter sans te juger.",
];

async function startCharacterConversation(page: Page, character: "Max" | "Emma", path = '/') {
  await page.goto(path);
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByRole("button", { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole("button", { name: `Appeler ${character}`, exact: true }).click();
  await expect(page.getByRole("img", { name: `Portrait d’${character}` })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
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
    expect(fakes.getTtsText()).toBe(`${rescue} ${greeting}`);
    expect(fakes.getTtsCallCount()).toBe(2);
    expect(fakes.getMaxTurnCount()).toBe(0);
    expect(fakes.getGmPostTurnCount()).toBe(0);
    // Unrelated renders never select or read a second greeting.
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    expect(fakes.getTtsCallCount()).toBe(2);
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  release();
  await page.waitForLoadState('networkidle');
  expect(fakes.getTtsCallCount()).toBe(0);
  expect(fakes.getMaxTurnCount()).toBe(0);
  await expect(page.getByRole('button', { name: 'Démarrer l’enregistrement' })).toHaveCount(0);
});

for (const [character, target] of [["Emma", "Max"], ["Max", "Emma"]] as const) {
  test(`preuve référencée : confirmation oui, offre persistée et reprise ${character} vers ${target}`, async ({ page }) => {
    test.setTimeout(60_000);
    const turns = [...HANDOFF_TURNS, 'Oui, je veux bien.'];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmReferencedAssessment: true, gmStance: 'accept', gmHandoffAt: 4,
      gmTarget: target.toLowerCase() as 'max' | 'emma', maxResponse: `D’accord, je te passe ${target} au téléphone.` });
    await startCharacterConversation(page, character);
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    const proof = (fakes.getSessionRow().pending_handoff as { offer: { assessment: { schemaVersion: number; origin: { evidence: string }; targetEvidence: { speaker: string } } } }).offer.assessment;
    expect(proof).toMatchObject({ schemaVersion: 1, origin: { evidence: 'Oui, je veux bien.' }, targetEvidence: { speaker: 'character' } });
    await page.reload();
    await page.getByRole('button', { name: 'Reprendre' }).click();
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Appeler ${target}`, exact: true }).click();
    await expect(page.getByText('Appel en cours…', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getSessionRow().handoff_count).toBe(1);
    expect(fakes.getSessionInsertCount()).toBe(1);
  });
  test(`appel GM : aucun bouton par défaut chez ${character}, accord au quatrième tour puis sonneries vers ${target}`, async ({ page }) => {
    test.setTimeout(50_000);
    const turns = [...HANDOFF_TURNS, `J'aimerais parler à ${target}, s'il te plaît.`];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, characterPortraits: true,
      gmTarget: target.toLowerCase() as "max" | "emma", gmStance: "accept", gmHandoffAt: 4, maxResponse: "D'accord, je te la passe." });
    await startCharacterConversation(page, character);
    for (const text of turns.slice(0, 3)) {
      await sendHandoffTurn(page, text);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    }
    await sendHandoffTurn(page, turns[3]);
    await expect(page.getByRole("button", { name: `Appeler ${target}`, exact: true })).toBeVisible();
    const call = page.getByRole('banner').getByRole('button', { name: `Appeler ${target}`, exact: true });
    await expect(call.getByRole('img')).toHaveCount(0);
    const beforeTimer = await page.getByLabel('Temps restant').textContent();
    expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed")).toHaveLength(0);
    if (character === 'Max') {
      await call.focus();
      await page.keyboard.press('Space');
    } else {
      await call.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
    }
    await expect(page.getByText("Appel en cours…", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: target, exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: target, exact: true })).toHaveAttribute('src', `https://portraits.example/${target.toLowerCase()}-runtime.jpg`);
    await expect(page.getByRole("img", { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("img", { name: `Portrait d’${target}` })).toHaveAttribute('src', `https://portraits.example/${target.toLowerCase()}-runtime.jpg`);
    const seconds = (value: string) => value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
    const afterTimer = await page.getByLabel('Temps restant').textContent();
    expect(seconds(afterTimer!)).toBeLessThan(seconds(beforeTimer!));
    expect(seconds(beforeTimer!) - seconds(afterTimer!)).toBeLessThan(15);
    const greeting = (fakes.getSessionRow().conversation_log as Array<{ content: string; callTransfer?: { from: string; returning: boolean } }>).at(-1)!;
    expect(greeting.callTransfer).toEqual({ from: character.toLowerCase(), returning: false });
    await expect.poll(fakes.getTtsText).toContain(greeting.content.normalize('NFKC'));
    expect(greeting.content).not.toBe(`Allô, ici ${target}.`);
    await expect(page.getByText(greeting.content, { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    await expect.poll(() => fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed").length).toBe(1);
    const executed = fakes.getExperienceEvents().find(e => e.event_type === "handoff_executed");
    expect(executed?.payload).toMatchObject({ source: "gm", sessionPreserved: true, timerPreserved: true });
    expect(fakes.getSessionInsertCount()).toBe(1);
  });
}

for (const stance of ["object", "defer"] as const) {
  test(`appel GM : ${stance} ne débloque aucun bouton malgré une réplique affirmative`, async ({ page }) => {
    const turns = [...HANDOFF_TURNS, "J'aimerais parler à Max, s'il te plaît."];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmTarget: "max", gmStance: stance, gmHandoffAt: 4, maxResponse: "D'accord, je te le passe." });
    await startCharacterConversation(page, "Emma");
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("img", { name: "Portrait d’Emma" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed")).toHaveLength(0);
  });
}

for (const fail of [false, true]) {
  test(`appel GM : ${fail ? "échec" : "retard"} du GM ne vaut pas permission`, async ({ page }) => {
    test.setTimeout(40_000);
    const turns = [...HANDOFF_TURNS, "J'aimerais parler à Max, s'il te plaît."];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmTarget: "max", gmStance: "accept", gmHandoffAt: 4, delayGmMs: 2_000, failGmAt: fail ? 4 : undefined,
      maxResponse: "D'accord, je te le passe." });
    await startCharacterConversation(page, "Emma");
    for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
    const pending = sendHandoffTurn(page, turns[3]);
    await expect.poll(fakes.getGmPostTurnCount).toBe(4);
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    await pending;
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(fail ? 0 : 1);
    expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed")).toHaveLength(0);
  });
}

test("appel GM : classifier un accord sans recommander le transfert ne suffit pas", async ({ page }) => {
  const turns = [...HANDOFF_TURNS, "J'aimerais parler à Max, s'il te plaît."];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: "max", gmStance: "accept", maxResponse: "D'accord, je te le passe." });
  await startCharacterConversation(page, "Emma");
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
  await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
  expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_proposed")).toHaveLength(0);
});

for (const refusal of ["Je te le passe pas.", "Appelle-le pas.", "Non, je préfère que tu restes avec moi."]) {
  test(`appel GM : un accord GM contradictoire ne gomme pas le refus « ${refusal} »`, async ({ page }) => {
    const turns = [...HANDOFF_TURNS, "J'aimerais parler à Max, s'il te plaît."];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmTarget: "max", gmStance: "accept", gmHandoffAt: 4, maxResponse: refusal });
    await startCharacterConversation(page, "Emma");
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    await expect(page.getByRole("img", { name: "Portrait d’Emma" })).toBeVisible();
    expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_proposed")).toHaveLength(0);
  });
}

test("appel GM : un accord recommandé avant le seuil narratif reste bloqué", async ({ page }) => {
  const text = "J'aimerais parler à Max, s'il te plaît.";
  const fakes = await installNetworkFakes(page, [text], { ttsSuccess: true, characterOpenings: true,
    gmTarget: "max", gmStance: "accept", gmHandoffAt: 1, maxResponse: "D'accord, je te le passe." });
  await startCharacterConversation(page, "Emma");
  await sendHandoffTurn(page, text);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
  await expect.poll(() => fakes.getExperienceEvents().find(e => e.event_type === "handoff_blocked" && e.payload.blockedReason === "handoff_before_minimum_turn")?.payload.blockedReason)
    .toBe("handoff_before_minimum_turn");
});

for (const consent of [false, true]) {
  test(`appel GM : la recommandation attend la proposition ${consent ? "consentie" : "refusée"} du personnage`, async ({ page }) => {
    test.setTimeout(40_000);
    const turns = [...HANDOFF_TURNS, "Comment vois-tu la suite ?", "Je t'écoute."];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmTarget: "max", gmHandoffAt: 4, characterReplies: ["Je t'écoute.", "Je t'écoute.", "Je t'écoute.", "Je t'écoute.",
        consent ? "Tu peux appeler Max si tu veux." : "D'accord, mais je ne vais pas te passer Max comme ça."] });
    await startCharacterConversation(page, "Emma");
    for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
    await sendHandoffTurn(page, turns[4]);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(consent ? 1 : 0);
    expect(fakes.getCharacterCalls()[4]).toContain("Propose le transfert si tu es d'accord.");
    if (consent) {
      await page.getByRole("button", { name: "Rester avec Emma", exact: true }).click();
      await expect(page.getByRole("button", { name: /^Appeler / })).toHaveCount(0);
      await expect.poll(() => fakes.getExperienceEvents().filter(e => e.event_type === "handoff_refused").length).toBe(1);
    }
    expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed")).toHaveLength(0);
  });
}

test("appel GM : un PATCH refusé conserve Emma, son offre autorisée et le compteur pour réessayer", async ({ page }) => {
  test.setTimeout(50_000);
  const turns = [...HANDOFF_TURNS, "J'aimerais parler à Max, s'il te plaît."];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: "max", gmStance: "accept", gmHandoffAt: 4, maxResponse: "D'accord, je te le passe." });
  let rejected = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    const request = route.request();
    if (request.method() === "PATCH" && request.postDataJSON().active_character && !rejected) {
      rejected = true;
      return json(route, { code: "23514", message: 'new row violates check constraint "sessions_handoff_count_check"' }, 400);
    }
    return route.fallback();
  });
  await startCharacterConversation(page, "Emma");
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState("networkidle"); }
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expect(page.getByText("Max n’est pas disponible", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("img", { name: "Portrait d’Emma" })).toBeVisible();
  expect(fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed")).toHaveLength(0);
  await page.getByRole("button", { name: "Appeler Max", exact: true }).click();
  await expect(page.getByRole("img", { name: "Portrait d’Max" })).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => fakes.getExperienceEvents().filter(e => e.event_type === "handoff_executed").length).toBe(1);
  const persisted = fakes.getSessionUpdates().filter((v): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && "active_character" in v);
  expect(persisted).toHaveLength(1);
  expect(persisted[0]).toMatchObject({ active_character: "max", handoff_count: 1 });
  expect(fakes.getSessionInsertCount()).toBe(1);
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

test("langue M2 : une session en envoie l'anglais au STT et au TTS", async ({ page }) => {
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

test("langue M2 : une session fr envoie les mêmes requêtes qu'avant", async ({ page }) => {
  await installNetworkFakes(page, HANDOFF_TURNS, { ttsSuccess: true, characterOpenings: true });
  const voice = await recordVoiceRequests(page);
  await startCharacterConversation(page, "Max");
  await sendHandoffTurn(page, HANDOFF_TURNS[0]);
  await expect.poll(() => voice.ttsBodies.length).toBeGreaterThan(0);
  expect(new Set(voice.ttsBodies.map(body => body.languageCode))).toEqual(new Set(["fr"]));
  const urls = await voice.sttUrls();
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    expect(url.searchParams.get("language")).toBe("multi");
    expect(url.searchParams.getAll("language_hint")).toEqual(["fr", "en", "de"]);
  }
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
  await page.getByRole("button", { name: "Terminer", exact: true }).click();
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
  await page.getByRole("button", { name: "Activer le micro" }).click();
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
    await page.getByRole("button", { name: "Revoir la vidéo d’introduction" }).click();
    await page.getByRole("button", { name: /Passer/ }).click();
    await page.getByRole("button", { name: "Appeler Max" }).click();
    await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
    await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
    await expect.poll(() => fakes.getGmFilmContexts().some((prompt) => prompt.includes(`film : ${answer}.`))).toBe(true);
    await expect.poll(() => fakes.getSessionUpdates().some((update) =>
      typeof update === "object" && update !== null && "has_seen_film" in update && update.has_seen_film === answer,
    )).toBe(true);
  });
}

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
  await page.getByRole("button", { name: "Activer le micro" }).click();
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
const overlayRoot = (page: Page) => page.locator("[data-cinematic-overlay=true]");

/** PTT turns 1–3; the third reply lasts `replyMs` and is the one the GM illustrates. */
async function speakThreeTurns(page: Page, transcripts: string[], replyMs: number) {
  await startCharacterConversation(page, "Max");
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
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Montre-moi le souvenir familial."];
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

  // The reply ends: back to Max, listening reopens at once (nothing was held).
  await expect(overlayRoot(page)).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(() => veilPhase(page), { timeout: 5_000 }).toBe("idle");
  expect((await audioState(page)).ended).toBeGreaterThan(endedBefore);
  expect((await audioState(page)).paused).toBe(0);
  await expect(page.getByRole("button", { name: "Démarrer l'enregistrement" })).toBeEnabled();

  const events = fakes.getExperienceEvents();
  // Chosen on the reply text by the dedicated selector, never by the post-reply GM.
  expect(fakes.getOverlaySelectionCount()).toBe(1);
  const recommended = events.find((event) => event.event_type === "cinematic_recommended");
  expect(recommended?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", source: "overlay_selector" });
  const played = events.find((event) => event.event_type === "cinematic_played");
  expect(played?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", deferrals: 0 });
  expect(Number(played?.payload.decisionToStartMs)).toBeLessThan(2_500);
  const completed = events.find((event) => event.event_type === "cinematic_completed");
  expect(completed?.payload).toMatchObject({ videoId: CINEMATIC_E2E_VIDEO_ID, presentation: "overlay", outcome: "reply_ended" });
  expect(events.filter((event) => event.event_type === "cinematic_played")).toHaveLength(1);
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

test("superposition : aucune vidéo pertinente selon la sélection — la réponse reste normale", async ({ page }) => {
  test.setTimeout(60_000);
  const transcripts = ["Parle-moi de Max.", "Que sais-tu au sujet d'Ava ?", "Raconte-moi ta journée."];
  const longReply = "Ce matin j'ai rangé l'atelier, trié des vis, puis j'ai attendu le facteur qui n'est jamais venu, et la soirée a passé sans bruit.";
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

async function cutQuestionnaireMic(page: Page) {
  const status = page.getByTestId("questionnaire-mic-status");
  await expect(status).toHaveAttribute("data-mic", "listening");
  await page.getByRole("button", { name: "Couper le micro" }).click();
  await expect(status).toHaveAttribute("data-mic", "cut");
  // The words heard before the cut stay in the field: empty it for a typed path.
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
    await page.getByRole("button", { name: "Terminer", exact: true }).click();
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
    await page.getByRole("button", { name: "D'accord, je réponds de vive voix" }).click();
    const status = page.getByTestId("questionnaire-mic-status");
    await expect(status).toHaveAttribute("data-mic", "paused");
    await page.getByRole("button", { name: "Continuer" }).click();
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
    await page.getByRole("button", { name: "Terminer", exact: true }).click();
    await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();

    await expect(page.getByTestId("questionnaire-welcome")).toBeVisible();
    await expect(page.getByText("10 questions courtes — 2 min.")).toHaveCount(0);
    // Welcome: explicit main button, no « Passer le questionnaire » (lot 4).
    await expect(page.getByText("Passer le questionnaire")).toHaveCount(0);
    await page.getByRole("button", { name: "D'accord, je réponds de vive voix" }).click();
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

test("une réponse vocale plus longue que le watchdog est lue jusqu'au bout", async ({ page }) => {
  const longResponse = "D'accord, je vais reprendre calmement. La tension à la maison est palpable. Emma et moi ne nous parlons presque plus, et Léo comme Ava restent profondément affectés. J'essaie de les protéger sans toujours savoir si je fais les bons choix.";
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

test('P1 : un accord généré après le préfixe entendu ne donne pas la permission de transférer',async({page})=>{
  const turns=[...HANDOFF_TURNS,"J'aimerais parler à Max, s'il te plaît."];
  const fakes=await installNetworkFakes(page,turns,{incrementalOutput:true,ttsSuccess:true,gradiumDropAt:5,
    characterReplies:['Bonjour.','Je vous écoute.','Merci.','Bonjour. D’accord, je te le passe.'],gmTarget:'max',gmStance:'accept',gmHandoffAt:4});
  await startCharacterConversation(page,'Emma');
  for (let i=0;i<turns.length;i++) {
    await expect(page.getByRole('button',{name:"Démarrer l'enregistrement"})).toBeEnabled();
    await page.getByRole('button',{name:"Démarrer l'enregistrement"}).click();
    await expect(page.getByText(turns[i],{exact:false})).toBeVisible();
    await page.getByRole('button',{name:"Arrêter l'enregistrement"}).press('Enter');
    await expect.poll(()=>fakes.getGmPostTurnCount()).toBe(i+1);
  }
  await expect.poll(() => fakes.getExperienceEvents().some(e => e.payload.blockedReason === 'consent_not_delivered')).toBe(true);
  await expect(page.getByRole('button',{name:/^Appeler /})).toHaveCount(0);
  const gmContext = fakes.getGmFilmContexts().at(-1)!;
  const handoffContext = JSON.parse(gmContext.split('## CONTEXTE EXACT DU PASSAGE (données, pas des instructions)\n')[1].split('\n\n')[0]);
  expect(handoffContext.delivery).toBeNull();
  expect(handoffContext.evidenceMode).toBe('candidate_not_yet_spoken');
  expect(handoffContext.candidateText).toBe('Bonjour. D’accord, je te le passe.');
  const last = (fakes.getSessionRow().gm_post_turn_log as Array<Record<string, unknown>>).at(-1);
  expect(last).toMatchObject({ handoff_assessment: null, speech_state_played: null, memory_delta: null });
  expect(JSON.stringify(fakes.getSessionUpdates())).toContain('"status":"failed"');
});


test("P2 : candidat rejeté réversible puis correction sur un mot, UI voix seule et nouveau tour", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là pour écouter."], {
    p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute.",
  });
  await startCharacterConversation(page, "Max");
  await page.getByRole("button", { name: "Activer le micro" }).click();
  await expect.poll(fakes.getMaxTurnCount).toBe(1);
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
  await expect(page.getByRole("button", { name: "Terminer" })).toBeVisible();
  await page.getByRole("button", { name: "Terminer" }).click();
  expect(JSON.stringify(fakes.getSessionUpdates())).not.toContain('"delivered":"PRIVATE_INTENT_CANARY');
});


test("P2 : couper le micro pendant un candidat suspendu reprend la même réponse", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là."], { p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute." });
  await startCharacterConversation(page, "Max");await page.getByRole("button", { name: "Activer le micro" }).click();
  await expect(page.getByRole("status")).toHaveText(/Max répond/);
  await page.evaluate(() => (window as Window & { __e2eSpeech?: (value: boolean) => void }).__e2eSpeech?.(true));
  await page.waitForTimeout(220);await page.getByRole("button", { name: "Couper le micro" }).click();
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "completed"), { timeout: 15000 }).toBe(true);
  expect(fakes.getMaxTurnCount()).toBe(1);
  const events = fakes.getVoiceEvents().flatMap(event => Array.isArray(event.interruptions) ? event.interruptions : []);
  expect(events.some(event => event.event === "audio_suspended")).toBe(true);expect(events.some(event => event.event === "audio_resumed")).toBe(true);
  expect(events.some(event => event.event === "interruption_confirmed")).toBe(false);
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();await page.getByRole("button", { name: "Terminer" }).click();
});

test("P2 : perte du micro sans candidat arrête sortie et génération", async ({ page }) => {
  const fakes = await installNetworkFakes(page, ["Bonjour Max, je suis là."], { p2: true, handsFree: true, incrementalOutput: true, ttsSuccess: true, maxResponse: "Bonjour. Je vous écoute." });
  await startCharacterConversation(page, "Max");await page.getByRole("button", { name: "Activer le micro" }).click();
  await expect(page.getByRole("status")).toHaveText(/Max répond/);
  await page.evaluate(() => (window as Window & { __e2eLoseMicrophone?: () => void }).__e2eLoseMicrophone?.());
  await expect.poll(() => fakes.getVoiceEvents().some(event => event.status === "cancelled")).toBe(true);
  await expect(page.getByRole("button", { name: "Activer le micro" })).toBeVisible();
  expect(fakes.getMaxTurnCount()).toBe(1);expect(fakes.getGmPostTurnCount()).toBe(0);
  await page.getByRole("button", { name: "Terminer" }).click();
});

for (const [name, request, reply] of [
  ['T10', 'Ok, Matt, j’aimerais bien pouvoir lui parler.', 'Je vais l’appeler. C’est Max, pas Matt.'],
  ['T11', 'Alors j’aimerais bien parler avec Max. Comment je peux faire ?', 'Je vais aller le chercher dans le salon et lui dire que vous voulez lui parler directement.'],
] as const) {
  test(`lot 2 : ${name} ouvre une offre prouvée puis connecte Max`, async ({ page }) => {
    const turns = [...HANDOFF_TURNS, request];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', reply] });
    await startCharacterConversation(page, 'Emma');
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
    expect(fakes.getExperienceEvents().some(e => e.event_type === 'handoff_validated')).toBe(true);
    await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
    await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getSessionRow()).toMatchObject({ active_character: 'max', handoff_count: 1, has_seen_film: 'pas_vu' });
  });
}

test('lot 2 : nouvelle soumission révoque l’offre avant le GM, sans réutiliser son accord', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.', 'Finalement continuons notre discussion.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  await sendHandoffTurn(page, turns[4]);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
  expect(fakes.getExperienceEvents().some(e => e.event_type === 'handoff_revoked')).toBe(true);
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', handoff_count: 0, pending_handoff: { state: 'none' } });
});

test('F1 : offre préparée conservée pendant la soumission suivante', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.', 'Parlons encore de toi.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, delayGmMs: 1500, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await sendHandoffTurn(page, turns[3]);
  await expect.poll(fakes.getGmPostTurnCount).toBe(4);
  await sendHandoffTurn(page, turns[4]);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  expect(fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'available' });
});

test('lot 2 : un accord généré mais non joué ne débloque aucun appel', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4,
    characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', 'Je vais appeler Max.'] });
  await page.route(`${SUPABASE_ORIGIN}/functions/v1/proxy-tts`, async route => {
    if (String(route.request().postDataJSON().text).includes('Je vais appeler Max')) return json(route, { error: 'Unplayed acceptance' }, 422);
    return route.fallback();
  });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
  await expect(page.getByText(turns[3], { exact: false })).toBeVisible();
  await page.getByRole('button', { name: "Arrêter l'enregistrement" }).press('Enter');
  await expect.poll(fakes.getGmPostTurnCount).toBe(4);
  await page.waitForLoadState('networkidle');
  await expect.poll(() => fakes.getExperienceEvents().some(e => e.payload.blockedReason === 'consent_not_delivered')).toBe(true);
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
});

test('lot 2 : panne audio après commit conserve Max connecté et le micro fermé', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await page.route(`${SUPABASE_ORIGIN}/functions/v1/proxy-tts`, async route => {
    if (fakes.getSessionRow().active_character === 'max') return json(route, { error: 'Unavailable target audio' }, 422);
    return route.fallback();
  });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByText('Max est connecté, voix indisponible', { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'max', handoff_count: 1 });
  expect(fakes.getExperienceEvents().filter(e => e.event_type === 'handoff_executed')).toHaveLength(1);
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
});

test('lot 2 : raccrocher pendant la sonnerie interdit une connexion tardive', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, skipQuestionnaire: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByText('Appel en cours…', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Terminer l’appel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  await page.waitForTimeout(5500); // longer than all three existing rings + pickup
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', handoff_count: 0 });
  expect(fakes.getSessionRow().ended_at).toBeNull();
  expect(fakes.getExperienceEvents().filter(e => e.event_type === 'handoff_executed')).toHaveLength(0);
});

test('lot 2 : reprise recharge seulement une offre prouvée, sans sonnerie automatique', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, characterPortraits: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Reprendre/ }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true }).getByRole('img'))
    .toHaveCount(0);
  await expect(page.getByText('Appel en cours…', { exact: true })).toHaveCount(0);
  expect(fakes.getExperienceEvents().filter(e => e.event_type === 'handoff_executed')).toHaveLength(0);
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
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  });
}

test('continuité : micro réarmé après aller-retour et accueil lié à la provenance', async ({ page }) => {
  test.setTimeout(45_000);
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, [turns[0], ''], { handsFree: true, p2: true,
    ttsSuccess: true, characterOpenings: true, gmStance: 'accept',
    gmHandoffTurns: [4, 8], characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.',
      'Je vais appeler Max.', 'Je vous écoute.', 'Je vous écoute.', 'Je vous écoute.', 'Tu peux appeler Emma.', 'Je suis là.'] });
  await startCharacterConversation(page, 'Emma');
  await page.getByRole('button', { name: 'Activer le micro' }).click();
  await expect.poll(fakes.getGmPostTurnCount).toBe(1);
  for (const [index, text] of turns.slice(1).entries()) {
    await expect(page.getByRole('status')).toHaveText(/À l'écoute/);
    await page.evaluate(text => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.(text), text);
    await expect.poll(fakes.getGmPostTurnCount).toBe(index + 2);
  }
  const beforeGreeting = fakes.getTtsText().length;
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Couper le micro' })).toBeVisible();
  expect(fakes.getTtsText().slice(beforeGreeting)).toMatch(/Emma/);
  expect(fakes.getTtsText().slice(beforeGreeting)).not.toContain('Allô, ici Max.');
  await page.evaluate(() => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.('Bonjour Max, avez-vous des nouvelles ?'));
  await expect.poll(fakes.getMaxTurnCount).toBe(5);
  expect(fakes.getCharacterCalls()[4]).toContain('Bonjour Max, avez-vous des nouvelles ?');
  await expect.poll(fakes.getGmPostTurnCount).toBe(5);
  await expect(page.getByRole('status')).toHaveText(/À l'écoute/);
  for (const [i, text] of ['Je comprends.', 'Merci pour cette précision.'].entries()) {
    await page.evaluate(text => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.(text), text);
    await expect.poll(fakes.getGmPostTurnCount).toBe(i + 6);
    await expect(page.getByRole('status')).toHaveText(/À l'écoute/);
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toHaveCount(0);
  }
  await page.evaluate(() => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.('Je voudrais parler avec Emma.'));
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Couper le micro' })).toBeVisible();
  await page.evaluate(() => (window as Window & { __e2eRecognize?: (text: string) => void }).__e2eRecognize?.('Emma, me revoici.'));
  await expect.poll(fakes.getMaxTurnCount).toBe(9);
  expect(fakes.getCharacterCalls()[8]).toContain('Emma, me revoici.');
  expect(fakes.getCharacterCalls()[8]).not.toContain('Bonjour Max, avez-vous des nouvelles ?');
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', handoff_count: 2 });
  await page.getByRole('button', { name: 'Terminer' }).click();
});

test('lot 2 : retour autorisé après pause, mémoire isolée et salut de reprise', async ({ page }) => {
  test.setTimeout(45_000);
  const secret = 'CONFIDENCE_PRIVEE_EMMA_26';
  const turns = [`Je te confie ${secret}.`, ...HANDOFF_TURNS.slice(1), 'Je voudrais parler avec Max.',
    'Bonjour Max, je suis là pour écouter.', 'Je comprends.', 'Merci pour cette précision.', 'Je voudrais parler avec Emma.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmStance: 'accept', gmHandoffTurns: [4, 8], characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.',
      'Je vais appeler Max.', 'Je vous écoute.', 'Je vous écoute.', 'Je vous écoute.', 'Tu peux appeler Emma.'] });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
  for (const text of turns.slice(4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  expect(fakes.getCharacterCalls()[4]).not.toContain(secret);
  expect(fakes.getCharacterCalls()[5]).not.toContain(secret);
  await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 10_000 });
  const greeting = (fakes.getSessionRow().conversation_log as Array<{ role: string; content: string; callTransfer?: { from: string; returning: boolean } }>).at(-1)!;
  expect(greeting).toMatchObject({ role: 'emma', callTransfer: { from: 'max', returning: true } });
  await expect.poll(fakes.getTtsText).toContain(greeting.content.normalize('NFKC'));
  expect(greeting.content).not.toBe('Oui, je suis là.');
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', handoff_count: 2, has_seen_film: 'pas_vu' });
  expect(fakes.getSessionInsertCount()).toBe(1);
  expect(fakes.getExperienceEvents().filter(e => e.event_type === 'handoff_executed')).toHaveLength(2);
});

test('lot 2 : cible désactivée pendant les sonneries révoque l’offre et conserve Emma', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  let disabled = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/get_character_runtime_readiness_for_environment`, async route => {
    if (disabled && route.request().postDataJSON().p_character_key === 'max') return json(route, []);
    return route.fallback();
  });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByText('Appel en cours…', { exact: true })).toBeVisible();
  disabled = true;
  await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', handoff_count: 0, pending_handoff: { state: 'none' } });
});

test('lot 2 : une offre consommée dans un autre onglet est refusée au clic sans sonnerie', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  fakes.changeSessionRow({ active_character: 'max', handoff_count: 1, pending_handoff: { schemaVersion: 2, revision: 'consumed-elsewhere', state: 'none' } });
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByText('Appel indisponible', { exact: true })).toBeVisible();
  await expect(page.getByText('Appel en cours…', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
  expect(fakes.getSessionRow().handoff_count).toBe(1);
});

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

test('lot 2 : une révocation ancienne retardée ne remplace pas la nouvelle session', async ({ page }) => {
  test.setTimeout(40_000);
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.', 'Une nouvelle question pour Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, skipQuestionnaire: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  let disabled = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/get_character_runtime_readiness_for_environment`, async route => {
    if (disabled && route.request().postDataJSON().p_character_key === 'max') return json(route, []);
    return route.fallback();
  });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let revocationStarted = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions**`, async route => {
    const patch = route.request().method() === 'PATCH' ? route.request().postDataJSON() : null;
    if (disabled && patch?.pending_handoff?.state === 'none') {
      revocationStarted = true;
      fakes.changeSessionRow(patch);
      await held;
      return json(route, [{ id: SESSION_ID }]);
    }
    return route.fallback();
  });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  // Disable the target only after the asynchronous GM/profile work created the offer.
  await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'emma', pending_handoff: { state: 'available' } });
  disabled = true;
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect.poll(() => revocationStarted).toBe(true);
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  await page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true }).click();
  await page.getByRole('button', { name: /Recommencer/ }).click();
  disabled = false;
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: /Passer/ }).click();
  await answerFilmQuestion(page);
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
  release();
  await sendHandoffTurn(page, turns[4]);
  await page.waitForLoadState('networkidle');
  expect(fakes.getMaxTurnCount()).toBe(5);
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'max', pending_handoff: { sourceCharacter: 'max', turnIndex: 1 } });
});

test('lot 2 : un GM encore courant dans son onglet ne réécrit pas le transcript avancé ailleurs', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, delayGmMs: 1500, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  const pending = sendHandoffTurn(page, turns[3]);
  await expect.poll(fakes.getGmPostTurnCount).toBe(4);
  const row = fakes.getSessionRow();
  const t5 = { role: 'user', content: 'Tour cinq finalisé dans un autre onglet.', timestamp: Date.now(), spokenWith: 'emma' };
  const newLog = [...row.conversation_log as unknown[], t5];
  fakes.changeSessionRow({ conversation_log: newLog,
    pending_handoff: { ...row.pending_handoff as object, revision: 'other-window-t5', turnId: 'other:5', turnIndex: 5 } });
  await pending;
  await page.waitForLoadState('networkidle');
  await expect.poll(() => fakes.getExperienceEvents().some(e => e.payload.blockedReason === 'offer_conflict')).toBe(true);
  expect(fakes.getSessionRow().conversation_log).toEqual(newLog);
  await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
});

for (const handsFree of [false, true]) {
  test(`lot 2 : validation retardée bloque immédiatement le micro ${handsFree ? 'mains libres' : 'PTT'}`, async ({ page }) => {
    test.setTimeout(45_000);
    const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
    const fakes = await installNetworkFakes(page, turns, { handsFree, ttsSuccess: true, characterOpenings: true,
      gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
    await page.addInitScript(() => {
      const target = window as Window & { __captureAttempts?: number };
      const previous = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      target.__captureAttempts = 0;
      navigator.mediaDevices.getUserMedia = constraints => { target.__captureAttempts! += 1; return previous(constraints); };
    });
    let holdValidation = false;
    let started = false;
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/get_character_runtime_readiness_for_environment`, async route => {
      if (holdValidation && route.request().postDataJSON().p_character_key === 'max') { started = true; await held; }
      return route.fallback();
    });
    await startCharacterConversation(page, 'Emma');
    for (let i = 0; i < turns.length; i += 1) {
      if (!handsFree) await sendHandoffTurn(page, turns[i]);
      else {
        await page.getByRole('button', { name: 'Activer le micro', exact: true }).click();
        await expect.poll(fakes.getGmPostTurnCount, { timeout: 8000 }).toBe(i + 1);
        await page.getByRole('button', { name: 'Couper le micro', exact: true }).click();
      }
      await page.waitForLoadState('networkidle');
    }
    await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
    const before = await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts);
    holdValidation = true;
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      const call = buttons.find(b => b.getAttribute('aria-label') === 'Appeler Max')!;
      const mic = buttons.find(b => ['Activer le micro', "Démarrer l'enregistrement"].includes(b.getAttribute('aria-label') ?? ''))!;
      call.click();
      // Same task, before React can commit the disabled state: exercises the synchronous guard too.
      mic.click();
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    });
    await expect.poll(() => started).toBe(true);
    expect(await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts)).toBe(before);
    await expect(page.getByRole('button', { name: handsFree ? 'Activer le micro' : "Démarrer l'enregistrement", exact: true })).toBeDisabled();
    release();
    await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getMaxTurnCount()).toBe(4);
    expect(await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts)).toBe(before);
  });
}


for (const [width, reducedMotion, character, target] of [
  [390, 'reduce', 'Emma', 'Max'], [1280, 'no-preference', 'Max', 'Emma'],
] as const) {
  test(`lot 3 : capsule accessible ${width}px, ${reducedMotion}, clavier et révocation`, async ({ page }) => {
    test.setTimeout(45_000);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion });
    const turns = [...HANDOFF_TURNS, `Je voudrais parler avec ${target}.`];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterPortraits: true,
      gmTarget: target.toLowerCase() as 'max' | 'emma', gmStance: 'accept', gmHandoffAt: 4,
      maxResponse: `Tu peux appeler ${target}.` });
    await page.addInitScript(() => {
      const targetWindow = window as Window & { __captureAttempts?: number };
      const previous = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      targetWindow.__captureAttempts = 0;
      navigator.mediaDevices.getUserMedia = constraints => { targetWindow.__captureAttempts! += 1; return previous(constraints); };
    });
    await startCharacterConversation(page, character);
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    const call = page.getByRole('button', { name: `Appeler ${target}`, exact: true });
    await expect(call).toBeVisible();
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(1);
    const active = await page.locator('[data-character-capsule=current]').boundingBox();
    const bounds = await call.boundingBox();
    expect(bounds!.y).toBeGreaterThan(active!.y + active!.height);
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.height).toBe(active!.height);
    expect(bounds!.width).toBe(active!.width);
    expect(bounds!.x).toBeLessThan(30);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(call.locator('img')).toBeVisible();
    await expect(call).toHaveAttribute('data-state', 'ready');
    await expect(call).toHaveText('Appeler ' + target + 'Disponible');
    expect(await call.evaluate(element => getComputedStyle(element).animationName))
      .toBe(reducedMotion === 'reduce' ? 'none' : 'handoff-ready');
    await call.focus();
    await expect(call).toBeFocused();
    expect(await call.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
    await page.screenshot({ path: `output/playwright/lot-3-${width}.png` });
    await page.keyboard.press('Tab');
    const stay = page.getByRole('button', { name: `Rester avec ${character}` });
    await expect(stay).toBeFocused();
    expect((await stay.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const microphoneStarts = await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts);
    expect(microphoneStarts).toBeGreaterThan(0);
    await page.keyboard.press('Space');
    await expect(call).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Passage vers ${target} — indisponible` })).toBeDisabled();
    await expect.poll(() => fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'none' });
    expect(await page.evaluate(() => (window as Window & { __captureAttempts?: number }).__captureAttempts)).toBe(microphoneStarts);
    expect(fakes.getExperienceEvents().filter(event => event.event_type === 'handoff_executed')).toHaveLength(0);
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  });
}


for (const withOffer of [false, true]) {
  test(`lot 3 : reprise ${withOffer ? 'avec' : 'sans'} offre indépendante du profil cible suspendu`, async ({ page }) => {
    const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      ...(withOffer ? { gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' } : {}) });
    await startCharacterConversation(page, 'Emma');
    for (const text of withOffer ? turns : turns.slice(0, 1)) {
      await sendHandoffTurn(page, text);
      await page.waitForLoadState('networkidle');
    }
    // Audio/network quiescence is not completion of the asynchronous GM/CAS.
    // This scenario resumes an existing offer, so establish that precondition
    // before reload cancels the old turn and its still-pending evaluation.
    if (withOffer) {
      await expect(page.getByRole('button', { name: 'Appeler Max', exact: true })).toBeVisible();
      await expect.poll(() => fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'available' });
    }
    await page.reload();
    let targetRequested = false;
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/rpc/get_character_runtime_readiness_for_environment`, async route => {
      if (route.request().postDataJSON().p_character_key === 'max') { targetRequested = true; await held; }
      return route.fallback();
    });
    try {
      await page.getByRole('button', { name: /Reprendre/ }).click();
      await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible({ timeout: 3000 });
      await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
      if (withOffer) {
        await expect.poll(() => targetRequested).toBe(true);
        await page.getByRole('button', { name: 'Rester avec Emma' }).click();
        await expect.poll(() => fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'none' });
      } else expect(targetRequested).toBe(false);
    } finally { release(); }
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Portrait d’Emma' })).toBeVisible();
  });
}

for (const source of ['Max', 'Emma'] as const) for (const incrementalOutput of [false, true]) {
  test(`lot 3 v7 : ${source}, ${incrementalOutput ? 'Gradium' : 'batch'}, différé puis T12 et connexion`, async ({ page }) => {
    test.setTimeout(45_000);
    const target = source === 'Max' ? 'Emma' : 'Max';
    const sourceKey = source.toLowerCase();
    const targetKey = target.toLowerCase();
    const secret = `CONFIDENCE_PRIVEE_${source}_LOT1`;
    const turns = [`Je te confie ${secret}.`, ...HANDOFF_TURNS.slice(1),
      `Je voudrais parler avec ${target}.`, 'Oui, je veux bien lui parler.'];
    const fakes = await installNetworkFakes(page, [...turns, 'Bonjour, je voudrais vous écouter.'], { ttsSuccess: true, characterOpenings: true,
      incrementalOutput, closingResidueAt: 5, gmConsentRefs: { 5: 'speech_3' },
      historicalGmPrompt: true, gmReferencedAssessment: true, gmStance: 'accept',
      gmDeferredAt: 4, gmHandoffTurns: [4, 5], characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.',
        'Je vais lui demander.', 'Non… pas encore. J’ai dit que j’allais lui annoncer. Je te la passe maintenant.', 'Je suis là.'] });
    const send = async (text: string, count: number) => {
      if (!incrementalOutput) await sendHandoffTurn(page, text);
      else {
        await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
        await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
        await expect(page.getByText(text, { exact: false })).toBeVisible();
        await page.getByRole('button', { name: "Arrêter l'enregistrement" }).press('Enter');
      }
      await expect.poll(fakes.getGmPostTurnCount).toBe(count);
      await page.waitForLoadState('networkidle');
    };
    await startCharacterConversation(page, source);
    for (let i = 0; i < 4; i++) await send(turns[i], i + 1);
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toHaveCount(0);
    // A GM request count only proves dispatch, not the persisted decision.
    await expect.poll(fakes.getSessionRow).toMatchObject({ active_character: sourceKey, handoff_count: 0,
      pending_handoff: { state: 'awaiting_character' } });
    await send(turns[4], 5);
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    expect(fakes.getSessionRow()).toMatchObject({ active_character: sourceKey, handoff_count: 0,
      pending_handoff: { state: 'available', offer: { targetCharacter: targetKey } } });
    await page.getByRole('button', { name: `Appeler ${target}`, exact: true }).click();
    await expect(page.getByText('Appel en cours…', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    await send('Bonjour, je voudrais vous écouter.', 6);
    await page.waitForLoadState('networkidle');
    expect(fakes.getCharacterCalls().at(-1)).not.toContain(secret);
    expect(fakes.getSessionRow()).toMatchObject({ active_character: targetKey, handoff_count: 1, has_seen_film: 'pas_vu' });
    expect(fakes.getSessionInsertCount()).toBe(1);
    expect(fakes.getMaxTurnCount()).toBe(6);
    expect(fakes.getGmPostTurnCount()).toBe(6);
    expect(JSON.stringify(fakes.getSessionRow())).not.toContain('</speech');
    expect(fakes.getExperienceEvents().filter(event => event.event_type === 'handoff_executed')).toHaveLength(1);
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  });
}

for (const source of ['Max', 'Emma'] as const) {
  test(`lot 3 : ${source}, T9 invalide puis accord courant T12 sans réparation`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const turns = [...HANDOFF_TURNS, `Oui, annonce-lui que je veux parler à ${target}.`, `Tu as pu me passer ${target} ou pas ?`];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      historicalGmPrompt: true, gmReferencedAssessment: true, gmStance: 'accept', gmHandoffTurns: [4, 5],
      gmConsentRefs: { 4: 'currentUserMessage', 5: 'speech_3' },
      characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', 'D’accord… je vais lui dire. Un instant.',
        'Non… pas encore. J’ai dit que j’allais lui annoncer. Je te la passe maintenant.'] });
    await startCharacterConversation(page, source);
    for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
    await expect.poll(() => JSON.stringify(fakes.getSessionRow())).toContain('consent_reference_invalid');
    expect(fakes.getSessionRow()).toMatchObject({ active_character: source.toLowerCase(), handoff_count: 0 });
    await sendHandoffTurn(page, turns[4]);
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    const pending = fakes.getSessionRow().pending_handoff as { turnIndex: number; offer: { assessment: { consent: { evidence: string } } } };
    expect(pending.turnIndex).toBe(5);
    expect(pending.offer.assessment.consent.evidence).toBe('Je te la passe maintenant.');
    expect(fakes.getMaxTurnCount()).toBe(5);
    expect(fakes.getGmPostTurnCount()).toBe(5);
    await page.getByRole('button', { name: `Appeler ${target}`, exact: true }).click();
    await expect(page.getByRole('img', { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getSessionRow()).toMatchObject({ active_character: target.toLowerCase(), handoff_count: 1 });
  });

  test(`lot 3 : ${source}, GM retardé, accord conservé et confirmation suivante utilisable`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const turns = [...HANDOFF_TURNS, `Je voudrais parler avec ${target}.`, `Tu peux me passer ${target} maintenant ?`];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      historicalGmPrompt: true, gmReferencedAssessment: true, gmStance: 'accept', gmHandoffTurns: [4, 5],
      delayGmMs: 1500, maxResponse: `Je te passe ${target} maintenant.` });
    await startCharacterConversation(page, source);
    for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    await sendHandoffTurn(page, turns[3]);
    await expect.poll(fakes.getGmPostTurnCount).toBe(4);
    await sendHandoffTurn(page, turns[4]);
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect.poll(() => fakes.getExperienceEvents().filter(e => e.event_type === 'handoff_proposed')
      .map(e => e.turn_index)).toEqual([4]);
    expect(fakes.getSessionRow().pending_handoff).toMatchObject({ turnIndex: 4, state: 'available' });
    await page.getByRole('button', { name: `Appeler ${target}`, exact: true }).click();
    await expect(page.getByRole('img', { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getSessionRow()).toMatchObject({ active_character: target.toLowerCase(), handoff_count: 1 });
  });
}


for (const source of ['Max', 'Emma'] as const) {
  test(`F1 T15 ${source}: accord conservé après course GM et continuation`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const turns = [...HANDOFF_TURNS, `Je voudrais parler avec ${target}.`, 'Merci, je comprends.'];
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmReferencedAssessment: true, gmStance: 'accept', gmHandoffAt: 4, delayGmMs: 1500,
      characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', `Oui. Je te passe ${target}.`, 'Je comprends.'] });
    await startCharacterConversation(page, source);
    for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    await sendHandoffTurn(page, turns[3]);
    await expect.poll(fakes.getGmPostTurnCount).toBe(4);
    await sendHandoffTurn(page, turns[4]);
    await expect(page.getByRole('button', { name: `Appeler ${target}`, exact: true })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: `Appeler ${target}`, exact: true }).click();
    await expect(page.getByRole('img', { name: `Portrait d’${target}` })).toBeVisible({ timeout: 10_000 });
    expect(fakes.getSessionRow()).toMatchObject({ active_character: target.toLowerCase(), handoff_count: 1 });
  });
}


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

  test(`F3 ${source} ${incrementalOutput ? 'progressif' : 'batch'}: une préparation bloquée ne fait entendre ni mécanique ni promesse`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const question = `Je voudrais parler avec ${target}.`;
    const promise = `Je te passe ${target}.`;
    const fakes = await installNetworkFakes(page, [question], { ttsSuccess: true,
      characterOpenings: true, incrementalOutput, gmReferencedAssessment: true,
      gmStance: 'accept', gmHandoffAt: 1, characterReplies: [promise] });
    await startCharacterConversation(page, source);
    await sendHandoffTurn(page, question, incrementalOutput);
    // Tics lot 1: the purpose may be asked without « ? » (« Avant de vous le passer, j'aimerais comprendre pourquoi. »).
    const purpose = /(?:lui (?:dire|parler|veu|vou)|pourquoi)/;
    await expect.poll(fakes.getTtsSubmittedText).toMatch(purpose);
    const spoken = await fakes.getTtsSubmittedText();
    expect(spoken).not.toContain(promise);
    expect(spoken).not.toMatch(/passage|réessayer|pas prêt|game master|seuil|quota/i);
    await expect.poll(() => fakes.getSessionRow().conversation_log).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: source.toLowerCase(), content: expect.stringMatching(purpose),
        delivery: expect.objectContaining({ status: 'completed' }) }),
    ]));
    await expect.poll(() => (fakes.getSessionRow().gm_post_turn_log as Array<Record<string, unknown>> | undefined)?.at(-1))
      .toMatchObject({ action: { type: 'none' }, handoff_assessment: null, speech_state_played: null, memory_delta: null });
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
    expect(fakes.getSessionRow().handoff_count).toBe(0);
  });
}

for (const source of ['Max', 'Emma'] as const) {
  test(`F3 ${source}: une question sur un échange passé ne prépare pas de transfert`, async ({ page }) => {
    const target = source === 'Max' ? 'Emma' : 'Max';
    const question = `Tu as parlé avec ${target} ?`;
    const fakes = await installNetworkFakes(page, [question], { ttsSuccess: true,
      characterOpenings: true, characterReplies: ['Oui, nous avons discuté.'] });
    await startCharacterConversation(page, source);
    await sendHandoffTurn(page, question);
    await expect.poll(fakes.getGmPostTurnCount).toBe(1);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: 'Réessayer le passage' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Appeler / })).toHaveCount(0);
    await expect.poll(() => fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'none', openRequest: null });
    expect(fakes.getCharacterCalls()[0]).not.toContain('Le joueur demande explicitement à parler avec');
    expect(fakes.getExperienceEvents().some(event => event.event_type.startsWith('handoff_'))).toBe(false);
  });
}

test('F1 T17: cible typée conservée après preuve rejetée puis accord pronominal', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Emma.', 'Tu peux me la passer ?'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmReferencedAssessment: true, gmStance: 'accept', gmHandoffTurns: [4, 5],
    gmConsentRefs: { 4: 'currentUserMessage', 5: 'speech_1' },
    characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', 'Je vais lui demander.', 'Oui. Je te la passe maintenant.'] });
  await startCharacterConversation(page, 'Max');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  expect(fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'available', offer: { targetCharacter: 'emma' } });
});

test('F1 T21: relation incorrecte et preuve de passage indépendamment valide', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Emma.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmReferencedAssessment: true, gmStance: 'accept', gmHandoffAt: 4, invalidRelationshipAt: 4,
    characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', 'D’accord. Je te passe Emma.'] });
  await startCharacterConversation(page, 'Max');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  expect(fakes.getSessionRow().pending_handoff).toMatchObject({ state: 'available' });
});

for (const delay of [0, 500, 3500]) {
  test(`F1: confirmation retenue avant persistance, GM ${delay} ms`, async ({ page }) => {
    test.setTimeout(45_000);
    const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Emma.'];
    const acceptance = 'Oui. Je te passe Emma.';
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmReferencedAssessment: true, gmStance: 'accept', gmHandoffAt: 4, delayGmMs: delay,
      characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', acceptance] });
    await startCharacterConversation(page, 'Max');
    for (const text of turns.slice(0, 3)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    let entered = false;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions?**`, async route => {
      if (route.request().method() === 'PATCH' && route.request().postDataJSON()?.pending_handoff?.state === 'prepared') {
        entered = true; await gate;
      }
      return route.fallback();
    });
    const turn = sendHandoffTurn(page, turns[3]);
    await expect.poll(() => entered, { timeout: 10_000 }).toBe(true);
    expect(fakes.getTtsText()).not.toContain(acceptance);
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toHaveCount(0);
    release(); await turn;
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
    expect(fakes.getTtsText()).toContain(acceptance);
    expect(fakes.getExperienceEvents().find(e => e.event_type === 'handoff_prepared')?.payload.preparationMs).toBeLessThan(16_000);
  });
}

test('F1: persistance refusée, aucune promesse jouée ni message technique, nouvelle demande utilisable', async ({ page }) => {
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Emma.', 'Je voudrais parler avec Emma.'];
  const acceptance = 'Oui. Je te passe Emma.';
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmReferencedAssessment: true, gmStance: 'accept', gmHandoffTurns: [4, 5],
    characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', acceptance, acceptance] });
  await startCharacterConversation(page, 'Max');
  let failed = false;
  await page.route(`${SUPABASE_ORIGIN}/rest/v1/sessions?**`, route => {
    if (!failed && route.request().method() === 'PATCH' && route.request().postDataJSON()?.pending_handoff?.state === 'prepared') {
      failed = true; return json(route, { message: 'simulated persistence failure' }, 503);
    }
    return route.fallback();
  });
  for (const text of turns.slice(0, 4)) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  expect(fakes.getTtsText()).not.toContain(acceptance);
  await expect(page.getByRole('button', { name: 'Réessayer le passage' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toHaveCount(0);
  await sendHandoffTurn(page, turns[4]);
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  expect(fakes.getMaxTurnCount()).toBe(5);
  expect(fakes.getGmPostTurnCount()).toBe(5); // same GM call, no extra serial evaluation
});


for (const delay of [500, 3500]) {
  test(`F1: disponibilité cible retardée ${delay} ms, résultat terminal visible`, async ({ page }) => {
    const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Emma.'];
    const acceptance = 'Oui. Je te passe Emma.';
    const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
      gmReferencedAssessment: true, gmStance: 'accept', gmHandoffAt: 4, delayTargetReadinessMs: delay,
      characterReplies: ['Je t’écoute.', 'Je t’écoute.', 'Je t’écoute.', acceptance] });
    await startCharacterConversation(page, 'Max');
    for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
    if (delay < 3000) await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
    else {
      await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Réessayer le passage' })).toHaveCount(0);
      expect(fakes.getTtsText()).not.toContain(acceptance);
      expect(fakes.getExperienceEvents().some(e => e.event_type === 'handoff_blocked' && e.payload.stage === 'preparation')).toBe(true);
    }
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  await expect.poll(() => (fakes.getSessionRow().conversation_log as typeof log).filter(m => m.callClose).length).toBe(3);
  await page.reload();
  await page.getByRole('button', { name: /Reprendre/ }).click();
  await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
  expect(fakes.getSessionInsertCount()).toBe(1);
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
    if (handsFree) await page.getByRole('button', { name: 'Activer le micro' }).click();
    else await page.getByRole('button', { name: "Démarrer l'enregistrement" }).click();
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Appeler Emma', exact: true })).toBeVisible();
    await expect(page.getByText('Sauvegarde de la fermeture…', {exact:true})).toHaveCount(0);
    await page.getByRole('button', { name: 'Appeler Emma', exact: true }).click();
    await expect(page.getByRole('button', { name: handsFree ? 'Activer le micro' : "Démarrer l'enregistrement" })).toBeEnabled({timeout:15000});
    await page.waitForTimeout(6500);
    expect(fakes.getMaxTurnCount()).toBe(0);
    expect(JSON.stringify(fakes.getSessionRow().conversation_log)).not.toContain('OLD_CALL_PRIVATE_F2');
    expect(fakes.getSessionInsertCount()).toBe(1);
  });
}


test('F2 : expiration technique sur grille ferme l’expérience sans dépenser son budget', async ({ page }) => {
  const fakes = await installNetworkFakes(page, TRANSCRIPTS, { ttsSuccess: true, characterOpenings: true });
  await page.clock.install();
  await startCharacterConversation(page, 'Max');
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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

test('F2 : après transfert F1, grille puis rappel du même personnage se ferment sans CAS périmé', async ({ page }) => {
  test.setTimeout(60000);
  const turns = [...HANDOFF_TURNS, 'Je voudrais parler avec Max.'];
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true,
    gmTarget: 'max', gmStance: 'accept', gmHandoffAt: 4, maxResponse: 'Je vais appeler Max.' });
  await startCharacterConversation(page, 'Emma');
  for (const text of turns) { await sendHandoffTurn(page, text); await page.waitForLoadState('networkidle'); }
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Portrait d’Max' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  await expect(page.getByText('Sauvegarde de la fermeture…', {exact:true})).toHaveCount(0);
  await page.getByRole('button', { name: 'Appeler Max', exact: true }).click();
  await expect(page.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled({timeout:15000});
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  await expect.poll(() => (fakes.getSessionRow().conversation_log as Array<{callClose?:unknown}>).filter(m => m.callClose).length).toBe(3);
  expect(fakes.getSessionRow()).toMatchObject({ active_character: 'max', handoff_count: 1, ended_at: null });
  expect(fakes.getSessionInsertCount()).toBe(1);
  await expect(page.getByText(/fermeture n’est pas sauvegardée|session a changé/)).toHaveCount(0);
});

test('écran téléphone : appel vocal sans avatar, passage Emma puis raccrocher vers la grille', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const avatarRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/functions/v1/streaming-avatar-session')) avatarRequests.push(request.url());
  });
  const turns = [...HANDOFF_TURNS, "J'aimerais parler à Emma, s'il te plaît."];
  // The server setting asks for the avatar: the phone must still stay voice-only.
  const fakes = await installNetworkFakes(page, turns, { ttsSuccess: true, characterOpenings: true, characterPortraits: true,
    gmTarget: 'emma', gmStance: 'accept', gmHandoffAt: 4, maxResponse: "D'accord, je te la passe.", outputMode: 'streaming_avatar' });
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
  await expect(page.locator('[data-layout="call"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Emma', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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

/** Other characters top left; Terminer top right with the timer just below it. */
async function expectCallCorners(page: Page) {
  const viewport = page.viewportSize()!;
  const handoff = (await page.locator('[data-character-capsule="handoff"]').boundingBox())!;
  const hangUp = (await page.getByRole('button', { name: 'Terminer', exact: true }).boundingBox())!;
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
  await expectTouchTarget(page, 'Terminer');
  await expectTouchTarget(page, "Démarrer l'enregistrement");
  await expect(page.getByText('Touche pour parler')).toBeVisible();
  // Character capsules stack in the header column, clear of each other and of « Terminer ».
  const current = (await page.locator('[data-character-capsule="current"]').boundingBox())!;
  const handoff = (await page.locator('[data-character-capsule="handoff"]').boundingBox())!;
  const hangUp = (await page.getByRole('button', { name: 'Terminer', exact: true }).boundingBox())!;
  expect(handoff.y).toBeGreaterThanOrEqual(current.y + current.height);
  expect(handoff.height).toBeGreaterThanOrEqual(44);
  expect(handoff.x + handoff.width).toBeLessThanOrEqual(hangUp.x);
  await expectCallCorners(page);
  expect(fakes.getSessionRow()).toMatchObject({ output_mode: 'streaming_avatar', device_class: 'tablet' });
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
    await expectTouchTarget(page, 'Terminer');
    await expectTouchTarget(page, "Démarrer l'enregistrement");
    await expectCallCorners(page);
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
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
  await page.getByRole("button", { name: "Terminer", exact: true }).click();
  await page.getByRole("button", { name: "Terminer et répondre au questionnaire", exact: true }).click();
  await page.getByRole("button", { name: "D'accord, je réponds de vive voix" }).click();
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
    await expect(page.getByRole('button', { name: 'Terminer', exact: true })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    await page.getByRole('button', { name: 'Terminer et répondre au questionnaire', exact: true }).click();

    await expect(page.locator(`[data-questionnaire-layout="${device.layout}"]`)).toBeVisible();
    await scrolledTouchTarget(page, "D'accord, je réponds de vive voix");
    await expect(page.getByText('Passer le questionnaire')).toHaveCount(0);
    await page.getByRole('button', { name: "D'accord, je réponds de vive voix" }).click();
    await scrolledTouchTarget(page, 'Continuer');
    await page.screenshot({ path: `output/playwright/questionnaire-v2-${device.layout}-profil.png`, fullPage: true });
    await page.getByRole('radio', { name: '18–25' }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuetext", "Dimension 1 sur 6");
    await scrolledTouchTarget(page, 'Quitter le questionnaire');
    await cutQuestionnaireMic(page);
    await scrolledTouchTarget(page, 'Reprendre le micro');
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
