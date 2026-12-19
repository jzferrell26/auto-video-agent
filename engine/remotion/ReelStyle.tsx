import type { CSSProperties, FC } from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import type { WordCaption } from "./CaptionedShort";
import { assertValidProps } from "../pipeline/validate-props.mjs";
import { reelStyles } from "../reel-style.mjs";
import { SANS, SERIF } from "./fonts";

type Move = { frame: number; move: string; lines?: string[]; asset?: string };
export type ReelProps = {
  videoSrc: string;
  style: string;
  fps: number;
  durationInFrames: number;
  captions: WordCaption[];
  cues: Move[];
  accent?: string;
};

export const reelMetadata: CalculateMetadataFunction<ReelProps> = ({ props }) => {
  assertValidProps("ReelStyle", props);
  return { fps: props.fps, durationInFrames: props.durationInFrames };
};

const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;
const fill: CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };
const column: CSSProperties = {
  position: "absolute", left: 88, width: 860, lineHeight: 1.05, letterSpacing: "-0.035em",
};
const fit = (s: string, max: number, width = 830) => Math.min(max, width / Math.max(1, s.length * 0.7));
const lift = (p: number): CSSProperties => ({
  opacity: p, transform: `translateY(${(1 - p) * 52}px)`,
});

function Captions({ words, ms, highlight }: { words: WordCaption[]; ms: number; highlight?: string }) {
  const next = words.findIndex(word => word.startMs > ms);
  const active = (next < 0 ? words.length : next) - 1;
  if (active < 0 || words[active].endMs <= ms) return null;
  const start = active - active % 3;
  const page = words.slice(start, start + 3);
  const text = page.map(word => word.word).join(" ");
  return (
    <div style={{ ...column, top: 1410, textAlign: "center", fontSize: fit(text, 67, 764), letterSpacing: 0 }}>
      <div style={{
        display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere", padding: "20px 32px",
        background: "#081424ed", borderRadius: 24, lineHeight: 1.2,
      }}>
        {page.map((word, i) => (
          <span key={i} style={{ color: start + i === active ? highlight : undefined }}>
            {i > 0 ? " " : ""}{word.word}
          </span>
        ))}
      </div>
    </div>
  );
}

// Isolate the local clock so every insert starts at zero. The base track keeps playing.
function Insert({ cue, frames, framed }: { cue: Move; frames: number; framed: boolean }) {
  const asset = cue.asset!;
  const box: CSSProperties = framed ? {
    position: "absolute", top: 405, left: 90, width: 854, height: 700, overflow: "hidden",
    border: "18px solid #fffaf0", borderRadius: 26, transform: "rotate(-3deg)", boxShadow: "0 24px 68px #0007",
  } : { position: "absolute", inset: 0 };
  return (
    <div style={box}>
      <Sequence from={cue.frame} durationInFrames={frames}>
        {/\.(mp4|webm)$/i.test(asset)
          ? <OffthreadVideo src={staticFile(asset)} muted style={fill} />
          : <Img src={staticFile(asset)} style={fill} />}
      </Sequence>
    </div>
  );
}

type GraphicProps = {
  style: string;
  cue: Move;
  previous?: Move;
  accent: string;
  base: string;
  frames: number;
  fps: number;
};

