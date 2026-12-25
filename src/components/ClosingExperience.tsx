import { ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  getSessionId,
  logAnalyticsEvent,
  submitFeedback,
  submitWaitlist,
} from '../services/validationService';
import { ClosingSentiment } from '../types/pulseplay';

interface ClosingExperienceProps {
  source: 'closing_auto' | 'closing_manual' | 'direct_cta';
  onBackToDashboard: () => void;
  onOpenPrivacy: () => void;
}

const STREAMING_PLATFORMS = [
  'Spotify',
  'Apple Music',
  'YouTube Music',
  'Amazon Music',
  'SoundCloud',
  'Tidal / Other',
  'I do not use a streaming app',
];

const WEARABLE_BRANDS = [
  'Apple Watch',
  'Garmin',
  'Fitbit',
  'Samsung Galaxy Watch',
  'Whoop',
  'Oura',
  'Xiaomi / Amazfit',
  'Other',
];

export function ClosingExperience({
  source,
  onBackToDashboard,
  onOpenPrivacy,
}: ClosingExperienceProps) {
  // Emotional closing choice (never preselected)
  const [sentiment, setSentiment] = useState<ClosingSentiment | null>(null);
  const [sentimentReason, setSentimentReason] = useState('');

  // Full concise validation questions (all optional beyond sentiment)
  const [showFullSurvey, setShowFullSurvey] = useState(false);
  const [exerciseFrequency, setExerciseFrequency] = useState('');
  const [listensToMusic, setListensToMusic] = useState('');
  const [manualSongChanges, setManualSongChanges] = useState('');
  const [currentSatisfaction, setCurrentSatisfaction] = useState('');
  const [musicPlatform, setMusicPlatform] = useState('');
  const [ownsWearable, setOwnsWearable] = useState('');
  const [wearableBrand, setWearableBrand] = useState('');
  const [usefulnessRating, setUsefulnessRating] = useState('');
  const [wouldUseInWorkouts, setWouldUseInWorkouts] = useState('');
  const [objections, setObjections] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbSubmitted, setFbSubmitted] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);

  // Separate optional Beta Waitlist state
  const [wlEmail, setWlEmail] = useState('');
  const [wlPlatform, setWlPlatform] = useState('');
  const [wlWearable, setWlWearable] = useState('');
  const [wlBetaTester, setWlBetaTester] = useState(false);
  const [wlConsent, setWlConsent] = useState(false);
  const [wlHoneypot, setWlHoneypot] = useState('');
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlResult, setWlResult] = useState<'registered' | 'duplicate' | null>(null);
  const [wlError, setWlError] = useState<string | null>(null);

  useEffect(() => {
    void logAnalyticsEvent('closing_view', { detail: source });
  }, [source]);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim().length > 0) return; // basic bot trap
    if (!sentiment) {
      setFbError('Please choose one of the three response options above.');
      return;
    }
    setFbError(null);
    setFbSubmitting(true);
    try {
      await submitFeedback({
        sessionId: getSessionId(),
        source,
        closingSentiment: sentiment,
        sentimentReason,
        exerciseFrequency,
        listensToMusic,
        manualSongChanges,
        currentSatisfaction,
        musicPlatform,
        ownsWearable,
        wearableBrand: ownsWearable === 'Yes' ? wearableBrand : undefined,
        usefulnessRating,
        wouldUseInWorkouts,
        objections,
        suggestions,
      });
      setFbSubmitted(true);
    } catch (err) {
      setFbError(
        err instanceof Error
          ? err.message
          : 'Could not save feedback right now. Please try again.'
      );
    } finally {
      setFbSubmitting(false);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wlHoneypot.trim().length > 0) return;
    setWlError(null);
    setWlResult(null);

    if (!wlEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(wlEmail.trim())) {
      setWlError('Please enter a valid email address.');
      return;
    }
    if (!wlPlatform) {
      setWlError('Please select your preferred music streaming platform.');
      return;
    }
    if (!wlConsent) {
      setWlError('Please check the consent box so we know we may contact you.');
      return;
    }

    setWlSubmitting(true);
    try {
      const outcome = await submitWaitlist({
        email: wlEmail,
        musicPlatform: wlPlatform,
        wearableBrand: wlWearable || undefined,
        betaTesterInterest: wlBetaTester,
        contactConsent: wlConsent,
      });
      setWlResult(outcome.status);
      if (outcome.status === 'registered') {
        setWlEmail('');
      }
    } catch (err) {
      setWlError(err instanceof Error ? err.message : 'Unable to register right now.');
    } finally {
      setWlSubmitting(false);
    }
  };

  return (
    <main className="max-w-[920px] mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-16">
      {/* Return action */}
      <div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to interactive dashboard
        </button>
      </div>

      {/* Emotional Hook */}
      <section className="space-y-5 max-w-2xl">
        <p className="text-xs font-mono text-[#FB923C]">
          {source === 'closing_auto'
            ? 'Simulation complete · Concept validation'
            : 'Share your honest perspective'}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-white">
          Now imagine that with your favourite songs.
        </h1>
        <p className="text-lg italic text-[#E4E4E7]">
          Your music. Your heartbeat. Your rhythm.
        </p>
        <div className="space-y-3 text-sm sm:text-base text-[#A1A1AA] leading-relaxed pt-2">
          <p>You just experienced music adapting to a simulated heart rate.</p>
          <p>
            Now imagine that same experience with the songs you already know and love, adapting
            to your actual heartbeat in real time.
          </p>
          <p className="text-[#D4D4D8]">
            What if your favourite music could automatically match your workout rhythm, without
            you having to touch your phone?
          </p>
        </div>
      </section>

      {/* Anonymous Feedback Form */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-2.5 text-xs text-[#A1A1AA] pb-4 border-b border-white/[0.06]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#71717A]" />
          <p>
            Reminder: Heart-rate readings in the demo were simulated, while audio playback and
            transitions were real. Your feedback below is anonymous — no email is required.
          </p>
        </div>

        {fbSubmitted ? (
          <div className="py-8 space-y-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <h2 className="text-xl font-semibold text-white">
                Thank you — your feedback was saved.
              </h2>
            </div>
            <p className="text-sm text-[#A1A1AA] max-w-lg leading-relaxed">
              Honest responses — whether enthusiastic, cautious, or critical — directly decide
              whether PulsePlay deserves further development.
            </p>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-white/15 text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Return to Demo Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleFeedbackSubmit} className="space-y-6">
            {/* Bot honeypot field */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
            />

            <fieldset className="space-y-3">
              <legend className="text-lg font-semibold text-white mb-1">
                Would you use PulsePlay in real life?
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    { id: 'love', label: "I'd love to try it." },
                    { id: 'maybe', label: 'Maybe — I have some suggestions.' },
                    { id: 'not_for_me', label: "Not something I'd use." },
                  ] as const
                ).map((opt) => {
                  const active = sentiment === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSentiment(opt.id);
                        setShowFullSurvey(true);
                      }}
                      className={`p-4 text-left text-sm font-medium rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/10 border-[#F97316] text-white'
                          : 'bg-[#09090B] border-white/[0.08] text-[#D4D4D8] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Optional Follow-up */}
            <div>
              <label
                htmlFor="sentiment-reason"
                className="block text-sm text-[#E4E4E7] mb-1.5"
              >
                What made you choose this answer?{' '}
                <span className="text-xs text-[#71717A]">(Optional)</span>
              </label>
              <textarea
                id="sentiment-reason"
                rows={3}
                maxLength={1000}
                value={sentimentReason}
                onChange={(e) => setSentimentReason(e.target.value)}
                placeholder="Share what resonated, what felt missing, or why you wouldn't use it."
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
              />
            </div>

            {/* Expandable Full 11-Question Survey */}
            <div className="pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowFullSurvey((prev) => !prev)}
                className="text-xs font-medium text-[#FB923C] hover:text-[#FDBA74] underline underline-offset-4 cursor-pointer"
              >
                {showFullSurvey
                  ? 'Hide detailed workout survey (optional)'
                  : 'Add quick workout details — helps validate real demand (optional)'}
              </button>
            </div>

            {showFullSurvey && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                <div>
                  <label htmlFor="q-freq" className="block text-xs text-[#D4D4D8] mb-1.5">
                    1. How frequently do you exercise? <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-freq"
                    value={exerciseFrequency}
                    onChange={(e) => setExerciseFrequency(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Daily">Daily</option>
                    <option value="4-6 times a week">4–6 times a week</option>
                    <option value="2-3 times a week">2–3 times a week</option>
                    <option value="Once a week or less">Once a week or less</option>
                    <option value="Rarely / Not currently">Rarely / Not currently</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="q-listen" className="block text-xs text-[#D4D4D8] mb-1.5">
                    2. Do you normally listen to music during workouts?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-listen"
                    value={listensToMusic}
                    onChange={(e) => setListensToMusic(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Always">Always</option>
                    <option value="Usually">Usually</option>
                    <option value="Sometimes">Sometimes</option>
                    <option value="Rarely / Never">Rarely / Never</option>
                  </select>
                </div>

                {listensToMusic !== 'Rarely / Never' && (
                  <div>
                    <label htmlFor="q-skip" className="block text-xs text-[#D4D4D8] mb-1.5">
                      3. How often do you manually change songs during workouts?{' '}
                      <span className="text-[#71717A]">(Optional)</span>
                    </label>
                    <select
                      id="q-skip"
                      value={manualSongChanges}
                      onChange={(e) => setManualSongChanges(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="">Select...</option>
                      <option value="Very often (5+ times)">Very often (5+ times)</option>
                      <option value="A few times (2-4)">A few times (2–4 times)</option>
                      <option value="Occasionally">Occasionally</option>
                      <option value="Never">Never</option>
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="q-sat" className="block text-xs text-[#D4D4D8] mb-1.5">
                    4. How satisfied are you with your current workout music experience?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-sat"
                    value={currentSatisfaction}
                    onChange={(e) => setCurrentSatisfaction(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Very satisfied">Very satisfied</option>
                    <option value="Somewhat satisfied">Somewhat satisfied</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Somewhat dissatisfied">Somewhat dissatisfied</option>
                    <option value="Very dissatisfied">Very dissatisfied</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="q-platform" className="block text-xs text-[#D4D4D8] mb-1.5">
                    5. Which music streaming platform do you primarily use?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-platform"
                    value={musicPlatform}
                    onChange={(e) => setMusicPlatform(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    {STREAMING_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="q-wearable" className="block text-xs text-[#D4D4D8] mb-1.5">
                    6. Do you own a smartwatch or fitness band?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-wearable"
                    value={ownsWearable}
                    onChange={(e) => setOwnsWearable(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                    <option value="Planning to buy one">Planning to buy one</option>
                  </select>
                </div>

                {ownsWearable === 'Yes' && (
                  <div>
                    <label htmlFor="q-brand" className="block text-xs text-[#D4D4D8] mb-1.5">
                      7. Which wearable brand do you use?{' '}
                      <span className="text-[#71717A]">(Optional)</span>
                    </label>
                    <select
                      id="q-brand"
                      value={wearableBrand}
                      onChange={(e) => setWearableBrand(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="">Select...</option>
                      {WEARABLE_BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="q-useful" className="block text-xs text-[#D4D4D8] mb-1.5">
                    8. How useful would automatic heart-rate-based music adaptation be?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-useful"
                    value={usefulnessRating}
                    onChange={(e) => setUsefulnessRating(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Very useful">Very useful</option>
                    <option value="Somewhat useful">Somewhat useful</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Not very useful">Not very useful</option>
                    <option value="Not useful at all">Not useful at all</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="q-actual" className="block text-xs text-[#D4D4D8] mb-1.5">
                    9. Would you consider using PulsePlay during actual workouts?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <select
                    id="q-actual"
                    value={wouldUseInWorkouts}
                    onChange={(e) => setWouldUseInWorkouts(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Definitely yes">Definitely yes</option>
                    <option value="Probably yes">Probably yes</option>
                    <option value="Unsure">Unsure</option>
                    <option value="Probably no">Probably no</option>
                    <option value="Definitely no">Definitely no</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="q-objections" className="block text-xs text-[#D4D4D8] mb-1.5">
                    10. What would prevent you from using PulsePlay?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <textarea
                    id="q-objections"
                    rows={2}
                    maxLength={1000}
                    value={objections}
                    onChange={(e) => setObjections(e.target.value)}
                    placeholder="Battery drain, price, privacy concerns, skipping mid-song, unsupported platform..."
                    className="w-full px-3.5 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="q-suggest" className="block text-xs text-[#D4D4D8] mb-1.5">
                    11. What improvements or features would you suggest?{' '}
                    <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <textarea
                    id="q-suggest"
                    rows={2}
                    maxLength={1000}
                    value={suggestions}
                    onChange={(e) => setSuggestions(e.target.value)}
                    placeholder="Wait until the chorus ends before switching, offline support, pace matching..."
                    className="w-full px-3.5 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {fbError && <p className="text-xs text-red-400">{fbError}</p>}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="submit"
                disabled={fbSubmitting}
                className="px-6 py-3 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {fbSubmitting ? 'Saving feedback...' : 'Submit Anonymous Feedback'}
              </button>
              <span className="text-xs text-[#71717A]">No registration or email required.</span>
            </div>
          </form>
        )}
      </section>

      {/* Separate Optional Beta Waitlist */}
      <section
        id="waitlist"
        className="rounded-2xl bg-[#111114] border border-white/[0.08] p-6 sm:p-8 space-y-5"
      >
        <div>
          <p className="text-xs font-mono text-[#FB923C] mb-2">Optional beta waitlist</p>
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight mb-2">
            Want to experience PulsePlay with your own music and wearable?
          </h2>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Join the waitlist to express interest in testing a future working version of
            PulsePlay. No release date or specific streaming platform compatibility is guaranteed.
          </p>
        </div>

        {wlResult ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-100 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              {wlResult === 'registered' ? (
                <p>
                  You&apos;re on the waitlist. Thank you for expressing interest — we&apos;ll only
                  reach out if a beta build becomes available.
                </p>
              ) : (
                <p>
                  This email address is already registered on the PulsePlay waitlist. No duplicate
                  entry was created.
                </p>
              )}
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-xs underline text-emerald-200 hover:text-white mt-2 cursor-pointer"
              >
                Privacy info &amp; removal request
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleWaitlistSubmit} className="space-y-4">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={wlHoneypot}
              onChange={(e) => setWlHoneypot(e.target.value)}
              className="hidden"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="wl-email" className="block text-xs text-[#D4D4D8] mb-1.5">
                  Email address
                </label>
                <input
                  id="wl-email"
                  type="email"
                  required
                  value={wlEmail}
                  onChange={(e) => setWlEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="wl-platform" className="block text-xs text-[#D4D4D8] mb-1.5">
                  Preferred music platform
                </label>
                <select
                  id="wl-platform"
                  required
                  value={wlPlatform}
                  onChange={(e) => setWlPlatform(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">Select platform...</option>
                  {STREAMING_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="wl-wearable" className="block text-xs text-[#D4D4D8] mb-1.5">
                  Wearable brand <span className="text-[#71717A]">(Optional)</span>
                </label>
                <select
                  id="wl-wearable"
                  value={wlWearable}
                  onChange={(e) => setWlWearable(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">None / Prefer not to say</option>
                  {WEARABLE_BRANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 pt-1 text-xs text-[#D4D4D8]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wlBetaTester}
                  onChange={(e) => setWlBetaTester(e.target.checked)}
                  className="mt-0.5 accent-[#F97316]"
                />
                <span>I&apos;m open to participating in early beta testing if invited.</span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={wlConsent}
                  onChange={(e) => setWlConsent(e.target.checked)}
                  className="mt-0.5 accent-[#F97316]"
                />
                <span>
                  I consent to PulsePlay storing my email solely to contact me about future
                  concept validation updates or beta testing. You can{' '}
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="underline text-[#FB923C] hover:text-[#FDBA74] cursor-pointer"
                  >
                    request removal at any time
                  </button>
                  .
                </span>
              </label>
            </div>

            {wlError && <p className="text-xs text-red-400">{wlError}</p>}

            <button
              type="submit"
              disabled={wlSubmitting}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-white text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {wlSubmitting ? 'Registering...' : 'Join Optional Waitlist'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
