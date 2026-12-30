"use client";

import { useEffect, useRef } from "react";

interface AvatarCanvasProps {
  stream: MediaStream | null;
  transparent: boolean;
  signing: boolean;
  captionText?: string;
}

const VERT_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2((a_pos.x + 1.0) * 0.5, 1.0 - (a_pos.y + 1.0) * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  uniform sampler2D u_tex;
  varying vec2 v_uv;
  void main() {
    vec4 rgb = texture2D(u_tex, vec2(v_uv.x, v_uv.y * 0.5));
    float alpha = texture2D(u_tex, vec2(v_uv.x, v_uv.y * 0.5 + 0.5)).r;
    gl_FragColor = vec4(rgb.rgb, alpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * GPU-accelerated WebGL compositor for Sign-Speak's transparent stacked RGB+Alpha
 * WebRTC avatar track (top half = unmixed RGB, bottom half = grayscale alpha mask).
 * Uses requestVideoFrameCallback when available to avoid redundant off-cadence work.
 */
export function AvatarCanvas({ stream, transparent, signing, captionText }: AvatarCanvasProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (stream) {
      video.srcObject = stream;
      void video.play().catch(() => {});
    } else {
      video.srcObject = null;
    }
  }, [stream]);

  useEffect(() => {
    if (!transparent || !stream) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      powerPreference: "low-power",
    });

    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let active = true;
    let rafId = 0;
    let vfcId = 0;
    const vidWithVfc = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    const draw = () => {
      if (!active) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 1) {
        const w = video.videoWidth;
        const halfH = Math.floor(video.videoHeight / 2);
        if (canvas.width !== w || canvas.height !== halfH) {
          canvas.width = w;
          canvas.height = halfH;
          gl.viewport(0, 0, w, halfH);
        }
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      if (vidWithVfc.requestVideoFrameCallback) {
        vfcId = vidWithVfc.requestVideoFrameCallback(draw);
      } else {
        rafId = requestAnimationFrame(draw);
      }
    };

    if (vidWithVfc.requestVideoFrameCallback) {
      vfcId = vidWithVfc.requestVideoFrameCallback(draw);
    } else {
      rafId = requestAnimationFrame(draw);
    }

    return () => {
      active = false;
      if (vidWithVfc.cancelVideoFrameCallback && vfcId) {
        vidWithVfc.cancelVideoFrameCallback(vfcId);
      }
      if (rafId) cancelAnimationFrame(rafId);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [stream, transparent]);

  return (
    <div
      className={`avatar-stage ${signing ? "avatar-stage--active" : ""}`}
      aria-live="polite"
    >
      <video
        ref={videoRef}
        playsInline
        autoPlay
        muted
        className={transparent ? "avatar-video-hidden" : "avatar-video-visible"}
      />
      {transparent && stream ? (
        <canvas
          ref={canvasRef}
          className="avatar-canvas"
          aria-label="Live human-like ASL signing avatar"
        />
      ) : null}
      {!stream ? (
        <div className="avatar-empty">
          <div className="avatar-empty-mark" aria-hidden="true">ASL</div>
          <p className="avatar-empty-title">Ready for your consultation</p>
          <p className="avatar-empty-sub">
            Start the room to sign hands-free and see the clinician&apos;s replies signed live.
          </p>
        </div>
      ) : null}
      {captionText ? (
        <div className="avatar-caption-bar">
          <span className="status-dot status-dot--teal" aria-hidden="true" />
          <span>{captionText}</span>
        </div>
      ) : null}
    </div>
  );
}
