import type { User as FirebaseUser } from 'firebase/auth';
import { Cloud, LogIn, LogOut, ShieldCheck, Sliders, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { UserPreferences } from '../types/scanner';

interface ProfileViewProps {
  user: FirebaseUser | null;
  authReady: boolean;
  preferences: UserPreferences;
  savedScanCount: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdatePreferences: (next: UserPreferences) => void;
  onClearLocalHistory: () => void;
}

export function ProfileView({
  user,
  authReady,
  preferences,
  savedScanCount,
  onSignIn,
  onSignOut,
  onUpdatePreferences,
  onClearLocalHistory,
}: ProfileViewProps) {
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const handleSignInClick = async () => {
    setAuthError(null);
    setIsAuthBusy(true);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was canceled or blocked.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setAuthError(null);
    setIsAuthBusy(true);
    try {
      await onSignOut();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not sign out.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Profile & Preferences
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage account synchronization, scanner preferences, and privacy controls.
        </p>
      </div>

      {/* Account & Cloud SQL Sync */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#171E2E] text-lg font-semibold text-cyan-300 overflow-hidden">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{(user?.displayName?.[0] || user?.email?.[0] || 'G').toUpperCase()}</span>
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {user ? user.displayName || user.email : 'Local Anonymous Mode'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {user
                  ? `Signed in as ${user.email} · Cloud PostgreSQL sync active`
                  : 'Sign in with Google to synchronize scan history across devices.'}
              </p>
            </div>
          </div>

          {authReady && (
            user ? (
              <button
                type="button"
                onClick={handleSignOutClick}
                disabled={isAuthBusy}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignInClick}
                disabled={isAuthBusy}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{isAuthBusy ? 'Connecting...' : 'Sign In with Google'}</span>
              </button>
            )
          )}
        </div>

        {authError && (
          <p role="alert" className="text-xs text-rose-300">
            {authError}
          </p>
        )}

        <div className="flex items-center gap-2 border-t border-white/[0.06] pt-4 text-xs text-slate-400">
          <Cloud className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="font-mono tabular-nums">
            {savedScanCount} user scan{savedScanCount === 1 ? '' : 's'} stored
          </span>
        </div>
      </section>

      {/* Scanner Preferences */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <Sliders className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span>Scanner Configuration</span>
        </div>

        <div className="divide-y divide-white/[0.06]">
          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Auto-save scans to history</div>
              <div className="text-xs text-slate-400">
                Automatically store each completed analysis in your local and synced library.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.autoSaveScans}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, autoSaveScans: e.target.checked })
              }
              className="h-5 w-5 accent-cyan-400 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Compress images before upload</div>
              <div className="text-xs text-slate-400">
                Resize captures to 1280px max for faster mobile uploads and lower bandwidth usage.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.compressUploads}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, compressUploads: e.target.checked })
              }
              className="h-5 w-5 accent-cyan-400 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Enable voice dictation in Ask AI</div>
              <div className="text-xs text-slate-400">
                Show the microphone trigger in Ask AI when your browser supports speech input.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.enableVoiceInput}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, enableVoiceInput: e.target.checked })
              }
              className="h-5 w-5 accent-cyan-400 rounded"
            />
          </label>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">Measurement units</div>
              <div className="text-xs text-slate-400">Preferred unit style in explanations.</div>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#090C12] p-1">
              {(['metric', 'imperial'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, measurementUnit: unit })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                    preferences.measurementUnit === unit
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Data Management */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span>Privacy & Data Controls</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Camera and microphone permissions are only requested when you explicitly press Enable Camera or Voice Input. Images are uploaded for Gemini analysis only when you confirm a capture.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onClearLocalHistory}
            disabled={savedScanCount === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear Local Saved Scans</span>
          </button>
        </div>
      </section>
    </div>
  );
}
