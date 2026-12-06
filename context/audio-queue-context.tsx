import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioStatus,
} from "expo-audio";
import { Platform } from "react-native";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import { VERSE_SEQUENCES } from "@/constants/verse-sequences";
import { getAudioFile } from "@/data/verses/verse-audio";
import {
  buildPlayableQueue,
  getNextQueueIndex,
  getPreviousQueueIndex,
  parseAudioQueuePosition,
  serializeAudioQueuePosition,
  type AudioQueuePosition,
} from "@/lib/audio-queue";

export type AudioSpeed = 0.75 | 1 | 1.25;

type AudioQueueContextValue = {
  chapterId: number | null;
  currentVerseId: string | null;
  playing: boolean;
  progressMs: number;
  durationMs: number;
  speed: AudioSpeed;
  error: boolean;
  /** Last position from a previous session, for the chapter resume CTA. */
  resumePosition: AudioQueuePosition | null;
  playChapter: (chapterId: number, startVerseId?: string | null) => void;
  /** Play one verse without advancing to the rest of the chapter. */
  playVerse: (verseId: string) => void;
  /** Load a verse into the dock without starting playback. */
  prepareVerse: (verseId: string) => void;
  resumeQueue: () => void;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  stop: () => void;
  seekTo: (ms: number) => void;
  setSpeed: (speed: AudioSpeed) => void;
  retry: () => void;
};

const AudioQueueContext = createContext<AudioQueueContextValue | undefined>(
  undefined
);

function verseNumberFromId(verseId: string): string {
  return verseId.split("-").slice(1).join("-");
}

function chapterQueue(chapterId: number): string[] {
  return buildPlayableQueue(
    chapterId,
    VERSE_SEQUENCES[chapterId] ?? [],
    (verseNumber) => getAudioFile(String(chapterId), verseNumber) != null
  );
}

/**
 * One global recitation player for chapter listening.
 *
 * A single player instance survives verse changes (the source is replaced),
 * which keeps lock-screen controls alive and avoids the duplicate-player loop
 * the inline verse player documents. Opening a verse stops the queue so two
 * recitations can never overlap.
 */
