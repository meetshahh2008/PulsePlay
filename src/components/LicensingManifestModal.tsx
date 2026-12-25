import { ExternalLink, X } from 'lucide-react';
import { ENERGY_ZONES, MUSIC_LIBRARY } from '../data/musicLibrary';
import { formatSeconds } from '../engine/simulationEngine';

interface LicensingManifestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LicensingManifestModal({ isOpen, onClose }: LicensingManifestModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="licensing-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] overflow-hidden flex flex-col bg-[#111114] border border-white/10 rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
          <div>
            <p className="text-xs font-mono text-[#FB923C] mb-1">Music Attribution &amp; Licensing Manifest</p>
            <h2 id="licensing-modal-title" className="text-xl font-semibold text-white">
              Licensed Demo Music Library ({MUSIC_LIBRARY.length} Tracks)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close licensing manifest"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-xs text-[#D4D4D8] leading-relaxed space-y-1.5">
            <p>
              Every track in this concept demo is composed by Kevin MacLeod (incompetech.com) and
              streamed under the{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#FB923C] underline hover:text-[#FDBA74]"
              >
                Creative Commons: By Attribution 4.0 International (CC BY 4.0)
              </a>{' '}
              license, which permits web hosting, interactive playback, commercial/promotional use,
              volume automation, and crossfading with attribution.
            </p>
            <p className="text-[#A1A1AA]">
              Note on vocals: This public prototype uses instrumental electronic, hip-hop-influenced,
              funk, and ambient tracks because commercial vocal pop songs cannot be legally redistributed
              or crossfaded in an open demo without paid master and publishing licenses.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#A1A1AA]">
                  <th className="py-2.5 pr-4 font-medium">Track &amp; Artist</th>
                  <th className="py-2.5 pr-4 font-medium">Category</th>
                  <th className="py-2.5 pr-4 font-medium">Genre</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Tempo</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Length</th>
                  <th className="py-2.5 font-medium">License &amp; Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {MUSIC_LIBRARY.map((track) => {
                  const zone = ENERGY_ZONES[track.zone];
                  return (
                    <tr key={track.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-white">{track.title}</div>
                        <div className="text-[#A1A1AA]">{track.artist}</div>
                        {track.isrc && (
                          <div className="text-[11px] font-mono text-[#71717A] mt-0.5">
                            ISRC: {track.isrc}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-[#D4D4D8]">
                        {zone.shortLabel}
                      </td>
                      <td className="py-3 pr-4 text-[#A1A1AA] whitespace-nowrap">{track.genre}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#D4D4D8] whitespace-nowrap">
                        {track.bpm ? `${track.bpm} BPM` : 'Ambient'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#A1A1AA] whitespace-nowrap">
                        {track.verifiedDurationSeconds
                          ? formatSeconds(track.verifiedDurationSeconds)
                          : 'Dynamic'}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <a
                            href={track.licenseUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#FB923C] hover:text-[#FDBA74] underline"
                          >
                            {track.licenseType}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={track.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-white underline"
                          >
                            {track.sourceName}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <p className="text-[11px] text-[#71717A] mt-1 max-w-xs leading-snug">
                          Crossfaded in real time. Attribution required.
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
