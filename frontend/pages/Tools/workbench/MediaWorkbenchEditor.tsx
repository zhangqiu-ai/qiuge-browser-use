import { useEffect, useRef, useState } from "react";
import videojs from "video.js";
import WaveSurfer from "wavesurfer.js";
import "video.js/dist/video-js.css";

type MediaWorkbenchEditorProps = {
  previewUrl: string;
  sourcePath: string;
  mediaType: "audio" | "video";
  onExport: (input: {
    sourcePath: string;
    startSeconds?: number;
    endSeconds?: number;
    mute?: boolean;
    rotate?: 0 | 90 | 180 | 270;
  }) => Promise<void>;
  labels: {
    start: string;
    end: string;
    mute: string;
    rotate: string;
    export: string;
  };
};

export const MediaWorkbenchEditor = ({
  previewUrl,
  sourcePath,
  mediaType,
  onExport,
  labels,
}: MediaWorkbenchEditorProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);
  const waveSurferRef = useRef<WaveSurfer | null>(null);
  const [startSeconds, setStartSeconds] = useState(0);
  const [endSeconds, setEndSeconds] = useState(0);
  const [mute, setMute] = useState(false);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(0);

  useEffect(() => {
    if (mediaType !== "video" || !videoRef.current) return;
    const player = videojs(videoRef.current, {
      controls: true,
      fluid: true,
      preload: "metadata",
    });
    player.src({ src: previewUrl });
    playerRef.current = player;
    return () => {
      player.dispose();
      playerRef.current = null;
    };
  }, [mediaType, previewUrl]);

  useEffect(() => {
    if (mediaType !== "audio" || !waveRef.current) return;
    const waveSurfer = WaveSurfer.create({
      container: waveRef.current,
      url: previewUrl,
      height: 96,
      waveColor: "var(--border-default)",
      progressColor: "var(--accent)",
      cursorColor: "var(--accent)",
    });
    waveSurferRef.current = waveSurfer;
    return () => {
      waveSurfer.destroy();
      waveSurferRef.current = null;
    };
  }, [mediaType, previewUrl]);

  return (
    <div className="tools-workbench-editor tools-workbench-editor--media">
      <div className="tools-workbench-editor__media-stage">
        {mediaType === "video" ? (
          <video
            ref={videoRef}
            className="video-js tools-workbench-editor__video"
          />
        ) : (
          <>
            <div ref={waveRef} className="tools-workbench-editor__wave" />
            <audio
              ref={audioRef}
              className="tools-workbench-editor__audio"
              controls
              src={previewUrl}
            />
          </>
        )}
      </div>

      <div className="tools-workbench-editor__media-controls">
        <label>
          <span>{labels.start}</span>
          <input
            type="number"
            min={0}
            value={startSeconds}
            onChange={(event) =>
              setStartSeconds(Number(event.target.value) || 0)
            }
          />
        </label>
        <label>
          <span>{labels.end}</span>
          <input
            type="number"
            min={0}
            value={endSeconds}
            onChange={(event) => setEndSeconds(Number(event.target.value) || 0)}
          />
        </label>
        <label className="tools-workbench-editor__check">
          <input
            type="checkbox"
            checked={mute}
            onChange={(event) => setMute(event.target.checked)}
          />
          <span>{labels.mute}</span>
        </label>
        {mediaType === "video" ? (
          <label>
            <span>{labels.rotate}</span>
            <select
              value={rotate}
              onChange={(event) =>
                setRotate(Number(event.target.value) as 0 | 90 | 180 | 270)
              }
            >
              <option value={0}>0</option>
              <option value={90}>90</option>
              <option value={180}>180</option>
              <option value={270}>270</option>
            </select>
          </label>
        ) : null}
        <button
          type="button"
          onClick={() =>
            void onExport({
              sourcePath,
              startSeconds,
              endSeconds: endSeconds > 0 ? endSeconds : undefined,
              mute,
              rotate,
            })
          }
        >
          {labels.export}
        </button>
      </div>
    </div>
  );
};
