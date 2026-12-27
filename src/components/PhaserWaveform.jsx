import React, { useMemo } from 'react';

const WAVEFORMS = {
  sine: (phase) => (Math.sin(phase * Math.PI * 2 - Math.PI / 2) + 1) / 2,
  ramp: (phase) => phase,
  triangle: (phase) => 1 - Math.abs(phase * 2 - 1),
  square: (phase) => phase < 0.5 ? 1 : 0,
};

export default function PhaserWaveform({ waveform = 'sine', low = 0, high = 100, rate = 1, phase = 0, running = false }) {
  const values = useMemo(() => {
    const sample = WAVEFORMS[waveform] || WAVEFORMS.sine;
    return Array.from({ length: 97 }, (_, index) => {
      const t = index / 96;
      const value = low + (high - low) * sample((t + phase) % 1);
      return { x: 12 + t * 276, y: 76 - (value / 255) * 58 };
    });
  }, [waveform, low, high, phase]);
  const path = values.map((point, index) => `${index ? 'L' : 'M'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
  const current = WAVEFORMS[waveform] || WAVEFORMS.sine;
  const previewValue = low + (high - low) * current(phase % 1);
  const normalized = Math.max(0, Math.min(1, previewValue / 255));
  const duration = Math.max(0.1, 1 / Math.max(0.01, Number(rate) || 1));

  return <section className="phaserLab" aria-label="Phaser waveform preview">
    <div className="phaserLabHeading">
      <div><b>PHASER PREVIEW</b><small>See the modulation shape before applying it to the selected fixtures.</small></div>
      <span className={running ? 'phaserRunState isRunning' : 'phaserRunState'}>{running ? 'RUNNING' : 'PREVIEW'}</span>
    </div>
    <div className="phaserLabBody">
      <div className="phaserWavePanel">
        <svg className="phaserWaveSvg" viewBox="0 0 300 92" role="img" aria-label={`${waveform} waveform from ${low} to ${high}`}>
          <path className="phaserGridLine" d="M12 18H288 M12 47H288 M12 76H288 M81 10V82 M150 10V82 M219 10V82" />
          <path className="phaserWavePath" d={path} />
          <circle className="phaserWaveCursor" r="4" cx={values[0].x} cy={values[0].y}>
            {running && <animateMotion dur={`${duration}s`} repeatCount="indefinite" path={path.replace(/^M [^ ]+ [^ ]+ /, '')} />}
          </circle>
        </svg>
        <div className="phaserWaveLegend"><span>{waveform.toUpperCase()}</span><span>{Number(rate).toFixed(2)} CYCLE/S</span><span>{Math.round(low)} — {Math.round(high)}</span></div>
      </div>
      <div className="phaserFaderPreview">
        <div className="phaserFaderTrack"><span className="phaserFaderFill" style={{ height: `${normalized * 100}%` }}/><span className="phaserFaderThumb" style={{ bottom: `${normalized * 100}%` }}/></div>
        <div><b>{Math.round(previewValue)}</b><small>LIVE VALUE</small></div>
      </div>
    </div>
  </section>;
}
