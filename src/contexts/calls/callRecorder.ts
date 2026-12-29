export interface CallRecorderPeerSnapshot {
  socketId: string;
  name: string;
  stream: MediaStream | null;
  micMuted: boolean;
  camOff: boolean;
  avatarMode: boolean;
  screenSharing: boolean;
  speaking: boolean;
}

export interface CallRecordingMediaSource {
  userName?: string | null;
  getLocalStream: () => MediaStream | null;
  getLocalScreenStream: () => MediaStream | null;
  getDisplayStream: () => MediaStream | null;
  getLocalMediaState: () => {
    micMuted: boolean;
    camOff: boolean;
    avatarMode: boolean;
    screenSharing: boolean;
  };
  getPeers: () => CallRecorderPeerSnapshot[];
}

export interface ComposedRecordingSession {
  stream: MediaStream;
  cleanup: () => void;
}

export function pickSupportedRecordingMimeType(): string {
  const preferredTypes = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  if (typeof MediaRecorder === "undefined") {
    return "";
  }
  return preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

/**
 * Builds the MediaStream for either:
 * - "call": offscreen 1280x720 canvas grid + mixed local/remote audio (Option 1 default)
 * - "fullscreen": pre-authorized display video + mixed call/display audio (isolated from WebRTC share)
 */
export function buildComposedRecordingStream(
  mode: "call" | "fullscreen",
  sources: CallRecordingMediaSource
): ComposedRecordingSession {
  const composeVideos = new Map<string, HTMLVideoElement>();
  let composeInterval: number | null = null;
  let audioCtx: AudioContext | null = null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  const audioDest = AudioCtx
    ? (() => {
        const ctx = new AudioCtx();
        audioCtx = ctx;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        return {
          ctx,
          dest: ctx.createMediaStreamDestination(),
          connected: new Set<string>(),
        };
      })()
    : null;

  const syncAudioTracks = () => {
    if (!audioDest) return;
    const attach = (key: string, stream: MediaStream | null) => {
      if (!stream || stream.getAudioTracks().length === 0) return;
      const trackId = `${key}:${stream.getAudioTracks()[0].id}`;
      if (audioDest.connected.has(trackId)) return;
      try {
        const src = audioDest.ctx.createMediaStreamSource(stream);
        src.connect(audioDest.dest);
        audioDest.connected.add(trackId);
      } catch {
        // Ignore unsupported or inactive stream
      }
    };

    attach("local", sources.getLocalStream());
    if (mode === "fullscreen") {
      attach("display", sources.getDisplayStream());
    }
    sources.getPeers().forEach((peer) => attach(peer.socketId, peer.stream));
  };

  syncAudioTracks();

  const cleanup = () => {
    if (composeInterval !== null) {
      window.clearInterval(composeInterval);
      composeInterval = null;
    }
    composeVideos.forEach((el) => {
      el.srcObject = null;
    });
    composeVideos.clear();
    if (audioCtx && audioCtx.state !== "closed") {
      audioCtx.close().catch(() => {});
    }
    audioCtx = null;
  };

  const displayStream = sources.getDisplayStream();
  if (mode === "fullscreen" && displayStream) {
    composeInterval = window.setInterval(syncAudioTracks, 1000);
    return {
      stream: new MediaStream([
        ...displayStream.getVideoTracks(),
        ...(audioDest ? audioDest.dest.stream.getAudioTracks() : displayStream.getAudioTracks()),
      ]),
      cleanup,
    };
  }

  // Option 1: compose call-only video + initials/avatar tiles onto an offscreen canvas
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx2d = canvas.getContext("2d");

  const ensureVideoEl = (key: string, stream: MediaStream | null): HTMLVideoElement | null => {
    if (
      !stream ||
      !stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled)
    ) {
      const old = composeVideos.get(key);
      if (old) {
        old.srcObject = null;
        composeVideos.delete(key);
      }
      return null;
    }

    let el = composeVideos.get(key);
    if (!el) {
      el = document.createElement("video");
      el.muted = true;
      el.playsInline = true;
      el.autoplay = true;
      composeVideos.set(key, el);
    }
    if (el.srcObject !== stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    }
    return el;
  };

  const drawFrame = () => {
    syncAudioTracks();
    if (!ctx2d) return;

    ctx2d.fillStyle = "#0b101b";
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);

    const localState = sources.getLocalMediaState();
    const localVideoStream =
      localState.screenSharing && sources.getLocalScreenStream()
        ? sources.getLocalScreenStream()
        : !localState.camOff && !localState.avatarMode
          ? sources.getLocalStream()
          : null;

    const tiles: {
      key: string;
      name: string;
      stream: MediaStream | null;
      muted: boolean;
      speaking: boolean;
    }[] = [
      {
        key: "__local__",
        name: sources.userName ? `${sources.userName} (Você)` : "Você",
        stream: localVideoStream,
        muted: localState.micMuted,
        speaking: false,
      },
      ...sources.getPeers().map((peer) => ({
        key: peer.socketId,
        name: peer.name,
        stream:
          peer.screenSharing || (!peer.camOff && !peer.avatarMode)
            ? peer.stream
            : null,
        muted: peer.micMuted,
        speaking: peer.speaking,
      })),
    ];

    const count = tiles.length;
    const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const pad = 16;
    const cellW = (canvas.width - pad * (cols + 1)) / cols;
    const cellH = (canvas.height - pad * (rows + 1)) / rows;

    tiles.forEach((tile, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * (cellW + pad);
      const y = pad + row * (cellH + pad);

      ctx2d.fillStyle = "#161f33";
      ctx2d.fillRect(x, y, cellW, cellH);

      const videoEl = ensureVideoEl(tile.key, tile.stream);
      if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        const vRatio = videoEl.videoWidth / videoEl.videoHeight;
        const cRatio = cellW / cellH;
        let dw = cellW;
        let dh = cellH;
        let dx = x;
        let dy = y;
        if (vRatio > cRatio) {
          dh = cellW / vRatio;
          dy = y + (cellH - dh) / 2;
        } else {
          dw = cellH * vRatio;
          dx = x + (cellW - dw) / 2;
        }
        ctx2d.drawImage(videoEl, dx, dy, dw, dh);
      } else {
        const radius = Math.min(cellW, cellH) * 0.2;
        const cx = x + cellW / 2;
        const cy = y + cellH / 2 - 8;
        ctx2d.fillStyle = tile.speaking ? "#10b981" : "#334155";
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.fillStyle = "#f8fafc";
        ctx2d.font = `bold ${Math.max(18, Math.round(radius * 0.72))}px sans-serif`;
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";
        const initials = tile.name
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("");
        ctx2d.fillText(initials || "?", cx, cy);
      }

      ctx2d.fillStyle = "rgba(0,0,0,0.55)";
      ctx2d.fillRect(x + 10, y + cellH - 36, Math.min(cellW - 20, 280), 26);
      ctx2d.fillStyle = "#ffffff";
      ctx2d.font = "600 14px sans-serif";
      ctx2d.textAlign = "left";
      ctx2d.textBaseline = "middle";
      ctx2d.fillText(tile.muted ? `🔇 ${tile.name}` : tile.name, x + 18, y + cellH - 23);
    });
  };

  drawFrame();
  composeInterval = window.setInterval(drawFrame, 100);
  const canvasStream = canvas.captureStream(15);

  return {
    stream: new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...(audioDest ? audioDest.dest.stream.getAudioTracks() : []),
    ]),
    cleanup,
  };
}
