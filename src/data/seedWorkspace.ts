import type {
  ChatThread,
  GeneratedApp,
  GeneratedImageItem,
  GeneratedVideoItem,
} from '../types/surge';

export const SEED_THREADS: ChatThread[] = [
  {
    id: 'thread-starter-architecture',
    title: 'Multi-model routing architecture',
    modelId: 'gemini-4-hydrogen',
    mode: 'smart',
    styleId: 'style_default',
    activePluginIds: ['precision_math'],
    updatedAt: '2026-12-11T19:40:00.000Z',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content:
          'Compare when to route prompts to Gemini 4 Hydrogen versus Claude Sonnet or Grok 3 in a unified workspace.',
        createdAt: '2026-12-11T19:39:00.000Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        modelId: 'gemini-4-hydrogen',
        provider: 'gemini',
        content: `Here is a practical routing guide inside **SurgeAI**:

1. **Gemini 4 Hydrogen** — Best default for low-latency multimodal chat, live Web Search grounding, and rapid single-file App Studio builds.
2. **Claude Sonnet 4** — Ideal when you want structured architectural prose, careful code refactors, or long-context document synthesis.
3. **GPT-4.1 / GPT-4o** — Strong general reasoning and structured JSON schema adherence across multi-step workflows.
4. **Grok 3** — Great for direct, unhedged technical Q&A and quick engineering iterations.

Use the **Model Switcher** in the top bar anytime mid-workspace, or toggle **Plugins** above the composer to attach live tools like Precision Math or Web Search.`,
        createdAt: '2026-12-11T19:40:00.000Z',
      },
    ],
  },
];

