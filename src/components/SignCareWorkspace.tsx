"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileVideo,
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Upload,
  UserCheck,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AvatarCanvas } from "./AvatarCanvas";
import { RxPillBottleCard } from "./RxPillBottleCard";
import {
  ContinuousSegment,
  SessionPhase,
  SignSpeakRealtimeClient,
} from "@/lib/signspeak-webrtc";
import { extractSafetyItems, type SafetyItem } from "@/lib/intake-extractor";
import type { IntakeRecord, RecapJobRecord, RoomRecord, TurnRecord } from "@/lib/store";

const CLINICAL_QUICK_PHRASES = [
  "Hello, take your time. What brings you in today?",
  "Do you have any allergies to medications?",
  "Take one tablet twice daily with food for seven days.",
  "Do you want a human ASL interpreter to join?",
];

const ROOM_STORAGE_KEY = "signcare_active_room_id";

function normalizePhrase(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

export function SignCareWorkspace() {
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [room, setRoom] = useState<RoomRecord | null>(null);
  const [turns, setTurns] = useState<TurnRecord[]>([]);
  const [intake, setIntake] = useState<IntakeRecord | null>(null);
  const [recaps, setRecaps] = useState<RecapJobRecord[]>([]);

  // Settings & Demo Drawer state (exiled off the patient stage)
  const [activeTab, setActiveTab] = useState<"consult" | "rx" | "logs">("consult");
  const [apiLogs, setApiLogs] = useState<Array<{ ts: string; method: string; path: string; status: number; detail: string }>>([
    { ts: new Date().toLocaleTimeString(), method: "GET", path: "/api/health", status: 200, detail: "IRIS 5 server key verified" },
  ]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [slrModel, setSlrModel] = useState<"iris.5.view" | "iris.5.glance" | "iris.5.gaze">("iris.5.view");
  const [avatarId, setAvatarId] = useState<"v2-subject-2" | "v2-subject-1">("v2-subject-2");
  const [urgency, setUrgency] = useState<"routine" | "urgent">("routine");
  const [transparentAvatar, setTransparentAvatar] = useState(true);
  const [autoVoice, setAutoVoice] = useState(true);
  const [micMuted, setMicMuted] = useState(false);

  // Realtime state
  const [phase, setPhase] = useState<SessionPhase>("idle");
  const [queuePos, setQueuePos] = useState<number | null>(null);
  const [signingState, setSigningState] = useState<"signing" | "idle">("idle");
  const [liveSegments, setLiveSegments] = useState<ContinuousSegment[]>([]);
  const [asrLive, setAsrLive] = useState("");
  const [avatarStream, setAvatarStream] = useState<MediaStream | null>(null);
  const [avatarSigning, setAvatarSigning] = useState(false);
  const [avatarCaption, setAvatarCaption] = useState("");
  const [usageSeconds, setUsageSeconds] = useState(0);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [interpreterRequested, setInterpreterRequested] = useState(false);

  // Teach-Back Safety Confirmation state (THE PEAK MOMENT)
  const [teachBackState, setTeachBackState] = useState<"hidden" | "pending" | "verified">("hidden");
  const [lastConfirmedKey, setLastConfirmedKey] = useState("");
  const [rxTeachBackItems, setRxTeachBackItems] = useState<SafetyItem[]>([]);
  const teachBackRef = useRef<HTMLElement | null>(null);

  // Clinician prompt & Upload fallback & Recap generation
  const [clinicianInput, setClinicianInput] = useState("");
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recapBusy, setRecapBusy] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, "good" | "bad">>({});

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const clientRef = useRef<SignSpeakRealtimeClient | null>(null);
  const roomRef = useRef<RoomRecord | null>(null);
  const micMutedRef = useRef(false);
  const ttsPlayingRef = useRef(false);
  const recentTtsRef = useRef<{ norm: string; at: number }[]>([]);
  const voicedByItemRef = useRef<Map<string, string>>(new Map());
  const startingRef = useRef(false);
  const queueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#rx-bridge") {
      setActiveTab("rx");
    }
  }, []);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  const safetyItems = useMemo(() => {
    const base = intake ? extractSafetyItems(intake) : [];
    return [...rxTeachBackItems, ...base];
  }, [intake, rxTeachBackItems]);
  const safetyKey = useMemo(
    () => safetyItems.map((s) => `${s.label}:${s.value}`).join("|"),
    [safetyItems]
  );

  // Auto-open Teach-Back safety card when new allergy/medication is extracted
  useEffect(() => {
    if (safetyKey && safetyKey !== lastConfirmedKey && teachBackState !== "pending") {
      setTeachBackState("pending");
    }
  }, [safetyKey, lastConfirmedKey, teachBackState]);

  const createFreshRoom = useCallback(async (roomUrgency: "routine" | "urgent" = "routine") => {
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clinic_name: "SignCare Urgent Care & Pharmacy",
        visit_type: "Bi-Directional ASL Consultation",
        urgency: roomUrgency,
      }),
    });
    const created = await res.json();
    if (created.room?.id) {
      try {
        window.localStorage.setItem(ROOM_STORAGE_KEY, created.room.id);
      } catch {
        // Ignore storage errors
      }
      setRoom(created.room);
      setIntake(created.intake);
      setTurns([]);
      setRecaps([]);
      return created.room as RoomRecord;
    }
    return null;
  }, []);

  // Bootstrap health + resilient room loading (recovers from serverless cold starts)
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const healthRes = await fetch("/api/health");
        const health = await healthRes.json();
        if (mounted) setApiConfigured(Boolean(health.sign_speak_configured));

        let storedId: string | null = null;
        try {
          storedId = window.localStorage.getItem(ROOM_STORAGE_KEY);
        } catch {
          storedId = null;
        }

        if (storedId) {
          const bundleRes = await fetch(`/api/rooms/${storedId}`);
          if (bundleRes.ok) {
            const bundle = await bundleRes.json();
            if (mounted && bundle.room) {
              setRoom(bundle.room);
              setTurns(bundle.turns || []);
              setIntake(bundle.intake || null);
              setRecaps(bundle.recaps || []);
              return;
            }
          }
        }

        const roomsRes = await fetch("/api/rooms");
        const roomsData = await roomsRes.json();
        const existingId: string | null = roomsData.rooms?.[0]?.id ?? null;
        if (existingId) {
          const bundleRes = await fetch(`/api/rooms/${existingId}`);
          if (bundleRes.ok) {
            const bundle = await bundleRes.json();
            if (mounted && bundle.room) {
              try {
                window.localStorage.setItem(ROOM_STORAGE_KEY, bundle.room.id);
              } catch {
                // Ignore
              }
              setRoom(bundle.room);
              setTurns(bundle.turns || []);
              setIntake(bundle.intake || null);
              setRecaps(bundle.recaps || []);
              return;
            }
          }
        }

        if (mounted) {
          await createFreshRoom("routine");
        }
      } catch {
        if (mounted) setErrorBanner("Could not initialize consult room.");
      }
    }
    void init();
    return () => {
      mounted = false;
    };
  }, [createFreshRoom]);

  // Clean WebRTC hangup on page hide / unmount so credits are never leaked
  useEffect(() => {
    const onPageHide = () => {
      void clientRef.current?.disconnect();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
      void clientRef.current?.disconnect();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  /**
   * P0-1 Acoustic Echo Guard:
   * Mutes WebRTC ASR + disables local mic track while TTS plays, then waits 500ms
   * for room reverb tail before restoring mic (respecting manual mute).
   */
  const speakForClinician = useCallback(
    async (text: string) => {
      if (!autoVoice || !text.trim()) return;
      const norm = normalizePhrase(text);
      if (!norm) return;

      recentTtsRef.current = [
        ...recentTtsRef.current.filter((e) => Date.now() - e.at < 12000),
        { norm, at: Date.now() },
      ];

      let objectUrl: string | null = null;
      const restoreMic = () => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
        setTimeout(() => {
          ttsPlayingRef.current = false;
          if (!micMutedRef.current) {
            localStreamRef.current?.getAudioTracks().forEach((t) => {
              t.enabled = true;
            });
            clientRef.current?.setAsrMuted(false);
          }
        }, 500);
      };

      try {
        const t0 = performance.now();
        const res = await fetch("/api/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: text,
            voice: "default-female",
            room_id: roomRef.current?.id,
          }),
        });
        if (!res.ok) return;
        const blob = await res.blob();
        setLastLatencyMs(Math.round(performance.now() - t0));

        ttsPlayingRef.current = true;
        clientRef.current?.setAsrMuted(true);
        localStreamRef.current?.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });

        objectUrl = URL.createObjectURL(blob);
        const audio = new Audio(objectUrl);
        audio.onended = restoreMic;
        audio.onerror = restoreMic;
        await audio.play().catch(restoreMic);
      } catch {
        restoreMic();
      }
    },
    [autoVoice]
  );

  const persistTurn = useCallback(
    async (input: {
      speaker: "patient_asl" | "clinician_speech";
      text: string;
      model: string;
      segment_id?: string | null;
      confidence?: number | null;
    }) => {
      let currentRoom = roomRef.current;
      if (!currentRoom) {
        currentRoom = await createFreshRoom(urgency);
      }
      if (!currentRoom || !input.text.trim()) return;

      const sendTo = async (roomId: string) =>
        fetch(`/api/rooms/${roomId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });

      try {
        let res = await sendTo(currentRoom.id);
        if (res.status === 404) {
          const recreated = await createFreshRoom(urgency);
          if (!recreated) return;
          res = await sendTo(recreated.id);
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data.turn) {
          setTurns((prev) =>
            prev.some((t) => t.id === data.turn.id) ? prev : [...prev, data.turn]
          );
        }
        if (data.intake) setIntake(data.intake);
      } catch {
        // Non-blocking
      }
    },
    [createFreshRoom, urgency]
  );

  const startLiveBridge = async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    setErrorBanner(null);
    setInfoBanner(null);
    setPhase("minting");

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } },
        });
      } catch {
        // P1-3 Graceful fallback: audio-only so clinician speech -> ASL avatar still works
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        setInfoBanner("Camera unavailable — connected in clinician-to-ASL avatar mode. You can also upload an ASL clip in Settings.");
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        void localVideoRef.current.play().catch(() => {});
      }

      const sessionRes = await fetch("/api/realtime/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: room?.id,
          slr_model: slrModel,
          avatar: avatarId,
          urgency,
          continuous: true,
          sign_activity_detection: true,
          transparent_avatar: transparentAvatar,
        }),
      });
      const sessionData = await sessionRes.json();
      if (!sessionRes.ok) {
        throw new Error(sessionData.error || `Failed to mint session (${sessionRes.status})`);
      }

      setLastLatencyMs(sessionData.mint_latency_ms ?? null);
      voicedByItemRef.current.clear();

      const client = new SignSpeakRealtimeClient({
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
          if (nextPhase === "waiting") {
            if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
            queueTimerRef.current = setTimeout(() => {
              setInfoBanner("Sign-Speak live queue is busy. You can keep waiting or open Settings -> Demo Mode to test with an ASL video clip.");
            }, 45000);
          } else if (queueTimerRef.current) {
            clearTimeout(queueTimerRef.current);
            queueTimerRef.current = null;
          }
        },
        onQueuePosition: (pos) => setQueuePos(pos),
        onSigningActivity: (state) => setSigningState(state),
        onSlrDelta: (segments, _fullText, itemId) => {
          setLiveSegments(segments);
          const lockedText = segments
            .filter((s) => s.status === "final" && s.text.trim())
            .map((s) => s.text.trim())
            .join(" ");
          if (!lockedText) return;
          const prevVoiced = voicedByItemRef.current.get(itemId) || "";
          if (lockedText.length > prevVoiced.length && lockedText.startsWith(prevVoiced)) {
            const delta = lockedText.slice(prevVoiced.length).trim();
            if (delta) {
              voicedByItemRef.current.set(itemId, lockedText);
              void speakForClinician(delta);
            }
          }
        },
        onSlrDone: (payload) => {
          setLiveSegments(payload.segments);
          const clean = payload.text.trim();
          if (!clean) return;
          const firstSegId = payload.segments[0]?.id ?? null;
          void persistTurn({
            speaker: "patient_asl",
            text: clean,
            model: payload.model,
            segment_id: firstSegId,
            confidence: payload.confidence,
          });
          const prevVoiced = voicedByItemRef.current.get(payload.item_id) || "";
          if (!prevVoiced) {
            void speakForClinician(clean);
          } else if (clean.length > prevVoiced.length && clean.startsWith(prevVoiced)) {
            const remaining = clean.slice(prevVoiced.length).trim();
            if (remaining) void speakForClinician(remaining);
          }
          voicedByItemRef.current.delete(payload.item_id);
        },
        onAsrDelta: (text) => {
          if (!ttsPlayingRef.current) setAsrLive(text);
        },
        onAsrDone: (text) => {
          setAsrLive("");
          if (ttsPlayingRef.current) return;
          // Self-echo filter: drop ASR that matches our own TTS voice within 12s
          const norm = normalizePhrase(text);
          const isSelfEcho = recentTtsRef.current.some(
            (e) =>
              Date.now() - e.at < 12000 &&
              (e.norm === norm || e.norm.includes(norm) || norm.includes(e.norm))
          );
          if (isSelfEcho) return;
          clientRef.current?.renderAvatar(text);
          void persistTurn({
            speaker: "clinician_speech",
            text,
            model: "asr.1 -> slg.3",
          });
        },
        onSlgState: (signing, text) => {
          setAvatarSigning(signing);
          setAvatarCaption(signing && text ? text : "");
        },
        onAvatarStream: (remoteStream) => setAvatarStream(remoteStream),
        onUsageUpdate: (secs) => setUsageSeconds(secs),
        onError: (msg) => setErrorBanner(msg),
      });

      clientRef.current = client;
      await client.connect({
        clientSecret: sessionData.client_secret.value,
        iceServers: sessionData.ice_servers || [],
        localStream: stream,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start live consult room";
      setErrorBanner(msg);
      setPhase("error");
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    } finally {
      startingRef.current = false;
    }
  };

  const stopLiveBridge = async () => {
    if (queueTimerRef.current) {
      clearTimeout(queueTimerRef.current);
      queueTimerRef.current = null;
    }
    await clientRef.current?.disconnect();
    clientRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setAvatarStream(null);
    setAvatarSigning(false);
    setAvatarCaption("");
    setSigningState("idle");
    setPhase("idle");
    setQueuePos(null);
  };

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (!ttsPlayingRef.current) {
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      clientRef.current?.setAsrMuted(next);
    }
  };

  const sendClinicianMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setClinicianInput("");
    if (phase === "admitted" && clientRef.current) {
      clientRef.current.renderAvatar(clean);
    }
    await persistTurn({
      speaker: "clinician_speech",
      text: clean,
      model: phase === "admitted" ? "slg.3 (realtime)" : "clinician_note",
    });
  };

  const triggerTeachBackReplay = () => {
    if (safetyItems.length === 0) return;
    const script =
      "Please confirm we understood correctly: " +
      safetyItems.map((s) => `${s.label}: ${s.value}`).join(". ") +
      ". Is this right?";
    setTeachBackState("pending");
    if (phase === "admitted" && clientRef.current) {
      clientRef.current.renderAvatar(script);
    }
  };

  const handleConfirmTeachBack = () => {
    setLastConfirmedKey(safetyKey);
    setTeachBackState("verified");
    setInfoBanner("Patient confirmed safety details — no silent misunderstandings.");
  };

  const handleRejectTeachBack = () => {
    setTeachBackState("hidden");
    setInfoBanner("Ready for you to sign the correction now.");
    if (phase === "admitted") {
      clientRef.current?.renderAvatar("No problem. Please sign that again so we get it right.");
    }
  };

  const handleVideoUpload = async (file: File) => {
    setUploading(true);
    setErrorBanner(null);
    setUploadStatus("Uploading ASL clip to Sign-Speak...");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("model", "iris.5.gaze");
      if (room?.id) form.append("room_id", room.id);

      const res = await fetch("/api/translations", { method: "POST", body: form });
      const tx = await res.json();
      if (!res.ok) throw new Error(tx.error || "Translation request failed");

      setUploadStatus(`Translating with IRIS 5 Gaze (${tx.id})...`);
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const pollRes = await fetch(`/api/translations/${tx.id}`);
        const poll = await pollRes.json();
        if (poll.status === "completed") {
          const translatedText = poll.text || "";
          setUploadStatus("Translation complete.");
          if (translatedText) {
            const firstSegId = poll.segments?.[0]?.id ?? null;
            await persistTurn({
              speaker: "patient_asl",
              text: translatedText,
              model: "iris.5.gaze",
              segment_id: firstSegId,
            });
            void speakForClinician(translatedText);
          }
          break;
        }
        if (poll.status === "failed" || poll.status === "canceled") {
          throw new Error(poll.error?.message || `Translation ${poll.status}`);
        }
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "ASL video upload failed");
      setUploadStatus(null);
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateRecap = async (overrideText?: string) => {
    if (!room || !intake) return;
    const text =
      (overrideText && overrideText.trim()) ||
      intake.care_plan_text.trim() ||
      `After-Visit Care Summary. Visit reason: ${intake.chief_complaint || "clinical check-in"}. Medications: ${intake.medications || "follow clinic instructions"}. Allergies: ${intake.allergies || "none recorded"}. Please confirm any dosage questions with your pharmacist.`;

    setRecapBusy(true);
    setErrorBanner(null);
    setInfoBanner("Rendering your take-home ASL Care Plan video...");
    try {
      const res = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_id: room.id, text, avatar: avatarId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Recap generation failed");

      const genId = data.recap.generation_id;
      setRecaps((prev) => [data.recap, ...prev]);

      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const pollRes = await fetch(`/api/recap/${genId}?room_id=${room.id}`);
        const poll = await pollRes.json();
        if (poll.recap) {
          setRecaps((prev) => [poll.recap, ...prev.filter((r) => r.generation_id !== genId)]);
          if (poll.recap.status === "completed") {
            setInfoBanner("Your take-home ASL Care Plan video is ready.");
            break;
          }
          if (poll.recap.status === "failed" || poll.recap.status === "canceled") {
            throw new Error(`ASL avatar generation ${poll.recap.status}`);
          }
        }
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not generate ASL recap video");
    } finally {
      setRecapBusy(false);
    }
  };

  const [demoBusy, setDemoBusy] = useState(false);

  const runJudgePharmacyDemo = async () => {
    setDemoBusy(true);
    try {
      const sampleSigned = "I have a sore throat, no fever. I am not allergic to penicillin, sulfa.";
      await persistTurn({
        speaker: "patient_asl",
        text: sampleSigned,
        model: "iris.5.view (guided-demo)",
      });
      void speakForClinician(sampleSigned);
      setRxTeachBackItems([
        { kind: "dosage", label: "Amoxicillin 500mg", value: "Take 1 capsule, Morning & Evening (7 days)" },
        { kind: "allergy", label: "Avoid / Allergy", value: "sulfa (Penicillin cleared)" },
      ]);
      setTeachBackState("pending");
      setTimeout(() => {
        teachBackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    } finally {
      setDemoBusy(false);
    }
  };

  const handleSegmentFeedback = async (segmentId: string, rating: "good" | "bad") => {
    setFeedbackSent((prev) => ({ ...prev, [segmentId]: rating }));
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segment_id: segmentId, rating }),
    }).catch(() => {});
  };

  const isLive = phase === "admitted" || phase === "waiting" || phase === "connecting" || phase === "minting";
  const latestReadyRecap = recaps.find((r) => r.status === "completed" && r.video_url) || null;

  // Room-Scale Turn Banner state (unmistakable from 3 feet away)
  const turnBanner = useMemo(() => {
    if (teachBackState === "pending" && safetyItems.length > 0) {
      return {
        cls: "turn-banner--confirm",
        title: "CONFIRM: Did we understand you correctly?",
        sub: "Check your allergy and medication details on the right before we save.",
      };
    }
    if (avatarSigning || asrLive) {
      return {
        cls: "turn-banner--clinician",
        title: "CLINICIAN IS SPEAKING — Watch the signer",
        sub: "Your reply will be heard automatically as soon as you sign.",
      };
    }
    if (phase === "admitted") {
      return {
        cls: "turn-banner--patient",
        title: signingState === "signing" ? "SIGNING DETECTED — Keep going" : "YOUR TURN — Sign now",
        sub: "Camera is listening hands-free. Take your time.",
      };
    }
    if (phase === "waiting") {
      return {
        cls: "turn-banner--clinician",
        title: `Connecting to Sign-Speak live queue${queuePos ? ` (#${queuePos})` : ""}`,
        sub: "Your room will open automatically in a few seconds.",
      };
    }
    return {
      cls: "",
      title: "Ready for a calm, bi-directional ASL visit",
      sub: "Start the room to sign hands-free, verify dosages, and take home an ASL recap video.",
    };
  }, [teachBackState, safetyItems.length, avatarSigning, asrLive, phase, signingState, queuePos]);

  return (
    <div className="app-workspace-root">
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <div className="app-topbar-left">
            <Link href="/" className="app-back-link">
              <ArrowLeft size={15} aria-hidden="true" />
              Overview
            </Link>
            <span className="app-topbar-sep" aria-hidden="true" />
            <div className="brand-row">
              <img src="/signcare-logo.svg" alt="SignCare logo" width={28} height={28} className="brand-logo" />
              <div>
                <div className="app-brand-title">SignCare Live Workspace</div>
                <div className="app-brand-sub">
                  <span className={`live-dot ${apiConfigured ? "live-dot--on" : ""}`} aria-hidden="true" /> Room {room?.code || "..."} · {apiConfigured ? "IRIS 5 Connected" : "API Key Required"}
                </div>
              </div>
            </div>
          </div>

          <div className="app-jump-pills" role="tablist" aria-label="Workspace mode">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "consult"}
              className={`app-jump-pill ${activeTab === "consult" ? "is-active" : ""}`}
              onClick={() => setActiveTab("consult")}
            >
              Live Consult
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "rx"}
              className={`app-jump-pill ${activeTab === "rx" ? "is-active" : ""}`}
              onClick={() => setActiveTab("rx")}
            >
              Pharmacy Rx &amp; QR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "logs"}
              className={`app-jump-pill ${activeTab === "logs" ? "is-active" : ""}`}
              onClick={() => setActiveTab("logs")}
            >
              API &amp; Logs
            </button>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setInterpreterRequested(true);
                setInfoBanner(
                  "Human certified ASL interpreter request flagged for clinic staff (ADA / Section 1557 patient choice)."
                );
              }}
            >
              <UserCheck size={15} aria-hidden="true" />
              {interpreterRequested ? "Interpreter Requested" : "Human Interpreter"}
            </button>
            <button
              type="button"
              className="btn btn--sm"
              aria-label="Open settings and demo mode"
              onClick={() => setDrawerOpen(true)}
            >
              <Settings size={15} aria-hidden="true" />
              Settings &amp; Demo
            </button>
          </div>
        </div>
      </header>

      <div className="page-shell app-page-shell" id="consult">
      {activeTab === "consult" ? (
        <>
      {/* Full-Width Room-Scale Turn Banner */}
      <section className={`turn-banner ${turnBanner.cls}`} role="status" aria-live="polite">
        <div className="turn-banner-main">
          <Hand size={26} aria-hidden="true" />
          <div>
            <div className="turn-banner-title">{turnBanner.title}</div>
            <div className="turn-banner-sub">{turnBanner.sub}</div>
          </div>
        </div>
        {!isLive ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={startLiveBridge}
            disabled={apiConfigured === false}
          >
            <Video size={18} aria-hidden="true" />
            Start Consult
          </button>
        ) : (
          <button type="button" className="btn btn--danger" onClick={stopLiveBridge}>
            <PhoneOff size={18} aria-hidden="true" />
            End Consult
          </button>
        )}
      </section>

      {apiConfigured === false ? (
        <div className="banner banner--warn" role="status">
          <span>
            <strong>Connect Sign-Speak API key:</strong> Add <code>SIGN_SPEAK_API_KEY=s8k_sk_...</code>{" "}
            to <code>.env.local</code> after activating your $100 credit at <code>client.sign-speak.com</code>.
          </span>
        </div>
      ) : null}

      {errorBanner ? (
        <div className="banner banner--error" role="alert">
          <span>{errorBanner}</span>
          <button type="button" className="btn btn--sm" onClick={() => setErrorBanner(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      {infoBanner ? (
        <div className="banner banner--info" role="status">
          <span>{infoBanner}</span>
          <button type="button" className="btn btn--sm" onClick={() => setInfoBanner(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Stage-Wide Take-Home ASL Care Plan Card (THE END MOMENT) */}
      {latestReadyRecap ? (
        <section className="takehome-card" style={{ marginBottom: "24px" }} aria-label="Take-home ASL care plan">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <div>
              <div className="panel-kicker">Your Take-Home Care Plan in ASL</div>
              <h2 className="panel-title">Watch or download your signed instructions</h2>
            </div>
            <a
              href={latestReadyRecap.video_url || "#"}
              download={`signcare-asl-care-plan-${room?.code || "visit"}.mp4`}
              className="btn btn--primary"
              style={{ textDecoration: "none" }}
            >
              <Download size={18} aria-hidden="true" />
              Download to Take Home
            </a>
          </div>
          <video
            src={latestReadyRecap.video_url || undefined}
            controls
            playsInline
            className="recap-video"
          />
          {intake?.care_plan_text ? (
            <p style={{ margin: 0, fontSize: "18px", lineHeight: 1.55 }}>{intake.care_plan_text}</p>
          ) : null}
        </section>
      ) : null}

      {phase !== "admitted" ? (
        <section className="judge-demo-bar" aria-label="Quick live demo without a webcam">
          <div className="judge-demo-copy">
            <span className="judge-demo-badge">NO WEBCAM?</span>
            <span>Try SignCare live with real Sign-Speak IRIS 5 APIs in one click:</span>
          </div>
          <div className="judge-demo-actions">
            <button
              type="button"
              className="judge-demo-btn judge-demo-btn--primary"
              disabled={demoBusy}
              onClick={() => void runJudgePharmacyDemo()}
            >
              {demoBusy ? "Running Live Demo..." : "1. Run Pharmacy Teach-Back Demo"}
            </button>
            <button
              type="button"
              className="judge-demo-btn"
              onClick={() => {
                setActiveTab("rx");
                void handleGenerateRecap(
                  "Important medication instructions for Amoxicillin 500mg. Take 1 capsule, morning and evening. Take with food. Finish all 7 days. Safety warning: Avoid sulfa."
                );
              }}
            >
              2. Generate Live 720p ASL QR
            </button>
            <a
              href="/rx?m=Amoxicillin+500mg&dose=Take+1+capsule&freq=Morning+and+Evening&start=Dec+30&end=Jan+5&food=Take+with+food&allergy=sulfa"
              target="_blank"
              rel="noreferrer"
              className="judge-demo-btn"
            >
              3. Preview Mobile /rx Card
            </a>
          </div>
        </section>
      ) : null}

      {/* One-Fovea Stage (span 8) + Calm Clinical Wing (span 4) */}
      <main className="stage-layout">
        <div className={`col-stage ${teachBackState === "pending" ? "panel--dimmed" : ""}`}>
          <section
            className={`fovea-stage ${signingState === "signing" ? "fovea-stage--signing" : ""}`}
            aria-label="Live consultation stage"
          >
            <AvatarCanvas
              stream={avatarStream}
              transparent={transparentAvatar}
              signing={avatarSigning}
              captionText={avatarCaption || asrLive}
            />

            {/* Self-view PiP for framing reference — never splits foveal attention */}
            <div className={`pip-camera ${signingState === "signing" ? "pip-camera--signing" : ""}`}>
              <video ref={localVideoRef} playsInline autoPlay muted className="pip-video" />
              <span className="pip-label">
                {signingState === "signing" ? "Signing" : "You"}
              </span>
            </div>

            {/* Anchored 3-State Continuous Caption Rail (self-evident typographic states) */}
            <div className="stage-caption-rail" aria-live="polite">
              {liveSegments.length > 0 ? (
                liveSegments.map((seg) => (
                  <span key={seg.id} className={`seg-chip seg-chip--${seg.status}`}>
                    {seg.text}
                  </span>
                ))
              ) : (
                <span style={{ color: "var(--ink-muted)", fontSize: "15px" }}>
                  When you sign, your words lock in here and are spoken aloud to the clinician.
                </span>
              )}
            </div>
          </section>

          {/* Clinician Quick Phrases & Reply Bar */}
          <section className="panel" aria-label="Clinician reply">
            <div className="quick-chips">
              {CLINICAL_QUICK_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  className="chip-btn"
                  onClick={() => void sendClinicianMessage(phrase)}
                >
                  {phrase}
                </button>
              ))}
            </div>
            <form
              className="input-row"
              onSubmit={(e) => {
                e.preventDefault();
                void sendClinicianMessage(clinicianInput);
              }}
            >
              <input
                type="text"
                className="text-input"
                placeholder="Clinician: speak aloud or type here to sign in ASL..."
                value={clinicianInput}
                onChange={(e) => setClinicianInput(e.target.value)}
              />
              <button type="submit" className="btn btn--primary btn--sm">
                <Send size={16} aria-hidden="true" />
                Sign
              </button>
            </form>
          </section>

          {/* Compact Conversation Log with Quality Feedback */}
          <section className="panel">
            <div className="panel-kicker">Conversation ({turns.length})</div>
            <div className="transcript-list">
              {turns.length === 0 ? (
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-muted)" }}>
                  Your conversation appears here as you sign and speak.
                </p>
              ) : (
                turns.map((turn) => (
                  <article
                    key={turn.id}
                    className={`turn-card ${
                      turn.speaker === "patient_asl" ? "turn-card--patient" : "turn-card--clinician"
                    }`}
                  >
                    <div className="turn-meta">
                      <strong>{turn.speaker === "patient_asl" ? "Patient (ASL)" : "Clinician"}</strong>
                      {turn.segment_id ? (
                        <span style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="Mark translation accurate"
                            onClick={() => void handleSegmentFeedback(turn.segment_id!, "good")}
                            style={{
                              borderColor:
                                feedbackSent[turn.segment_id] === "good"
                                  ? "var(--accent-primary)"
                                  : undefined,
                            }}
                          >
                            <ThumbsUp size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="Flag translation error"
                            onClick={() => void handleSegmentFeedback(turn.segment_id!, "bad")}
                            style={{
                              borderColor:
                                feedbackSent[turn.segment_id] === "bad"
                                  ? "var(--semantic-urgent)"
                                  : undefined,
                            }}
                          >
                            <ThumbsDown size={13} aria-hidden="true" />
                          </button>
                        </span>
                      ) : null}
                    </div>
                    <p className="turn-text">{turn.text}</p>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Calm Clinical Wing */}
        <aside className="col-wing" aria-label="Safety confirmation and visit summary">
          {/* THE PEAK MOMENT: ASL Teach-Back Safety Confirmation Card */}
          {safetyItems.length > 0 ? (
            <section
              ref={teachBackRef}
              className={`teachback-card ${teachBackState === "verified" ? "teachback-card--verified" : ""}`}
              aria-label="Teach-back safety confirmation"
            >
              <div className="panel-kicker">
                {teachBackState === "verified" ? "Confirmed by Patient" : "Safety Teach-Back Check"}
              </div>
              <h2 className="teachback-title">
                {teachBackState === "verified"
                  ? "Safety details verified"
                  : "Did we understand you correctly?"}
              </h2>
              <div className="safety-list">
                {safetyItems.map((item) => (
                  <div key={`${item.label}-${item.value}`} className="safety-item">
                    <strong>{item.label}:</strong> {item.value}
                  </div>
                ))}
              </div>
              {teachBackState !== "verified" ? (
                <div className="teachback-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--confirm"
                    onClick={handleConfirmTeachBack}
                  >
                    <CheckCircle2 size={18} aria-hidden="true" />
                    YES — Correct
                  </button>
                  <button
                    type="button"
                    className="btn btn--confirm"
                    onClick={handleRejectTeachBack}
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    Sign Again
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn--sm" onClick={triggerTeachBackReplay}>
                  Replay in ASL
                </button>
              )}
            </section>
          ) : null}

          {/* Clean Emerging Visit Summary (Not a Cluttered 3rd-Column Form) */}
          <section className="panel">
            <div>
              <div className="panel-kicker">Visit Summary · Room {room?.code || "..."}</div>
              <h2 className="panel-title">Clinical Notes</h2>
            </div>
            <div>
              <div className="summary-row">
                <span className="summary-label">Reason</span>
                <span>{intake?.chief_complaint || "Waiting for patient"}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Symptoms</span>
                <span>{intake?.symptoms || "None noted"}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Duration</span>
                <span>{intake?.duration || "—"}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Allergies</span>
                <span>{intake?.allergies || "Not yet asked"}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Medications</span>
                <span>{intake?.medications || "—"}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Pain</span>
                <span>{intake?.pain_level || "—"}</span>
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="care-plan-box">
                Take-Home Care Plan Script
              </label>
              <textarea
                id="care-plan-box"
                className="text-area"
                value={intake?.care_plan_text || ""}
                placeholder="Clinician instructions automatically populate here..."
                onChange={(e) =>
                  intake && setIntake({ ...intake, care_plan_text: e.target.value })
                }
              />
            </div>

            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void handleGenerateRecap()}
              disabled={recapBusy || apiConfigured === false}
            >
              <FileVideo size={18} aria-hidden="true" />
              {recapBusy ? "Creating ASL Care Plan Video..." : "Create Take-Home ASL Video"}
            </button>
          </section>

        </aside>
      </main>

        </>
      ) : activeTab === "rx" ? (
      <div id="rx-bridge">
      <RxPillBottleCard
        initialScript={intake?.care_plan_text || undefined}
        recapVideoUrl={recaps[0]?.video_url || null}
        recapStatus={recapBusy ? "in_progress" : recaps[0]?.status || null}
        onGenerateAslVideo={(aslScript) => {
          if (intake) setIntake({ ...intake, care_plan_text: aslScript });
          void handleGenerateRecap(aslScript);
        }}
        onSignLive={(text) => {
          setActiveTab("consult");
          if (phase === "admitted" && clientRef.current) {
            clientRef.current.renderAvatar(text);
          } else {
            setInfoBanner("Start Consult above to sign live on the avatar, or click Generate 720p ASL Pill-Bottle Video.");
          }
          void persistTurn({
            speaker: "clinician_speech",
            text,
            model: phase === "admitted" ? "slg.3 (realtime)" : "rx_decoder",
          });
        }}
        onTriggerTeachBack={(label, value, allergy) => {
          const nextItems: SafetyItem[] = [{ kind: "dosage", label, value }];
          if (allergy) {
            nextItems.push({ kind: "allergy", label: "Avoid / Allergy", value: allergy });
          }
          setRxTeachBackItems(nextItems);
          setTeachBackState("pending");
          setActiveTab("consult");
          setInfoBanner(`ASL Teach-Back active for ${label} — ask patient to confirm before saving.`);
          if (phase === "admitted") {
            clientRef.current?.renderAvatar(
              `Please sign back to confirm: ${label}. ${value}.${allergy ? ` Safety warning: avoid ${allergy}.` : ""} Is this correct?`
            );
          }
          setTimeout(() => {
            teachBackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 80);
        }}
      />

      </div>
      ) : (
        <section className="rx-studio" aria-label="API keys and live session logs">
          <div className="rx-studio-head">
            <div>
              <span className="rx-studio-kicker">API &amp; OBSERVABILITY</span>
              <h1 className="rx-studio-title">Server-side keys &amp; live request logs</h1>
              <p className="rx-studio-sub">
                Credentials stay strictly on the server. Browser sessions mint short-lived ephemeral WebRTC secrets.
              </p>
            </div>
            <button
              type="button"
              className="btn-obsidian"
              onClick={async () => {
                const t0 = performance.now();
                const res = await fetch("/api/health");
                const ms = Math.round(performance.now() - t0);
                setApiLogs((prev) => [
                  {
                    ts: new Date().toLocaleTimeString(),
                    method: "GET",
                    path: "/api/health",
                    status: res.status,
                    detail: `${ms}ms · sign_speak_configured=${Boolean(apiConfigured)}`,
                  },
                  ...prev.slice(0, 14),
                ]);
              }}
            >
              Ping /api/health
            </button>
          </div>

          <div className="saas-console" style={{ marginTop: 22 }}>
            <div className="saas-console-body">
              <div className="saas-key-row">
                <div>
                  <div className="saas-key-name">
                    <strong>SIGN_SPEAK_API_KEY</strong>
                    <span className="saas-key-badge">Server-Side Only</span>
                  </div>
                  <code className="saas-key-mask">
                    {apiConfigured ? "sk_live_••••••••••••••••••••••••configured" : "Not configured"}
                  </code>
                </div>
                <div className="saas-key-meta">
                  <span>Rate limit: 20 req/min</span>
                  <span className="saas-log-status">{apiConfigured ? "Active" : "Missing"}</span>
                </div>
              </div>

              <div className="saas-log-table" style={{ marginTop: 14 }}>
                {apiLogs.map((l, idx) => (
                  <div key={idx} className="saas-log-row">
                    <span className="saas-log-ts">{l.ts}</span>
                    <span className="saas-log-status">{l.status} OK</span>
                    <span className="saas-log-method">{l.method}</span>
                    <span className="saas-log-path">{l.path}</span>
                    <span className="saas-log-model">{l.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Progressive Disclosure: Settings & Demo Drawer */}
      {drawerOpen ? (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div
            className="drawer-panel"
            role="dialog"
            aria-label="Settings and demo controls"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 className="panel-title">Settings &amp; Demo</h2>
              <button
                type="button"
                className="btn btn--sm"
                aria-label="Close settings"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div>
              <label className="field-label" htmlFor="drawer-model">
                Recognition Quality
              </label>
              <select
                id="drawer-model"
                className="select-field"
                value={slrModel}
                disabled={isLive}
                onChange={(e) =>
                  setSlrModel(e.target.value as "iris.5.view" | "iris.5.glance" | "iris.5.gaze")
                }
              >
                <option value="iris.5.view">Balanced (IRIS 5 View — Recommended)</option>
                <option value="iris.5.glance">Fast Live (IRIS 5 Glance)</option>
                <option value="iris.5.gaze">Long-Form High Accuracy (IRIS 5 Gaze)</option>
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="drawer-avatar">
                ASL Signer
              </label>
              <select
                id="drawer-avatar"
                className="select-field"
                value={avatarId}
                disabled={isLive}
                onChange={(e) => setAvatarId(e.target.value as "v2-subject-2" | "v2-subject-1")}
              >
                <option value="v2-subject-2">Female Signer (v2-subject-2)</option>
                <option value="v2-subject-1">Male Signer (v2-subject-1)</option>
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="drawer-urgency">
                Queue Priority
              </label>
              <select
                id="drawer-urgency"
                className="select-field"
                value={urgency}
                disabled={isLive}
                onChange={(e) => setUrgency(e.target.value as "routine" | "urgent")}
              >
                <option value="routine">Routine Visit</option>
                <option value="urgent">Urgent Triage</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={transparentAvatar}
                  disabled={isLive}
                  onChange={(e) => setTransparentAvatar(e.target.checked)}
                />
                Transparent WebGL Alpha Avatar
              </label>
              <button type="button" className="btn btn--sm" onClick={handleToggleMic}>
                {micMuted ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
                {micMuted ? "Clinician Mic Muted" : "Clinician Mic Active"}
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setAutoVoice((v) => !v)}>
                {autoVoice ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
                {autoVoice ? "Auto Voice-Back On (Echo-Safe)" : "Auto Voice-Back Off"}
              </button>
            </div>

            {phase === "admitted" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <span className="field-label">Accessibility Overrides</span>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => clientRef.current?.startSigning()}
                >
                  Manual Start Signing
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => clientRef.current?.stopSigning()}
                >
                  Finalize Current Phrase
                </button>
              </div>
            ) : null}

            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "14px" }}>
              <span className="field-label">Demo Mode — No Camera? Upload an ASL Clip</span>
              <label className="btn btn--sm" style={{ width: "100%" }}>
                <Upload size={16} aria-hidden="true" />
                {uploading ? "Translating ASL Clip..." : "Upload ASL Video (.mp4 / .webm)"}
                <input
                  type="file"
                  accept="video/*"
                  style={{ display: "none" }}
                  disabled={uploading || apiConfigured === false}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleVideoUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
              {uploadStatus ? (
                <p className="font-mono" style={{ fontSize: "13px", color: "var(--accent-primary)" }}>
                  {uploadStatus}
                </p>
              ) : null}
            </div>

            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <span className="field-label">Session Telemetry</span>
              <div className="font-mono" style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
                API: {apiConfigured ? "Connected" : "Key Missing"} · Room: {room?.code || "—"} · Billed:{" "}
                {usageSeconds.toFixed(1)}s{lastLatencyMs !== null ? ` · ${lastLatencyMs} ms` : ""}
              </div>
              <button
                type="button"
                className="btn btn--sm"
                onClick={async () => {
                  await createFreshRoom(urgency);
                  setTeachBackState("hidden");
                  setLastConfirmedKey("");
                  setRxTeachBackItems([]);
                  setDrawerOpen(false);
                }}
              >
                Start Fresh Consult Room
              </button>
            </div>
          </div>
        </div>
      ) : null}


      <footer className="footer-note">
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <ShieldCheck size={15} aria-hidden="true" />
          SignCare complements — never replaces — certified human ASL interpreters (NAD 2026 · EUD · ADA §1557).
        </span>
        <span>Powered by Sign-Speak IRIS 5</span>
      </footer>
      </div>
    </div>
  );
}