export function AudioQueueProvider({ children }: { children: React.ReactNode }) {
  const [chapterId, setChapterId] = useState<number | null>(null);
  const [verseIds, setVerseIds] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [speed, setSpeedState] = useState<AudioSpeed>(1);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [resumePosition, setResumePosition] =
    useState<AudioQueuePosition | null>(null);

  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const playerChapterRef = useRef<number | null>(null);
  const statusSubRef = useRef<{ remove?: () => void } | null>(null);
  const autoplayRef = useRef(false);
  const indexRef = useRef(0);
  const queueRef = useRef<string[]>([]);
  const speedRef = useRef<AudioSpeed>(1);
  const finishHandledRef = useRef(false);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    queueRef.current = verseIds;
  }, [verseIds]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // Android had a crash converting interruptionMode in SDK 54; omit it
      // there and use the platform default. iOS keeps explicit playback focus.
      ...(Platform.OS === "ios"
        ? { interruptionMode: "doNotMix" as const }
        : {}),
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEYS.AUDIO_QUEUE_POSITION)
      .then((raw) => {
        const position = parseAudioQueuePosition(raw);
        if (mounted) setResumePosition(position);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const disposePlayer = useCallback(() => {
    const player = playerRef.current;
    playerRef.current = null;
    playerChapterRef.current = null;
    try {
      statusSubRef.current?.remove?.();
    } catch {}
    statusSubRef.current = null;
    if (!player) return;
    try {
      player.pause();
    } catch {}
    try {
      player.clearLockScreenControls();
    } catch {}
    try {
      player.remove();
    } catch {}
  }, []);

  const attachStatusListener = useCallback(
    (player: ReturnType<typeof createAudioPlayer>) => {
      try {
        statusSubRef.current?.remove?.();
      } catch {}
      statusSubRef.current = player.addListener(
        "playbackStatusUpdate",
        (status: AudioStatus) => {
          if (!status.isLoaded) return;
          setProgressMs(
            Math.max(0, Math.round((status.currentTime ?? 0) * 1000))
          );
          setDurationMs(
            Math.max(0, Math.round((status.duration ?? 0) * 1000))
          );
          setPlaying(!!status.playing);

          const reachedEnd =
            !!status.duration &&
            status.duration > 0 &&
            status.currentTime >= status.duration - 0.15;
          if (
            (status.didJustFinish || (reachedEnd && status.playing)) &&
            !finishHandledRef.current
          ) {
            finishHandledRef.current = true;
            const nextIndex = getNextQueueIndex(
              indexRef.current,
              queueRef.current.length
            );
            if (nextIndex != null) {
              autoplayRef.current = true;
              setIndex(nextIndex);
            } else {
              autoplayRef.current = false;
              setPlaying(false);
              try {
                player.pause();
                player.seekTo(0);
              } catch {}
              setProgressMs(0);
            }
          }
        }
      );
    },
    []
  );

  const currentVerseId = verseIds[index] ?? null;

  // Dispose only when the chapter itself changes or the provider unmounts.
  useEffect(() => {
    return () => {
      if (playerChapterRef.current === chapterId) disposePlayer();
    };
  }, [chapterId, disposePlayer]);

  useEffect(() => {
    if (!chapterId || !currentVerseId) return;
    let cancelled = false;
    const verseNumber = verseNumberFromId(currentVerseId);
    const audioModule = getAudioFile(String(chapterId), verseNumber)?.[0];

    if (!audioModule) {
      try {
        playerRef.current?.pause();
      } catch {}
      setError(true);
      setPlaying(false);
      return;
    }

    const setup = async () => {
      try {
        const asset = Asset.fromModule(audioModule);
        await asset.downloadAsync();
        if (cancelled) return;
        const uri = asset.localUri ?? asset.uri;
        if (!uri) throw new Error("Audio asset has no URI");

        let player = playerRef.current;
        if (!player || playerChapterRef.current !== chapterId) {
          if (player) disposePlayer();
          player = createAudioPlayer(uri, { updateInterval: 400 });
          playerRef.current = player;
          playerChapterRef.current = chapterId;
          attachStatusListener(player);
        } else {
          player.replace(uri);
        }

        finishHandledRef.current = false;
        setError(false);
        setProgressMs(0);
        setDurationMs(0);
        try {
          player.setPlaybackRate(speedRef.current);
        } catch {}

        try {
          player.setActiveForLockScreen(
            true,
            {
              title: `Chapter ${chapterId} · Verse ${verseNumber}`,
              artist: "Gita Jyoti",
              albumTitle: "Bhagavad Gita",
            },
            { showSeekForward: false, showSeekBackward: false }
          );
        } catch {
          // Lock-screen controls are optional; playback continues without them.
        }

        if (autoplayRef.current) {
          player.play();
          setPlaying(true);
        } else {
          setPlaying(false);
        }
      } catch {
        if (cancelled) return;
        try {
          playerRef.current?.pause();
        } catch {}
        setError(true);
        setPlaying(false);
      }
    };

    setup();

    return () => {
      cancelled = true;
    };
  }, [
    chapterId,
    currentVerseId,
    attempt,
    attachStatusListener,
    disposePlayer,
  ]);

  // Persist the position whenever the queue moves. This is what the chapter
  // page reads after a cold start to offer "Resume at 2.47".
  useEffect(() => {
    if (!chapterId || !currentVerseId) return;
    const position = { chapterId, verseId: currentVerseId };
    setResumePosition(position);
    AsyncStorage.setItem(
      STORAGE_KEYS.AUDIO_QUEUE_POSITION,
      serializeAudioQueuePosition(position)
    ).catch(() => {});
  }, [chapterId, currentVerseId]);

  const stop = useCallback(() => {
    autoplayRef.current = false;
    setPlaying(false);
    setChapterId(null);
    setVerseIds([]);
    setIndex(0);
    setProgressMs(0);
    setDurationMs(0);
    setError(false);
    setResumePosition(null);
    disposePlayer();
    AsyncStorage.removeItem(STORAGE_KEYS.AUDIO_QUEUE_POSITION).catch(() => {});
  }, [disposePlayer]);

  const playChapter = useCallback(
    (nextChapterId: number, startVerseId?: string | null) => {
      const queue = chapterQueue(nextChapterId);
      if (queue.length === 0) {
        stop();
        setError(true);
        return;
      }
      const startIndex = startVerseId
        ? Math.max(0, queue.indexOf(startVerseId))
        : 0;
      autoplayRef.current = true;
      setChapterId(nextChapterId);
      setVerseIds(queue);
      setIndex(startIndex);
      setPlaying(true);
      setError(false);
      // Force the source effect even when the same verse is tapped again.
      setAttempt((value) => value + 1);
    },
    [stop]
  );

  const playVerse = useCallback(
    (verseId: string) => {
      const [chapterPart, ...verseParts] = verseId.split("-");
      const verseChapter = Number(chapterPart);
      const verseNumber = verseParts.join("-");
      if (!Number.isInteger(verseChapter) || !verseNumber) return;
      const hasAudio =
        getAudioFile(String(verseChapter), verseNumber) != null;
      if (!hasAudio) {
        stop();
        setError(true);
        return;
      }
      autoplayRef.current = true;
      setChapterId(verseChapter);
      setVerseIds([verseId]);
      setIndex(0);
      setPlaying(true);
      setError(false);
      setAttempt((value) => value + 1);
    },
    [stop]
  );

  const prepareVerse = useCallback(
    (verseId: string) => {
      const [chapterPart, ...verseParts] = verseId.split("-");
      const verseChapter = Number(chapterPart);
      const verseNumber = verseParts.join("-");
      if (!Number.isInteger(verseChapter) || !verseNumber) return;
      if (getAudioFile(String(verseChapter), verseNumber) == null) {
        setError(true);
        return;
      }
      autoplayRef.current = false;
      setChapterId(verseChapter);
      setVerseIds([verseId]);
      setIndex(0);
      setPlaying(false);
      setError(false);
      setAttempt((value) => value + 1);
    },
    []
  );

  const resumeQueue = useCallback(() => {
    if (!resumePosition) return;
    playChapter(resumePosition.chapterId, resumePosition.verseId);
  }, [playChapter, resumePosition]);

  const pause = useCallback(() => {
    autoplayRef.current = false;
    try {
      playerRef.current?.pause();
    } catch {}
    setPlaying(false);
  }, []);

  const toggle = useCallback(() => {
    const player = playerRef.current;
    if (!player) {
      setAttempt((value) => value + 1);
      return;
    }
    if (playing) {
      pause();
    } else {
      autoplayRef.current = true;
      try {
        player.play();
        setPlaying(true);
      } catch {
        setError(true);
      }
    }
  }, [pause, playing]);

  const next = useCallback(() => {
    const nextIndex = getNextQueueIndex(
      indexRef.current,
      queueRef.current.length
    );
    if (nextIndex == null) {
      stop();
      return;
    }
    autoplayRef.current = true;
    setIndex(nextIndex);
  }, [stop]);

  const previous = useCallback(() => {
    const player = playerRef.current;
    if (indexRef.current === 0) {
      try {
        player?.seekTo(0);
      } catch {}
      setProgressMs(0);
      return;
    }
    autoplayRef.current = true;
    setIndex(getPreviousQueueIndex(indexRef.current));
  }, []);

  const seekTo = useCallback((ms: number) => {
    const player = playerRef.current;
    if (!player) return;
    player.seekTo(ms / 1000).catch(() => {});
    setProgressMs(ms);
  }, []);

  const setSpeed = useCallback((nextSpeed: AudioSpeed) => {
    setSpeedState(nextSpeed);
    speedRef.current = nextSpeed;
    try {
      playerRef.current?.setPlaybackRate(nextSpeed);
    } catch {}
  }, []);

  const retry = useCallback(() => {
    setError(false);
    setAttempt((value) => value + 1);
  }, []);

  const value: AudioQueueContextValue = {
    chapterId,
    currentVerseId,
    playing,
    progressMs,
    durationMs,
    speed,
    error,
    resumePosition,
    playChapter,
    playVerse,
    prepareVerse,
    resumeQueue,
    toggle,
    pause,
    next,
    previous,
    stop,
    seekTo,
    setSpeed,
    retry,
  };

  return React.createElement(
    AudioQueueContext.Provider,
    { value },
    children
  );
}

export function useAudioQueue(): AudioQueueContextValue {
  const context = useContext(AudioQueueContext);
  if (!context) {
    throw new Error("useAudioQueue must be used within AudioQueueProvider");
  }
  return context;
}
