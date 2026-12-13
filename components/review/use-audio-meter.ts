"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { useRememberedState } from "@/components/kit/remembered-state";

/** The two channel analysers the meter reads (left, right; mono plays in both). */
export type MeterTaps = { left: AnalyserNode; right: AnalyserNode };

type Graph = { context: AudioContext; taps: MeterTaps };

// A media element can feed Web Audio only once, so its graph lives as long as the element.
const graphs = new WeakMap<HTMLVideoElement, Graph>();

function isBool(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/**
 * Reloads the video in CORS mode, keeping its place and play state. Web Audio can only read a
 * cross-origin video's samples when it was fetched with CORS (Drive allows the Portal's own
 * domains); without it the browser would silence the audio entirely. Blob sources (hls.js) are
 * already same-origin. Resolves false if the CORS load fails, after putting the old load back.
 */
function reloadWithCors(video: HTMLVideoElement): Promise<boolean> {
  const src = video.currentSrc || video.src;
  if (video.crossOrigin === "anonymous" || !src || src.startsWith("blob:")) return Promise.resolve(true);
  const time = video.currentTime;
  const wasPlaying = !video.paused;
  const restore = () => {
    video.currentTime = time;
    if (wasPlaying) void video.play().catch(() => {});
  };
  return new Promise((resolve) => {
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    const onLoaded = () => {
      cleanup();
      restore();
      resolve(true);
    };
    const onError = () => {
      cleanup();
      video.removeAttribute("crossorigin");
      video.src = src;
      video.addEventListener("loadedmetadata", restore, { once: true });
      resolve(false);
    };
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
    video.crossOrigin = "anonymous";
    video.src = src;
  });
}

/** Exported for tests. */
export function buildGraph(video: HTMLVideoElement): Graph {
  const context = new AudioContext();
  try {
    // Up-mix to two channels first, so a mono file shows on both bars. A splitter itself only
    // takes "discrete" (anything else throws), so the gain node does the "speakers" up-mix.
    const stereo = new GainNode(context, { channelCount: 2, channelCountMode: "explicit", channelInterpretation: "speakers" });
    const splitter = new ChannelSplitterNode(context, { numberOfOutputs: 2 });
    stereo.connect(splitter);
    const tap = (channel: number) => {
      const analyser = new AnalyserNode(context, { fftSize: 2048, smoothingTimeConstant: 0 });
      splitter.connect(analyser, channel);
      return analyser;
    };
    const taps = { left: tap(0), right: tap(1) };
    // Last: once the element feeds Web Audio it can never feed another context.
    const source = context.createMediaElementSource(video);
    source.connect(context.destination);
    source.connect(stereo);
    // Playing after a pause can leave the context suspended (autoplay rules); keep it running.
    video.addEventListener("play", () => void context.resume());
    return { context, taps };
  } catch (error) {
    void context.close();
    throw error;
  }
}

/**
 * The review player's audio meter switch (remembered per browser) and its analysers. Turning it
 * on connects the current video to Web Audio; a new version's video connects when it loads.
 * `unavailable` is set when this video can't be measured (its host refuses CORS).
 */
export function useAudioMeter(videoRef: RefObject<HTMLVideoElement | null>, versionKey: string | null) {
  const [on, setOn] = useRememberedState<boolean>("review:audio-meter:v1", false, isBool);
  const [taps, setTaps] = useState<MeterTaps | null>(null);
  const [unavailableKey, setUnavailableKey] = useState<string | null>(null);
  const unavailable = versionKey !== null && unavailableKey === versionKey;

  useEffect(() => {
    const video = videoRef.current;
    if (!on || !video || !versionKey || unavailable) return;
    let cancelled = false;
    const connect = async () => {
      const existing = graphs.get(video);
      if (existing) {
        void existing.context.resume();
        setTaps(existing.taps);
        return;
      }
      if (!(await reloadWithCors(video))) {
        if (!cancelled) setUnavailableKey(versionKey);
        return;
      }
      if (cancelled) return;
      try {
        const graph = buildGraph(video);
        graphs.set(video, graph);
        void graph.context.resume();
        setTaps(graph.taps);
      } catch (error) {
        console.error("Audio meter: couldn't connect the video to Web Audio", error);
        setUnavailableKey(versionKey);
      }
    };
    // Wait for the player to give the new element its source.
    const onStart = () => void connect();
    if (video.currentSrc || video.src) void connect();
    else video.addEventListener("loadstart", onStart, { once: true });
    return () => {
      cancelled = true;
      video.removeEventListener("loadstart", onStart);
      setTaps(null);
    };
  }, [on, versionKey, unavailable, videoRef]);

  const toggle = useCallback(() => setOn((previous) => !previous), [setOn]);
  return { on, toggle, taps: on ? taps : null, unavailable };
}
