import type { Metadata } from "next";
import { SignCareWorkspace } from "@/components/SignCareWorkspace";

export const metadata: Metadata = {
  title: "SignCare Live Room — Bi-Directional ASL Consult & Rx Bridge",
  description:
    "Live Sign-Speak IRIS 5 bi-directional ASL consultation room, explicit ASL Teach-Back confirmation, and printable 720p pill-bottle QR sticker generator.",
};

export default function AppWorkspacePage() {
  return <SignCareWorkspace />;
}
