import React, { useMemo } from 'react';
import { evaluateWaveform } from '../core/phaser.js';

export default function PhaserWaveform({ waveform = 'sine', low = 0, high = 100, rate = 1, phase = 0, steps = 8, maximum = 255, running = false }) {
  const count = Math.max(1, Math.floor(Number(steps) || 1));
  const shape = (position) => {
    const wave = evaluateWaveform(waveform, position);
    return count > 1 ? Math.min(1, Math.floor(wave * count) / (count - 1)) : wave;
  };
  const values = useMemo(() => Array.from({ length: 97 }, (_, index) => {
    const t = index / 96;
    const value = low + (high - low) * shape((t + phase) % 1);
    return { x: 12 + t * 276, y: 76 - (value / maximum) * 58 };
  }), [waveform, low, high, phase, steps, maximum]);
  const path = values.map((point, index) => `${index ? 'L' : 'M'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
  const previewValue = low + (high - low) * shape(phase % 1);
  const normalized = Math.max(0, Math.min(1, previewValue / maximum));
  const duration = Math.max(0.1, 1 / Math.max(0.01, Number(rate) || 1));

  return <section className="phaserLab" aria-label="Phaser waveform preview">
    <div className="phaserLabHeading">
      <div><b>PHASER PREVIEW</b><small>Engine-matched waveform preview · first selected fixture.</small></div>
      <span className={running ? 'phaserRunState isRunning' : 'phaserRunState'}>{running ? 'RUNNING' : 'PREVIEW'}</span>
    </div>
    <div className="phaserLabBody">
      <div className="phaserWavePanel">
        <svg className="phaserWaveSvg" viewBox="0 0 300 92" role="img" aria-label={`${waveform} waveform from ${low} to ${high}`}>
          <path className="phaserGridLine" d="M12 18H288 M12 47H288 M12 76H288 M81 10V82 M150 10V82 M219 10V82" />
          <path className="phaserWavePath" d={path} />
          <circle className="phaserWaveCursor" r="4" cx={values[0].x} cy={values[0].y}>
            {running && <animateMotion dur={`${duration}s`} repeatCount="indefinite" path={path} />}
          </circle>
        </svg>
        <div className="phaserWaveLegend"><span>{waveform.toUpperCase()}</span><span>{Number(rate).toFixed(2)} CYCLE/S</span><span>{Math.round(low)} — {Math.round(high)} · {steps} STEPS</span></div>
      </div>
      <div className="phaserFaderPreview">
        <div className="phaserFaderTrack"><span className="phaserFaderFill" style={{ height: `${normalized * 100}%` }}/><span className="phaserFaderThumb" style={{ bottom: `${normalized * 100}%` }}/></div>
        <div><b>{Math.round(previewValue)}</b><small>LIVE VALUE</small></div>
      </div>
    </div>
  </section>;
}
