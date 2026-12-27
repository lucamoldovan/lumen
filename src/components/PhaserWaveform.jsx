import React, { useEffect, useMemo, useState } from 'react';
import { evaluateWaveform } from '../core/phaser.js';

export default function PhaserWaveform({ waveform = 'sine', low = 0, high = 100, rate = 1, phase = 0, steps = 8, maximum = 255, running = false }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) { setElapsed(0); return undefined; }
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now) => { setElapsed((now - startedAt) / 1000); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);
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
  const livePhase = (elapsed * Math.max(0.01, Number(rate) || 1) + phase) % 1;
  const previewValue = low + (high - low) * shape(livePhase);
  const normalized = Math.max(0, Math.min(1, previewValue / maximum));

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
          <circle className="phaserWaveCursor" r="4" cx={12 + livePhase * 276} cy={76 - (previewValue / maximum) * 58}/>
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
