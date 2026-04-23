import { useRef, useState } from 'react';
import { useGame } from '@/game/store';
import { CLASS_BY_ID } from '@/game/types';
import { agentManager } from '@/game/agentManager';

interface Props {
  onSubmit: (action: string) => void;
}

export function TurnInput({ onSubmit }: Props) {
  const { session } = useGame();
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationHint, setValidationHint] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const mySeat = session.seats[session.mySeat];
  const accent = mySeat?.className ? CLASS_BY_ID[mySeat.className]?.accentHex ?? '#c8a868' : '#c8a868';

  const handleSubmit = async () => {
    if (!text.trim()) {
      setValidationHint(true);
      setTimeout(() => setValidationHint(false), 2000);
      return;
    }
    setSubmitting(true);
    const action = text.trim();
    setText('');
    setSubmitting(false);
    onSubmit(action);
  };

  const handleMic = async () => {
    if (recording) {
      mediaRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const transcribed = await agentManager.transcribeAudio(blob);
        if (transcribed) setText(transcribed);
      };
      recorder.start();
      mediaRef.current = recorder;
      setRecording(true);
    } catch (err) {
      console.warn('Mic access denied:', err);
    }
  };

  return (
    <div
      className="absolute pointer-events-auto"
      style={{ 
        left: '12px',
        right: 'min(304px, calc(100vw - 24px))',
        bottom: '12px',
        minWidth: '240px',
        zIndex: 30 
      }}
    >
      <div
        className="rounded-sm px-4 py-3"
        style={{
          background: 'hsl(24 20% 8% / 0.96)',
          boxShadow: `inset 0 0 0 1px ${accent}66, 0 8px 32px hsl(0 0% 0% / 0.7)`,
          backdropFilter: 'blur(8px)',
        }}
      >
        {/* Header */}
        <div className="flex items-center gap-2 mb-2">
          <span
            className="inline-block w-2 h-2 rounded-full animate-pulse"
            style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
          />
          <span className="font-tome text-[11px] tracking-[0.3em] text-ink/70">
            DECLARE YOUR ACTION
            {mySeat?.charName && (
              <span className="text-ink/40"> · {mySeat.charName}</span>
            )}
          </span>
          <span className="ml-auto font-scribe italic text-ink/30 text-xs">
            The DM will narrate the outcome
          </span>
        </div>

        {/* Input row */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="What does your character do? (e.g. 'I approach the barkeep and ask about the stolen shard')"
              rows={2}
              disabled={submitting}
              className="w-full bg-transparent border-b border-ink/30 focus:border-ember outline-none font-scribe italic text-base text-ink placeholder-ink/30 py-1 resize-none transition-colors"
            />
            {validationHint && (
              <p className="font-scribe italic text-red-400/80 text-xs mt-1">
                Describe your action before declaring it.
              </p>
            )}
          </div>

          {/* Mic button */}
          <button
            onClick={handleMic}
            disabled={submitting}
            className="flex-shrink-0 w-8 h-8 rounded-sm flex items-center justify-center transition-all hover:scale-110 disabled:opacity-30"
            style={{
              background: recording ? `${accent}33` : 'hsl(var(--ink) / 0.1)',
              boxShadow: recording ? `inset 0 0 0 1px ${accent}88` : 'inset 0 0 0 1px hsl(var(--ink) / 0.2)',
            }}
            title={recording ? 'Stop recording' : 'Record action'}
          >
            <span className="text-sm">{recording ? '⏹' : '🎤'}</span>
          </button>
        </div>

        {/* Submit */}
        <div className="flex justify-end mt-2">
          <button
            onClick={handleSubmit}
            disabled={!text.trim() || submitting}
            className="font-title text-xs tracking-[0.3em] pb-0.5 border-b transition-all disabled:opacity-20 disabled:cursor-not-allowed"
            style={{ color: accent, borderColor: `${accent}66` }}
          >
            DECLARE ACTION →
          </button>
        </div>
      </div>
    </div>
  );
}
