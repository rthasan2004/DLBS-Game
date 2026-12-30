import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Trash2, Upload, Volume2, X } from 'lucide-react';
import {
  deleteCustomConductorAudio,
  loadAllCustomConductorAudio,
  loadStaticConductorManifest,
  saveCustomConductorAudio,
} from '../game/conductorAudioStore';
import { CONDUCTOR_CALLOUTS, type ConductorCalloutId } from '../game/conductorVoice';

interface ConductorAudioModalProps {
  onCustomAudioChange: (id: ConductorCalloutId, url: string | null) => void;
  onPreview: (id: ConductorCalloutId) => void;
  onStopPreview: () => void;
  onClose: () => void;
}

const GROUPS: Array<{ key: 'outbound' | 'return' | 'dropoff'; title: string }> = [
  { key: 'outbound', title: 'যাওয়ার পথ (ধামরাই → গুলিস্তান)' },
  { key: 'return', title: 'ফিরতি পথ (গুলিস্তান → ধামরাই)' },
  { key: 'dropoff', title: 'যাত্রী নামার ডাক' },
];

export const ConductorAudioModal: React.FC<ConductorAudioModalProps> = ({
  onCustomAudioChange,
  onPreview,
  onStopPreview,
  onClose,
}) => {
  const [customNames, setCustomNames] = useState<Partial<Record<ConductorCalloutId, string>>>({});
  const [staticMap, setStaticMap] = useState<Partial<Record<ConductorCalloutId, string>>>({});
  const [recordingId, setRecordingId] = useState<ConductorCalloutId | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let active = true;
    const tempUrlsToRevoke: string[] = [];
    Promise.all([loadAllCustomConductorAudio(), loadStaticConductorManifest()]).then(([custom, statics]) => {
      if (!active) {
        for (const meta of Object.values(custom)) {
          if (meta?.url?.startsWith('blob:')) URL.revokeObjectURL(meta.url);
        }
        return;
      }
      const names: Partial<Record<ConductorCalloutId, string>> = {};
      for (const [id, meta] of Object.entries(custom)) {
        if (meta?.fileName) names[id as ConductorCalloutId] = meta.fileName;
        if (meta?.url?.startsWith('blob:')) tempUrlsToRevoke.push(meta.url);
      }
      setCustomNames(names);
      setStaticMap(statics);
    });
    return () => {
      active = false;
      for (const u of tempUrlsToRevoke) {
        URL.revokeObjectURL(u);
      }
      stopActiveRecording(false);
    };
  }, []);

  const stopActiveRecording = (saveResult = true) => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      if (!saveResult) {
        rec.ondataavailable = null;
        rec.onstop = null;
      }
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecordingId(null);
  };

  const handleFileUpload = async (id: ConductorCalloutId, file: File) => {
    setErrorMsg('');
    const url = await saveCustomConductorAudio(id, file, file.name);
    onCustomAudioChange(id, url);
    setCustomNames((prev) => ({ ...prev, [id]: file.name }));
  };

  const handleRemoveCustom = async (id: ConductorCalloutId) => {
    setErrorMsg('');
    await deleteCustomConductorAudio(id);
    onCustomAudioChange(id, null);
    setCustomNames((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleToggleRecord = async (id: ConductorCalloutId) => {
    setErrorMsg('');
    if (recordingId === id) {
      stopActiveRecording(true);
      return;
    }
    if (recordingId) {
      stopActiveRecording(false);
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('এই ব্রাউজারে সরাসরি মাইক রেকর্ড সাপোর্ট নেই; অডিও ফাইল আপলোড করুন।');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecordingId(null);
        if (blob.size > 200) {
          const fileName = `রেকর্ড_${id}.webm`;
          const url = await saveCustomConductorAudio(id, blob, fileName);
          onCustomAudioChange(id, url);
          setCustomNames((prev) => ({ ...prev, [id]: fileName }));
        }
      };

      recorder.start();
      setRecordingId(id);
    } catch {
      setErrorMsg('মাইক্রোফোন চালু করা যায়নি। অনুমতি দিন অথবা রেকর্ড করা ফাইল আপলোড করুন।');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#0b1215] border border-[#c5d03b]/45 rounded-2xl shadow-2xl text-white overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/15 bg-[#101c21]">
          <div className="flex items-center gap-2 min-w-0">
            <Volume2 className="w-5 h-5 text-[#dce84f] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">কন্ডাক্টর ভয়েস ও রেকর্ড অডিও</h2>
              <p className="text-[11px] text-slate-300 truncate">নিজের রেকর্ড করা অডিও ফাইল দিলে সেটি বাজবে</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onStopPreview();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-[#162329] border border-white/15 text-slate-200 hover:bg-slate-800"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-950/90 border border-red-400/50 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {GROUPS.map((grp) => {
            const items = CONDUCTOR_CALLOUTS.filter((c) => c.group === grp.key);
            return (
              <section key={grp.key} className="space-y-2">
                <h3 className="text-xs font-bold text-[#dce84f] border-b border-white/10 pb-1">
                  {grp.title}
                </h3>
                <div className="space-y-2">
                  {items.map((item) => {
                    const customName = customNames[item.id];
                    const hasStatic = Boolean(staticMap[item.id]);
                    const isRec = recordingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="bg-[#121e23] border border-white/12 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-bold text-amber-300">{item.label}</span>
                            {customName ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/50 text-emerald-300 truncate max-w-[180px]">
                                ফাইল: {customName}
                              </span>
                            ) : hasStatic ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/50 text-sky-300">
                                অডিও ফাইল যুক্ত
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                            “{item.text}”
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreview(item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1c2f36] hover:bg-[#274049] border border-white/15 text-[11px] font-bold text-white flex items-center gap-1"
                            title="শুনুন"
                          >
                            <Play className="w-3.5 h-3.5 text-[#dce84f]" />
                            <span>শুনুন</span>
                          </button>

                          <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-[#5b21b6] hover:bg-[#6d28d9] border border-purple-300/40 text-[11px] font-bold text-white flex items-center gap-1">
                            <Upload className="w-3.5 h-3.5" />
                            <span>ফাইল</span>
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleFileUpload(item.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => void handleToggleRecord(item.id)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                              isRec
                                ? 'bg-red-600 border-red-300 text-white'
                                : 'bg-[#162329] hover:bg-[#1f3139] border-white/15 text-slate-200'
                            }`}
                            title={isRec ? 'রেকর্ড থামান' : 'মাইকে রেকর্ড করুন'}
                          >
                            {isRec ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-rose-400" />}
                            <span>{isRec ? 'থামান' : 'রেকর্ড'}</span>
                          </button>

                          {customName && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveCustom(item.id)}
                              className="p-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-400/40 text-red-200"
                              title="কাস্টম অডিও মুছুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
