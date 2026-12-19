'use client';
import { useState } from 'react';
import { Button } from '@/src/contracts/ui';
import { useLocale, useT } from '../i18n';

/** Full-screen vertical career intro. Captions always on, Skip from the first second,
 *  and a still card if the video fails to load. Files: /public/videos/{careerId}-intro.(mp4|vtt|hi.vtt|jpg). */
export function IntroVideo({ careerId, title, onDone }: { careerId: string; title: string; onDone: () => void }) {
  const t = useT();
  const hi = useLocale() === 'hi';
  const [failed, setFailed] = useState(false);
  const base = `/videos/${careerId}-intro`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      {failed ? (
        <div className="flex max-w-sm flex-col items-center gap-4 p-6 text-center text-white">
          <p className="text-2xl font-bold">{title}</p>
          <Button onClick={onDone}>{t('common.continue')}</Button>
        </div>
      ) : (
        <video
          className="h-full max-h-dvh w-auto max-w-full object-contain"
          src={`${base}.mp4`}
          poster={`${base}.jpg`}
          autoPlay
          playsInline
          controls
          onEnded={onDone}
          onError={() => setFailed(true)}
        >
          <track kind="captions" src={`${base}${hi ? '.hi' : ''}.vtt`} srcLang={hi ? 'hi' : 'en'} label={hi ? 'हिन्दी' : 'English'} default />
        </video>
      )}
      <Button variant="secondary" className="absolute right-4 top-4" onClick={onDone}>
        {t('common.skip')}
      </Button>
    </div>
  );
}
