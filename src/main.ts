// src/main.ts
import { createScene, placeNodes, updateAnimation, rebuildParticles, highlightPlacement, attachWaveField } from './scene';
import type { ChartDoc } from './chart-schema';

const canvas = document.getElementById('three') as HTMLCanvasElement;
const ctx = createScene(canvas);

// UI state
let chart: ChartDoc | null = null;
let waveAmp = 1;
let mirror = false;

async function loadChart() {
  const res = await fetch('/data/chart.json');
  chart = await res.json();
  if (!chart) throw new Error('No chart loaded');

  // Build scene
  placeNodes(ctx, chart);
  attachWaveField(ctx, chart);
  populateUI(chart);

  // Default highlight = first placement
  if (chart.placements.length) {
    highlightPlacement(ctx, chart.placements[0].body);
  }
}

function animate(t = 0) {
  requestAnimationFrame(animate);
  updateAnimation(ctx, t, waveAmp, mirror);
  ctx.controls.update();
  ctx.renderer.render(ctx.scene, ctx.camera);
}

function populateUI(c: ChartDoc) {
  // Meta
  const metaDiv = document.getElementById('chartMeta')!;
  metaDiv.innerHTML = [
    c.meta?.name ? `<div><b>Name:</b> ${c.meta.name}</div>` : '',
    c.meta?.datetime ? `<div><b>Date:</b> ${c.meta.datetime}</div>` : '',
    c.meta?.location ? `<div><b>Place:</b> ${c.meta.location}</div>` : '',
  ].join('');

  // Placement selector
  const sel = document.getElementById('placementSelect') as HTMLSelectElement;
  sel.innerHTML = c.placements
    .map(
      (p, i) =>
        `<option value="${i}">${p.body} — ${p.sign} ${Math.floor(p.deg % 30)}° • Wave ${p.wave} • ${p.decan}</option>`
    )
    .join('');

  sel.onchange = () => {
    const idx = +sel.value;
    showSymbol(idx);
    highlightPlacement(ctx, c.placements[idx].body);
  };

  // Initial symbol card
  showSymbol(0);

  // Controls
  (document.getElementById('waveAmp') as HTMLInputElement).oninput = (e) => {
    waveAmp = parseFloat((e.target as HTMLInputElement).value);
  };

  (document.getElementById('particleCount') as HTMLInputElement).oninput = (e) => {
    const n = parseInt((e.target as HTMLInputElement).value);
    rebuildParticles(ctx, n);
  };

  (document.getElementById('mirrorToggle') as HTMLInputElement).oninput = (e) => {
    mirror = (e.target as HTMLInputElement).checked;
  };
}

function showSymbol(idx: number) {
  if (!chart) return;
  const p = chart.placements[idx];
  const el = document.getElementById('symbolReadout')!;
  el.innerHTML = `
    <div><b>${p.body}</b> — ${p.sign} ${(p.deg % 30).toFixed(2)}°</div>
    <div>Wave ${p.wave} • ${p.decan}</div>
    ${p.sabian ? `<div style="margin-top:6px"><b>Sabian:</b> ${p.sabian}</div>` : ''}
    ${p.chandra ? `<div style="margin-top:6px"><b>Chandra:</b> ${p.chandra}</div>` : ''}
  `;
}

// boot
loadChart().then(() => {
  rebuildParticles(ctx, 800);
  animate();
});