function Graphic({ style, cue, previous, accent, base, frames, fps }: GraphicProps) {
  const elapsed = useCurrentFrame() - cue.frame;
  const progress = (elapsed + 1) / frames;
  const enter = ease((elapsed + 1) / Math.min(frames, fps * 0.3));
  const { move, lines = [] } = cue;
  const [first, second] = lines;
  if (cue.asset) return <Insert cue={cue} frames={frames} framed={move === "framed insert"} />;
  if (!lines.length) return null;

  if (move === "count") {
    return (
      <AbsoluteFill style={{ background: base, clipPath: `inset(0 0 ${(1 - enter) * 100}% 0)` }}>
        <div style={{ ...column, top: 450, textAlign: "center" }}>
          <div style={{ color: accent, fontSize: fit(first, 440), ...lift(enter) }}>{first}</div>
          <div style={{ fontSize: fit(second, 108), fontWeight: 400 }}>{second}</div>
        </div>
      </AbsoluteFill>
    );
  }

  if (move === "steps" || move === "next step" || move.startsWith("card ")) {
    const compare = style === "Pinboard";
    const rows = move === "next step" || move === "card two" ? [previous!.lines![0], first] : [first];
    return (
      <div style={{ ...column, top: compare ? 820 : 340, display: "grid", gap: 22 }}>
        {rows.map((line, index) => {
          const current = index === rows.length - 1;
          return (
            <div key={index} style={{
              display: "flex", alignItems: "center", gap: 36, padding: 42, borderRadius: compare ? 12 : 44,
              background: current ? accent : base, color: current ? "#101926" : "white",
              ...(current ? lift(enter) : {}), boxShadow: "0 12px 34px #07112444",
            }}>
              <span style={{ fontSize: 46, borderBottom: "4px solid currentColor" }}>
                {compare ? ["A", "B"][index] : "0" + (index + 1)}
              </span>
              <span style={{ fontSize: fit(line, 80, 650) }}>{line}</span>
            </div>
          );
        })}
      </div>
    );
  }

  if (move === "masks") {
    const phase = lines.length * elapsed / frames;
    const word = lines[Math.floor(phase)].toUpperCase();
    return (
      <AbsoluteFill style={{ background: base, justifyContent: "center", alignItems: "center" }}>
        <div style={{
          color: accent, fontSize: fit(word, 292), letterSpacing: "-0.055em",
          clipPath: `inset(0 ${100 * (1 - ease((phase % 1) * 3))}% 0 0)`,
        }}>{word}</div>
      </AbsoluteFill>
    );
  }

  if (style === "Journal") {
    const pill = move.startsWith("pill");
    return (
      <div style={{ ...column, top: pill ? 1120 : 194, textAlign: "center", ...lift(enter) }}>
        <div style={{ display: "inline-block", padding: "22px 48px", background: base, borderRadius: pill ? 99 : 20 }}>
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: fit(first, pill ? 82 : 116, 740) }}>{first}</div>
          {second && <div style={{
            fontFamily: SERIF, fontStyle: "italic", fontWeight: 600, color: accent, fontSize: fit(second, 138, 740),
          }}>{second}</div>}
        </div>
      </div>
    );
  }

  const panel = move === "instruction" || move === "closing stack";
  const note = style === "Field Notes";
  return (
    <AbsoluteFill style={{ background: panel ? base : "linear-gradient(#071023ad, transparent 55%)" }}>
      <div style={{ ...column, top: panel ? 520 : 215, textShadow: "0 5px 25px #09162a99" }}>
        <div style={{ height: 10, background: accent, width: 126 * enter, marginBottom: 32 }} />
        {lines.map((line, i) => {
          const lead = lines.length === 2 && i === 0 && !panel;
          const amount = ease((progress - 0.12 * i) * 4);
          return (
            <div key={i} style={{
              ...lift(amount), color: lead ? accent : "white", fontSize: fit(line, lead ? 73 : 152),
              fontFamily: note && !lead ? SERIF : SANS, fontWeight: note ? 600 : 700,
            }}>{line}</div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

export const ReelStyle: FC<ReelProps> = ({ style, videoSrc, fps, durationInFrames, captions, cues, accent }) => {
  const frame = useCurrentFrame();
  const preset = reelStyles.find(item => item.name === style)!;
  const color = accent ?? preset.colors[0];
  const next = cues.findIndex(cue => cue.frame > frame);
  const index = (next < 0 ? cues.length : next) - 1;
  const cue = cues[index];
  const stop = cues[index + 1]?.frame ?? durationInFrames;
  return (
    <AbsoluteFill style={{ background: preset.colors[1], color: "white", fontFamily: SANS, fontWeight: 700 }}>
      <OffthreadVideo src={staticFile(videoSrc)} style={fill} />
      {cue && <Graphic cue={cue} previous={cues[index - 1]} style={style} fps={fps}
        frames={stop - cue.frame} accent={color} base={preset.colors[1]} />}
      <Captions words={captions} ms={frame * 1000 / fps} highlight={style === "Spotlight" ? color : undefined} />
    </AbsoluteFill>
  );
};