export const SEED_APPS: GeneratedApp[] = [
  {
    id: 'app-runway-planner',
    title: 'Startup Runway Calculator',
    prompt: 'Create an interactive startup runway and burn-rate planner with sliders and instant monthly breakdown.',
    summary: 'Interactive financial runway modeler with real-time burn rate and cash-out projections.',
    modelId: 'gemini-4-hydrogen',
    createdAt: '2026-12-11T18:10:00.000Z',
    updatedAt: '2026-12-11T18:10:00.000Z',
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Startup Runway Calculator</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: system-ui, -apple-system, sans-serif;
      background: #0d1117;
      color: #f0f6fc;
    }
    .wrap { max-width: 720px; margin: 0 auto; }
    h1 { font-size: 22px; margin: 0 0 6px; }
    .sub { color: #8b949e; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
    .stat { background: #161b22; border: 1px solid #30363d; border-radius: 10px; padding: 16px; }
    .stat-label { font-size: 12px; color: #8b949e; margin-bottom: 6px; }
    .stat-value { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .accent { color: #58a6ff; }
    .panel { background: #161b22; border: 1px solid #30363d; border-radius: 10px; padding: 20px; display: grid; gap: 18px; }
    .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 14px; }
    .mono { font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; color: #e6edf3; }
    input[type="range"] { width: 100%; accent-color: #2563eb; cursor: pointer; }
    @media (max-width: 600px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Startup Runway Calculator</h1>
    <div class="sub">Adjust cash balance, monthly revenue, and operating expenses.</div>
    <div class="grid">
      <div class="stat">
        <div class="stat-label">Estimated Runway</div>
        <div class="stat-value accent" id="runwayVal">18.0 mo</div>
      </div>
      <div class="stat">
        <div class="stat-label">Net Monthly Burn</div>
        <div class="stat-value" id="burnVal">$25,000</div>
      </div>
      <div class="stat">
        <div class="stat-label">Zero-Cash Date</div>
        <div class="stat-value" id="dateVal">Jun 2028</div>
      </div>
    </div>
    <div class="panel">
      <div>
        <div class="row"><span>Cash on Hand</span><span class="mono" id="cashLabel">$450,000</span></div>
        <input type="range" id="cash" min="50000" max="2000000" step="10000" value="450000" />
      </div>
      <div>
        <div class="row"><span>Monthly Revenue</span><span class="mono" id="revLabel">$18,000</span></div>
        <input type="range" id="rev" min="0" max="150000" step="1000" value="18000" />
      </div>
      <div>
        <div class="row"><span>Monthly Expenses</span><span class="mono" id="expLabel">$43,000</span></div>
        <input type="range" id="exp" min="5000" max="250000" step="1000" value="43000" />
      </div>
    </div>
  </div>
  <script>
    const cash = document.getElementById('cash');
    const rev = document.getElementById('rev');
    const exp = document.getElementById('exp');
    const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
    function update() {
      const c = Number(cash.value);
      const r = Number(rev.value);
      const e = Number(exp.value);
      document.getElementById('cashLabel').textContent = fmt(c);
      document.getElementById('revLabel').textContent = fmt(r);
      document.getElementById('expLabel').textContent = fmt(e);
      const netBurn = e - r;
      document.getElementById('burnVal').textContent = netBurn <= 0 ? '+ ' + fmt(Math.abs(netBurn)) : fmt(netBurn);
      if (netBurn <= 0) {
        document.getElementById('runwayVal').textContent = 'Profitable';
        document.getElementById('dateVal').textContent = 'Self-Sustaining';
      } else {
        const months = c / netBurn;
        document.getElementById('runwayVal').textContent = months.toFixed(1) + ' mo';
        const d = new Date(2026, 11, 1);
        d.setMonth(d.getMonth() + Math.round(months));
        document.getElementById('dateVal').textContent = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      }
    }
    [cash, rev, exp].forEach((el) => el.addEventListener('input', update));
    update();
  </script>
</body>
</html>`,
  },
  {
    id: 'app-focus-timer',
    title: 'Focus Interval Timer',
    prompt: 'Build a clean deep-work interval timer with Focus and Break presets plus start/pause/reset controls.',
    summary: 'Minimal deep-work timer with Focus (25m) and Break (5m) modes and tabular countdown.',
    modelId: 'gemini-4-hydrogen',
    createdAt: '2026-12-11T18:05:00.000Z',
    updatedAt: '2026-12-11T18:05:00.000Z',
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Focus Interval Timer</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc;
    }
    .card {
      width: 360px; padding: 32px; border-radius: 14px; background: #1e293b; border: 1px solid #334155; text-align: center;
    }
    .tabs { display: flex; gap: 6px; background: #0f172a; padding: 4px; border-radius: 8px; margin-bottom: 28px; }
    .tab { flex: 1; padding: 8px; border: 0; border-radius: 6px; background: transparent; color: #94a3b8; font-weight: 600; cursor: pointer; }
    .tab.active { background: #2563eb; color: #fff; }
    .clock { font-size: 64px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; margin-bottom: 24px; }
    .actions { display: flex; gap: 10px; justify-content: center; }
    .btn { padding: 10px 20px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-weight: 600; cursor: pointer; }
    .btn.primary { background: #2563eb; border-color: #2563eb; }
  </style>
</head>
<body>
  <div class="card">
    <div class="tabs">
      <button class="tab active" id="focusBtn">Focus 25m</button>
      <button class="tab" id="breakBtn">Break 5m</button>
    </div>
    <div class="clock" id="clock">25:00</div>
    <div class="actions">
      <button class="btn primary" id="toggleBtn">Start</button>
      <button class="btn" id="resetBtn">Reset</button>
    </div>
  </div>
  <script>
    let mode = 25 * 60;
    let remaining = mode;
    let timer = null;
    const clock = document.getElementById('clock');
    const toggleBtn = document.getElementById('toggleBtn');
    const focusBtn = document.getElementById('focusBtn');
    const breakBtn = document.getElementById('breakBtn');
    function render() {
      const m = String(Math.floor(remaining / 60)).padStart(2, '0');
      const s = String(remaining % 60).padStart(2, '0');
      clock.textContent = m + ':' + s;
    }
    function stop() { clearInterval(timer); timer = null; toggleBtn.textContent = 'Start'; }
    toggleBtn.addEventListener('click', () => {
      if (timer) { stop(); return; }
      toggleBtn.textContent = 'Pause';
      timer = setInterval(() => {
        if (remaining > 0) { remaining--; render(); } else { stop(); }
      }, 1000);
    });
    document.getElementById('resetBtn').addEventListener('click', () => { stop(); remaining = mode; render(); });
    focusBtn.addEventListener('click', () => {
      stop(); mode = 25 * 60; remaining = mode;
      focusBtn.classList.add('active'); breakBtn.classList.remove('active'); render();
    });
    breakBtn.addEventListener('click', () => {
      stop(); mode = 5 * 60; remaining = mode;
      breakBtn.classList.add('active'); focusBtn.classList.remove('active'); render();
    });
    render();
  </script>
</body>
</html>`,
  },
];

export const SEED_IMAGES: GeneratedImageItem[] = [
  {
    id: 'img-seed-1',
    prompt:
      'Minimalist concrete and cedar architectural pavilion nestled beside a misty alpine fjord at dawn, crisp morning light.',
    imageUrl: '/src/assets/images/showcase_arch_pavilion_1797050630752.jpg',
    aspectRatio: '16:9',
    resolution: '1K',
    modelId: 'gemini-3.1-flash-lite-image',
    createdAt: '2026-12-11T17:30:00.000Z',
  },
  {
    id: 'img-seed-2',
    prompt:
      'Precision machined anodized aluminum modular audio synthesizer resting on a matte charcoal workbench, studio rim lighting.',
    imageUrl: '/src/assets/images/showcase_industrial_synth_1797050632394.jpg',
    aspectRatio: '1:1',
    resolution: '1K',
    modelId: 'gemini-nano-banana-3',
    createdAt: '2026-12-11T17:25:00.000Z',
  },
  {
    id: 'img-seed-3',
    prompt:
      'Editorial photograph inside a Victorian glasshouse conservatory filled with rare ferns, dappled sunlight through iron lattice.',
    imageUrl: '/src/assets/images/showcase_botanical_glasshouse_1797050631794.jpg',
    aspectRatio: '4:3',
    resolution: '1K',
    modelId: 'gemini-3.1-flash-lite-image',
    createdAt: '2026-12-11T17:15:00.000Z',
  },
];

export const SEED_VIDEOS: GeneratedVideoItem[] = [];
