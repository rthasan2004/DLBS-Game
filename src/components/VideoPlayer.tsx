import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Settings2,
  Tv,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { Channel, LiveMatch, StreamServer } from '../types/sports';
import { extractYouTubeId } from '../utils/streamUtils';

interface QualityLevel {
  index: number;
  label: string;
  height: number;
}

interface VideoPlayerProps {
  channel: Channel;
  activeServer: StreamServer;
  onSelectServer: (server: StreamServer) => void;
  isTheater: boolean;
  onToggleTheater: () => void;
  pinnedMatch?: LiveMatch | null;
  onClearPinnedMatch?: () => void;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  activeServer,
  onSelectServer,
  isTheater,
  onToggleTheater,
  pinnedMatch,
  onClearPinnedMatch,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [isBuffering, setIsBuffering] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qualities, setQualities] = useState<QualityLevel[]>([]);
  const [currentQuality, setCurrentQuality] = useState<number>(-1); // -1 = Auto
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [retrySeed, setRetrySeed] = useState(0);
  const [useProxy, setUseProxy] = useState(false);
  const autoProxyTriedRef = useRef(false);

  const streamType = activeServer.type;
  const youtubeId = streamType === 'youtube' ? extractYouTubeId(activeServer.url) : null;

  // Reset proxy state when switching server
  useEffect(() => {
    autoProxyTriedRef.current = false;
    const raw = activeServer.url.trim().toLowerCase();
    const isHttpOnHttps =
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      raw.startsWith('http://');
    setUseProxy(isHttpOnHttps);
  }, [activeServer.id, activeServer.url]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    setErrorMsg(null);
    setQualities([]);
    setCurrentQuality(-1);
    setShowQualityMenu(false);

    if (streamType === 'youtube' || streamType === 'iframe') {
      setIsBuffering(false);
      setIsPlaying(true);
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    setIsBuffering(true);
    setIsPlaying(false);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const rawUrl = activeServer.url.trim();
    const playbackUrl =
      useProxy && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))
        ? `/api/hls?url=${encodeURIComponent(rawUrl)}`
        : rawUrl;

    if (streamType === 'mp4') {
      video.src = playbackUrl;
      video.volume = volume;
      video.muted = isMuted;
      video
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
        })
        .catch(() => {
          setIsBuffering(false);
        });
      return;
    }

    // HLS Playback
    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: false,
        lowLatencyMode: false,
        backBufferLength: 60,
      });
      hlsRef.current = hls;

      hls.loadSource(playbackUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const levels: QualityLevel[] = data.levels
          .map((lvl, idx) => ({
            index: idx,
            height: lvl.height || 0,
            label: lvl.height ? `${lvl.height}p` : `স্তর ${idx + 1}`,
          }))
          .sort((a, b) => b.height - a.height);

        setQualities(levels);
        setIsBuffering(false);
        video.volume = volume;
        video.muted = isMuted;
        video
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            // Autoplay blocked by browser until user clicks play
            setIsPlaying(false);
          });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              if (!useProxy && !autoProxyTriedRef.current) {
                autoProxyTriedRef.current = true;
                hls.destroy();
                setUseProxy(true);
                return;
              }
              setErrorMsg(
                'স্ট্রিম সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি বা লিংকটি অফলাইন। অন্য সার্ভার বা নতুন লিংক চেষ্টা করুন।'
              );
              setIsBuffering(false);
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setErrorMsg('এই ভিডিও ফরম্যাটটি প্লে করা যায়নি।');
              setIsBuffering(false);
              hls.destroy();
              break;
          }
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = playbackUrl;
      video.addEventListener('loadedmetadata', () => {
        setIsBuffering(false);
        video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      });
    } else {
      setErrorMsg('আপনার ব্রাউজার HLS স্ট্রিমিং সাপোর্ট করে না।');
      setIsBuffering(false);
    }
  }, [activeServer.id, activeServer.url, streamType, retrySeed, useProxy]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (video) {
      video.muted = nextMuted;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
  };

  const handleQualitySelect = (levelIndex: number) => {
    setCurrentQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
    setShowQualityMenu(false);
  };

  const handlePiP = async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore if PiP fails
    }
  };

  const handleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen failure
    }
  };

  return (
    <div className="space-y-3">
      {/* Main Broadcast Frame */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black shadow-2xl"
      >
        {/* Pinned Live Scoreboard Bug */}
        {pinnedMatch && (
          <div className="pointer-events-auto absolute top-3 left-3 z-20 flex items-center gap-3 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-1.5 backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <span className="font-semibold text-white">{pinnedMatch.homeShort}</span>
              <span className="font-mono-tabular rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                {pinnedMatch.homeScore} - {pinnedMatch.awayScore}
              </span>
              <span className="font-semibold text-white">{pinnedMatch.awayShort}</span>
            </div>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono-tabular text-[11px] text-amber-300">{pinnedMatch.clock}</span>
            {onClearPinnedMatch && (
              <button
                type="button"
                onClick={onClearPinnedMatch}
                title="স্কোরবোর্ড সরান"
                className="ml-1 text-xs text-slate-400 hover:text-white"
              >
                ×
              </button>
            )}
          </div>
        )}

        {/* Active Live Indicator (Only when stream is playing) */}
        {isPlaying && !errorMsg && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-1.5 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span>LIVE</span>
          </div>
        )}

        {/* Video / Embed Rendering */}
        {streamType === 'youtube' ? (
          youtubeId ? (
            <iframe
              key={youtubeId}
              className="h-full w-full"
              src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`}
              title={channel.name}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-300">
              <AlertTriangle className="h-8 w-8 text-amber-400" />
              <p className="text-sm font-medium">YouTube ভিডিও আইডি পাওয়া যায়নি। সঠিক লিংক দিন।</p>
            </div>
          )
        ) : streamType === 'iframe' ? (
          <iframe
            key={activeServer.url}
            className="h-full w-full"
            src={activeServer.url}
            title={channel.name}
            allowFullScreen
          />
        ) : (
          <video
            ref={videoRef}
            poster={channel.poster}
            playsInline
            onClick={togglePlay}
            onWaiting={() => setIsBuffering(true)}
            onPlaying={() => {
              setIsBuffering(false);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            className="h-full w-full cursor-pointer object-contain bg-black"
          />
        )}

        {/* Buffering State */}
        {isBuffering && !errorMsg && streamType !== 'youtube' && streamType !== 'iframe' && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[2px]">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-600 border-t-emerald-400" />
            <span className="mt-3 text-xs font-medium text-slate-200">স্ট্রিম লোড হচ্ছে...</span>
          </div>
        )}

        {/* Error Recovery Overlay */}
        {errorMsg && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-950/90 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="max-w-md space-y-1">
              <p className="text-sm font-semibold text-white">স্ট্রিম চালু করা যায়নি</p>
              <p className="text-xs leading-relaxed text-slate-400">{errorMsg}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRetrySeed((s) => s + 1)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                আবার চেষ্টা করুন
              </button>
              {channel.servers.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx =
                      (channel.servers.findIndex((s) => s.id === activeServer.id) + 1) %
                      channel.servers.length;
                    onSelectServer(channel.servers[nextIdx]);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <Tv className="h-3.5 w-3.5" />
                  পরবর্তী সার্ভার
                </button>
              )}
            </div>
          </div>
        )}

        {/* Custom Broadcast Control Bar (for HLS / MP4) */}
        {(streamType === 'hls' || streamType === 'mp4') && !errorMsg && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pt-8 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15"
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-5 w-5 text-slate-300" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="ভলিউম"
                  className="hidden w-20 accent-emerald-400 sm:block"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Quality Switcher */}
              {qualities.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowQualityMenu((v) => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span className="font-mono-tabular">
                      {currentQuality === -1
                        ? 'Auto'
                        : qualities.find((q) => q.index === currentQuality)?.label || 'HD'}
                    </span>
                  </button>

                  {showQualityMenu && (
                    <div className="absolute right-0 bottom-11 z-30 min-w-[120px] rounded-lg border border-slate-700 bg-slate-900/95 p-1 shadow-xl backdrop-blur-md">
                      <button
                        type="button"
                        onClick={() => handleQualitySelect(-1)}
                        className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs transition-colors ${
                          currentQuality === -1
                            ? 'bg-emerald-500/20 font-semibold text-emerald-300'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span>Auto</span>
                      </button>
                      {qualities.map((q) => (
                        <button
                          key={q.index}
                          type="button"
                          onClick={() => handleQualitySelect(q.index)}
                          className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs font-mono-tabular transition-colors ${
                            currentQuality === q.index
                              ? 'bg-emerald-500/20 font-semibold text-emerald-300'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <span>{q.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Picture-in-Picture */}
              {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                <button
                  type="button"
                  onClick={handlePiP}
                  aria-label="Picture in Picture"
                  title="মিনি প্লেয়ার (PiP)"
                  className="hidden h-9 w-9 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 sm:flex"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </button>
              )}

              {/* Theater Mode */}
              <button
                type="button"
                onClick={onToggleTheater}
                aria-label="থিয়েটার মোড"
                title={isTheater ? 'নরমাল ভিউ' : 'থিয়েটার মোড'}
                className="hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/15 lg:inline-flex whitespace-nowrap shrink-0"
              >
                <span>{isTheater ? 'নরমাল' : 'থিয়েটার'}</span>
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="Fullscreen"
                title="ফুলস্ক্রিন"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Server Switcher Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#121826] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">স্ট্রিম সার্ভার:</span>
          {channel.servers.map((srv) => {
            const active = srv.id === activeServer.id;
            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => onSelectServer(srv)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {srv.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {(streamType === 'hls' || streamType === 'mp4') && (
            <button
              type="button"
              onClick={() => setUseProxy((p) => !p)}
              title="CORS বা HTTP স্ট্রিম সমস্যার জন্য সার্ভার প্রক্সি চালু/বন্ধ করুন"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                useProxy
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>{useProxy ? 'প্রক্সি: চালু' : 'প্রক্সি: বন্ধ'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setRetrySeed((s) => s + 1)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            রিফ্রেশ
          </button>
        </div>
      </div>
    </div>
  );
};
