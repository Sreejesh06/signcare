export type ContinuousStatus = "tentative" | "finalizing" | "final";

export interface ContinuousSegment {
  id: string;
  start: number;
  end: number;
  status: ContinuousStatus;
  text: string;
}

export type SessionPhase =
  | "idle"
  | "minting"
  | "connecting"
  | "waiting"
  | "admitted"
  | "reconnecting"
  | "error"
  | "ended";

export interface RealtimeCallbacks {
  onPhaseChange: (phase: SessionPhase, detail?: string) => void;
  onQueuePosition: (position: number | null) => void;
  onSigningActivity: (state: "signing" | "idle") => void;
  onSlrDelta: (segments: ContinuousSegment[], fullText: string, itemId: string) => void;
  onSlrDone: (payload: {
    item_id: string;
    model: string;
    text: string;
    segments: ContinuousSegment[];
    confidence: number | null;
  }) => void;
  onAsrDelta: (text: string) => void;
  onAsrDone: (text: string) => void;
  onSlgState: (signing: boolean, text?: string) => void;
  onAvatarStream: (stream: MediaStream) => void;
  onUsageUpdate: (inputSeconds: number) => void;
  onError: (message: string) => void;
}

export class SignSpeakRealtimeClient {
  private pc: RTCPeerConnection | null = null;
  private events: RTCDataChannel | null = null;
  private outboundQueue: string[] = [];
  private callUrl: string | null = null;
  private clientSecret: string | null = null;
  private pendingCandidates: (RTCIceCandidate | null)[] = [];
  private incomingStream: MediaStream | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private callbacks: RealtimeCallbacks;

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  async connect(params: {
    clientSecret: string;
    iceServers: RTCIceServer[];
    localStream: MediaStream;
  }): Promise<void> {
    this.clientSecret = params.clientSecret;
    this.pendingCandidates = [];
    this.outboundQueue = [];
    this.callUrl = null;
    this.incomingStream = new MediaStream();
    this.callbacks.onPhaseChange("connecting", "Connecting live WebRTC bridge");

    const pc = new RTCPeerConnection({
      iceServers:
        params.iceServers.length > 0
          ? params.iceServers
          : [{ urls: "stun:stun.cloudflare.com:3478" }],
    });
    this.pc = pc;

    const events = pc.createDataChannel("sign-speak-events");
    this.events = events;
    events.onopen = () => {
      while (this.outboundQueue.length > 0 && events.readyState === "open") {
        const msg = this.outboundQueue.shift();
        if (msg) events.send(msg);
      }
    };
    events.onmessage = (ev) => {
      try {
        this.handleServerEvent(JSON.parse(ev.data));
      } catch {
        // Ignore malformed frame
      }
    };
    events.onerror = () => {
      this.callbacks.onError("Realtime data channel encountered an error.");
    };

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        this.callbacks.onAvatarStream(ev.streams[0]);
      } else if (this.incomingStream) {
        if (!this.incomingStream.getTracks().some((t) => t.id === ev.track.id)) {
          this.incomingStream.addTrack(ev.track);
        }
        this.callbacks.onAvatarStream(this.incomingStream);
      }
    };

    // Sign-Speak SDP requirement: audio section FIRST, then video section.
    const audioTracks = params.localStream.getAudioTracks();
    if (audioTracks.length > 0) {
      audioTracks.forEach((t) => pc.addTrack(t, params.localStream));
    } else {
      pc.addTransceiver("audio", { direction: "sendrecv" });
    }

    const videoTracks = params.localStream.getVideoTracks();
    if (videoTracks.length > 0) {
      videoTracks.forEach((t) => pc.addTrack(t, params.localStream));
    } else {
      pc.addTransceiver("video", { direction: "sendrecv" });
    }

    pc.onicecandidate = ({ candidate }) => {
      this.pendingCandidates.push(candidate);
      if (this.callUrl) {
        void this.flushTrickleCandidates();
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        if (this.disconnectTimer) {
          clearTimeout(this.disconnectTimer);
          this.disconnectTimer = null;
        }
      } else if (pc.connectionState === "disconnected") {
        if (!this.disconnectTimer) {
          this.disconnectTimer = setTimeout(() => {
            if (this.pc?.connectionState === "disconnected") {
              this.callbacks.onError("Connection interrupted. Click Start Consult to reconnect.");
              this.callbacks.onPhaseChange("ended", "disconnected");
            }
          }, 5000);
        }
      } else if (pc.connectionState === "failed") {
        this.callbacks.onError("WebRTC connection failed. Check network or try again.");
        this.callbacks.onPhaseChange("error", "failed");
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const res = await fetch("https://api.sign-speak.com/v1/realtime/calls", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.clientSecret}`,
        "Content-Type": "application/sdp",
      },
      body: pc.localDescription?.sdp || offer.sdp || "",
    });

    if (res.status !== 201) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      this.callbacks.onPhaseChange("error", errText);
      this.callbacks.onError(`WebRTC call rejected (${res.status}): ${errText}`);
      await this.disconnect();
      return;
    }

    const loc = res.headers.get("Location");
    if (loc) {
      this.callUrl = new URL(loc, "https://api.sign-speak.com").toString();
    }
    const answerSdp = await res.text();
    await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    await this.flushTrickleCandidates();
  }

  private async flushTrickleCandidates(): Promise<void> {
    if (!this.callUrl || !this.clientSecret || !this.pc || this.pendingCandidates.length === 0) {
      return;
    }
    const batch = this.pendingCandidates.splice(0);
    const byMid = new Map<string, string[]>();
    let done = false;
    for (const c of batch) {
      if (!c || !c.candidate) {
        done = true;
        continue;
      }
      const mid = c.sdpMid ?? "0";
      if (!byMid.has(mid)) byMid.set(mid, []);
      byMid.get(mid)!.push(`a=${c.candidate}`);
    }
    const lines: string[] = [];
    const transceivers = this.pc.getTransceivers();
    for (const [mid, candidates] of byMid) {
      const tr = transceivers.find((t) => t.mid === mid);
      const kind =
        tr?.sender.track?.kind ??
        tr?.receiver.track?.kind ??
        (mid === "1" ? "video" : "audio");
      lines.push(`m=${kind} 9 UDP/TLS/RTP/SAVPF 0`, `a=mid:${mid}`, ...candidates);
    }
    if (done) lines.push("a=end-of-candidates");
    if (lines.length === 0) return;

    await fetch(this.callUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${this.clientSecret}`,
        "Content-Type": "application/trickle-ice-sdpfrag",
      },
      body: lines.join("\r\n") + "\r\n",
    }).catch(() => {});
  }

  private sendEvent(event: Record<string, unknown>): boolean {
    const serialized = JSON.stringify({ event_id: crypto.randomUUID(), ...event });
    if (this.events && this.events.readyState === "open") {
      this.events.send(serialized);
      return true;
    }
    if (this.events && this.events.readyState === "connecting") {
      this.outboundQueue.push(serialized);
      return true;
    }
    return false;
  }

  startSigning(): boolean {
    return this.sendEvent({ type: "slr.start", preroll_frames: 6 });
  }

  stopSigning(): boolean {
    return this.sendEvent({ type: "slr.stop" });
  }

  renderAvatar(text: string): boolean {
    const clean = text.trim();
    if (!clean) return false;
    return this.sendEvent({ type: "slg.render", text: clean.slice(0, 10000) });
  }

  cancelAvatar(): boolean {
    return this.sendEvent({ type: "slg.cancel" });
  }

  setAsrMuted(muted: boolean): boolean {
    return this.sendEvent({ type: muted ? "asr.mute" : "asr.unmute" });
  }

  private handleServerEvent(evt: Record<string, unknown>): void {
    const type = typeof evt.type === "string" ? evt.type : "";
    switch (type) {
      case "session.created":
        this.callbacks.onPhaseChange("waiting", "Joining Sign-Speak live queue");
        break;
      case "session.waiting":
        this.callbacks.onPhaseChange("waiting", "Waiting for Sign-Speak live slot");
        this.callbacks.onQueuePosition(
          typeof evt.queue_position === "number" ? evt.queue_position : null
        );
        break;
      case "session.admitted":
        this.callbacks.onQueuePosition(null);
        this.callbacks.onPhaseChange("admitted", "Camera is listening hands-free");
        break;
      case "sign_activity_detection.activity":
      case "hotsign.activity":
        this.callbacks.onSigningActivity(evt.state === "signing" ? "signing" : "idle");
        break;
      case "slr.transcript.delta": {
        const itemId = typeof evt.item_id === "string" ? evt.item_id : "";
        const rawSegs = Array.isArray(evt.segments) ? evt.segments : [];
        const segments: ContinuousSegment[] = rawSegs.map((s: Record<string, unknown>, i: number) => ({
          id: typeof s.id === "string" ? s.id : `${itemId || "seg"}_${i}`,
          start: typeof s.start === "number" ? s.start : 0,
          end: typeof s.end === "number" ? s.end : 0,
          status:
            s.status === "final" || s.status === "finalizing" || s.status === "tentative"
              ? s.status
              : "tentative",
          text: typeof s.text === "string" ? s.text : "",
        }));
        const fullText =
          typeof evt.text === "string" ? evt.text : segments.map((s) => s.text).join(" ");
        this.callbacks.onSlrDelta(
          segments.length > 0
            ? segments
            : fullText
              ? [{ id: itemId || "delta", start: 0, end: 0, status: "tentative", text: fullText }]
              : [],
          fullText,
          itemId
        );
        break;
      }
      case "slr.transcript.done": {
        const itemId = typeof evt.item_id === "string" ? evt.item_id : crypto.randomUUID();
        const rawSegs = Array.isArray(evt.segments) ? evt.segments : [];
        const segments: ContinuousSegment[] = rawSegs.map((s: Record<string, unknown>, i: number) => ({
          id: typeof s.id === "string" ? s.id : `${itemId}_done_${i}`,
          start: typeof s.start === "number" ? s.start : 0,
          end: typeof s.end === "number" ? s.end : 0,
          status: "final",
          text: typeof s.text === "string" ? s.text : "",
        }));
        this.callbacks.onSlrDone({
          item_id: itemId,
          model: typeof evt.model === "string" ? evt.model : "iris.5.view",
          text: typeof evt.text === "string" ? evt.text : "",
          segments,
          confidence: typeof evt.confidence === "number" ? evt.confidence : null,
        });
        break;
      }
      case "asr.transcript.delta":
        if (typeof evt.text === "string") this.callbacks.onAsrDelta(evt.text);
        break;
      case "asr.transcript.done":
        if (typeof evt.text === "string" && evt.text.trim()) {
          this.callbacks.onAsrDone(evt.text.trim());
        }
        break;
      case "slg.render.started":
        this.callbacks.onSlgState(true, typeof evt.text === "string" ? evt.text : undefined);
        break;
      case "slg.render.done":
        this.callbacks.onSlgState(false);
        break;
      case "usage.update": {
        const usage = evt.usage as { input_seconds?: number } | undefined;
        if (usage && typeof usage.input_seconds === "number") {
          this.callbacks.onUsageUpdate(usage.input_seconds);
        }
        break;
      }
      case "error": {
        const err = evt.error as { message?: string; code?: string } | undefined;
        this.callbacks.onError(err?.message || err?.code || "Sign-Speak realtime error");
        break;
      }
      case "session.ended":
        this.callbacks.onPhaseChange("ended", typeof evt.reason === "string" ? evt.reason : "ended");
        break;
      default:
        break;
    }
  }

  async disconnect(): Promise<void> {
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
    if (this.callUrl && this.clientSecret) {
      await fetch(this.callUrl, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.clientSecret}` },
        keepalive: true,
      }).catch(() => {});
    }
    this.events?.close();
    this.pc?.close();
    this.events = null;
    this.pc = null;
    this.callUrl = null;
    this.clientSecret = null;
    this.outboundQueue = [];
  }
}
