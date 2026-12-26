/* Grafieken van Cadence Bike zelf, naast charts.js uit de stijlmap. Geen andere bibliotheken nodig.
   Alles wat je normale bereik of je doel aangeeft is een gestippeld vak; dat betekent overal hetzelfde. */
const BikeCharts = (() => {
  const TAU = Math.PI * 2, SWEEP = 130 * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), n1 = v => Number(v.toFixed(1));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---- Toerenteller ----
     Een ring van streepjes rond een levende bol. De streepjes tussen je doel en je waarde lichten op, dus hoe korter die boog, hoe beter.
     De bol is rustig en rond op je doel en wordt onrustiger naarmate je er verder vanaf zit.
     dial(el, { value, min, max, from, to, color, off, beat }): from en to zijn het doelvak, off is 0 (op doel) tot 1, beat is de hartslag waarop hij meeklopt, tint(v) kleurt de streepjes buiten het doelvak. */
  const dials = new Set(), colors = new Map(), probe = document.createElement("i"); let raf = 0, before = 0;
  const rgb = css => { if (!colors.has(css)) { probe.style.color = css; document.body.append(probe); colors.set(css, getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number)); probe.remove(); } return colors.get(css); };
  const ink = (c, a) => `rgba(${c.map(Math.round).join()},${a})`;
  const visible = d => d.el.isConnected && d.canvas.offsetWidth > 0;
  function dial(el, next) {
    let d = el.dial;
    if (!d) {
      const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); el.prepend(canvas);
      d = el.dial = { el, canvas, at: null, off: 0, color: [82, 98, 107], phase: 0, t: Math.random() * 60, lit: 0,
        dots: Array.from({ length: 64 }, () => ({ a: Math.random() * TAU, r: .5 + .48 * Math.sqrt(Math.random()), s: .4 + Math.random(), v: (Math.random() - .5) * .16, p: Math.random() * TAU })) };
      dials.add(d);
      if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => wake()).observe(canvas);
    }
    d.next = next; wake();
  }
  function wake() { if (calm.matches) { for (const d of dials) if (visible(d)) paint(d, 9); return; } if (!raf) { before = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = before ? Math.min(.1, (now - before) / 1000) : .016; before = now; raf = 0;
    let any = false; for (const d of dials) if (d.next && visible(d)) { paint(d, dt); any = true; }
    if (any && !calm.matches) raf = requestAnimationFrame(frame);
  }
  function paint(d, dt) {
    const { value, min, max, from, to, color, off = 0, beat = 0, tint } = d.next, idle = value === null, w = d.canvas.offsetWidth, h = d.canvas.offsetHeight, k = Math.min(2, devicePixelRatio || 1);
    if (d.canvas.width !== Math.round(w * k)) d.canvas.width = Math.round(w * k); if (d.canvas.height !== Math.round(h * k)) d.canvas.height = Math.round(h * k);
    const ease = 1 - Math.exp(-dt * 5), slow = 1 - Math.exp(-dt * 3), aim = clamp(idle ? min : value, min, max), want = rgb(idle ? "var(--rest)" : color);
    d.at = d.at === null ? min : d.at; d.at += (aim - d.at) * ease; d.off += ((idle ? 0 : clamp(off, 0, 1)) - d.off) * slow; d.lit += ((idle ? 0 : 1) - d.lit) * slow; d.color = d.color.map((c, i) => c + (want[i] - c) * slow);
    d.t += dt * (.35 + d.off * 1.5); d.phase = beat ? (d.phase + dt * beat / 60) % 1 : 0;
    const g = d.canvas.getContext("2d"), R = w * .49, good = rgb("var(--good)"), white = [255, 255, 255], grey = rgb("var(--rest)");
    g.setTransform(k, 0, 0, k, w / 2 * k, w * .5 * k); g.clearRect(-w, -w, 2 * w, 2 * w); g.lineCap = "round";
    const angle = v => -SWEEP + 2 * SWEEP * (clamp(v, min, max) - min) / (max - min), px = (a, r) => [r * Math.sin(a), -r * Math.cos(a)];

    /* Doelvak: gestippeld, net als het normale bereik in de andere grafieken */
    const a1 = angle(from), a2 = angle(to), mid = (from + to) / 2;
    g.beginPath(); g.arc(0, 0, R * .985, a1 - Math.PI / 2, a2 - Math.PI / 2); g.arc(0, 0, R * .775, a2 - Math.PI / 2, a1 - Math.PI / 2, true); g.closePath();
    g.fillStyle = ink(good, .1); g.fill(); g.setLineDash([w * .008, w * .01]); g.lineWidth = Math.max(1, w * .003); g.strokeStyle = ink(good, .75); g.stroke(); g.setLineDash([]);

    /* Streepjes, met een golf op de plek van je waarde */
    const N = 131, step = (max - min) / (N - 1), low = Math.min(d.at, mid), high = Math.max(d.at, mid);
    for (let i = 0; i < N; i++) {
      const v = min + i * step, a = angle(v), near = Math.exp(-(((v - d.at) / (step * 5)) ** 2)) * d.lit, inside = v >= from && v <= to, on = d.lit > .05 && v >= low - step / 2 && v <= high + step / 2;
      const c = on ? d.color : inside ? good : tint ? rgb(tint(v)) : grey, alpha = on ? (.45 + .55 * near) * d.lit + .3 * (1 - d.lit) : inside ? .6 : .55 + near * .45;
      g.strokeStyle = ink(c, alpha); g.lineWidth = w * (.0042 + .0016 * near); g.beginPath(); g.moveTo(...px(a, R * (.81 - .03 * near))); g.lineTo(...px(a, R * (.865 + .085 * near))); g.stroke();
    }
    /* Waar je nu zit */
    if (d.lit > .05) { const a = angle(d.at); g.shadowColor = ink(d.color, .9); g.shadowBlur = w * .03 * k; g.strokeStyle = ink(white, d.lit); g.lineWidth = w * .012; g.beginPath(); g.moveTo(...px(a, R * .77)); g.lineTo(...px(a, R * .985)); g.stroke(); g.shadowBlur = 0; }

    /* De bol */
    const thump = beat ? .022 * Math.exp(-7 * d.phase) : 0, base = R * .685 * (1 + thump), wild = .006 + .05 * d.off, t = d.t;
    const edge = a => base * (1 - wild + wild * (.55 * Math.sin(2 * a + t) + .3 * Math.sin(3 * a - 1.3 * t) + .3 * Math.sin(5 * a + 1.9 * t) * d.off));
    g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU; g[i ? "lineTo" : "moveTo"](...px(a, edge(a))); } g.closePath();
    const glow = g.createRadialGradient(0, 0, base * .42, 0, 0, base * 1.02); glow.addColorStop(0, ink(d.color, 0)); glow.addColorStop(.62, ink(d.color, .1)); glow.addColorStop(1, ink(d.color, .42 + thump * 9));
    g.fillStyle = "rgba(12,17,20,.55)"; g.fill(); g.fillStyle = glow; g.fill(); g.lineWidth = w * .004; g.strokeStyle = ink(d.color, .9); g.stroke();
    const light = d.color.map(c => c + (255 - c) * .45);
    for (const q of d.dots) { q.a += q.v * dt * (1 + d.off * 3); const r = edge(q.a) * clamp(q.r + .02 * Math.sin(t * 1.4 + q.p), 0, .97), fade = clamp((q.r - .5) * 2.6, 0, 1) * (.45 + .4 * Math.sin(t * 1.7 + q.p)); if (fade <= .02) continue; g.fillStyle = ink(light, fade * (.35 + .65 * d.lit)); g.beginPath(); g.arc(...px(q.a, r), w * .0042 * q.s, 0, TAU); g.fill(); }
  }

  /* ---- Liniaal ---- fijne streepjes met een doelvak en een witte aanwijzer.
     ruler(el, { label, min, max, value, tag, box: [van, tot], names: [{ at, text, now }], color: v => kleur, height: v => 0 tot 1, spread }) */
  function ruler(el, { label, min, max, value, tag = "", box, names = [], color = () => "var(--text)", height = () => .55, spread }) {
    const W = 310, x = v => 2 + (clamp(v, min, max) - min) / (max - min) * (W - 4), N = 78, H = 46, top = 20, at = x(value), end = at < 40 ? "start" : at > W - 40 ? "end" : "middle";
    const ticks = Array.from({ length: N }, (_, i) => { const v = min + i / (N - 1) * (max - min), len = height(v) * H, o = spread ? Math.max(.16, Math.exp(-(((v - value) / spread) ** 2))) : 1; return `<path d="M${n1(x(v))} ${top + H}v${n1(-len)}" style="stroke:${color(v)}" opacity="${o.toFixed(2)}"/>`; }).join("");
    el.innerHTML = `<svg class="chart ruler" role="img" aria-label="${label}" viewBox="0 0 ${W} ${top + H + 18}" fill="none">${box ? `<rect class="usual" x="${n1(x(box[0]))}" y="${top - 2}" width="${n1(x(box[1]) - x(box[0]))}" height="${H + 4}" rx="3"/>` : ""}<g stroke-width="1.6" stroke-linecap="round">${ticks}</g><path d="M${n1(at)} ${top - 4}V${top + H}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><text class="tag" x="${n1(at)}" y="11" text-anchor="${end}">${tag}</text>${names.map(n => `<text class="${n.now ? "now" : ""}" x="${n1(x(n.at))}" y="${top + H + 15}" text-anchor="middle">${n.text}</text>`).join("")}</svg>`;
  }

  /* ---- Staven per week ---- met een lijn op je gemiddelde. Wijs een staaf aan of tik erop: de rest dimt en onpick krijgt het nummer (null = weer los). */
  function bars(el, { label, items, avg, onpick }) {
    const top = Math.max(1, avg || 0, ...items.map(b => b.value)) * 1.02, last = items.length - 1;
    el.className = "wbars"; el.setAttribute("role", "group"); el.setAttribute("aria-label", label);
    el.innerHTML = `<div class="cols">${items.map((b, i) => `<button type="button" data-n="${i}" class="${i === last ? "now" : ""}" aria-label="${b.title}: ${b.value}"><span class="room"><b>${b.value}</b><i style="height:${b.value ? Math.max(2, b.value / top * 100) : 0}%"></i></span><span class="day">${b.name}</span></button>`).join("")}</div>${avg ? `<div class="avg" aria-hidden="true"><i style="bottom:${avg / top * 100}%"><b>Gem.</b></i></div>` : ""}`;
    const choose = n => { el.classList.toggle("picking", n !== null); el.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === n)); onpick?.(n); };
    el.onpointerover = e => { const b = e.target.closest("button"); if (b) choose(Number(b.dataset.n)); }; el.onpointerleave = e => { if (e.pointerType === "mouse") choose(null); };
    el.onfocusin = e => { const b = e.target.closest("button"); if (b) choose(Number(b.dataset.n)); }; el.onfocusout = () => choose(null);
  }

  /* ---- Punten met een lijn ---- het laatste punt staat in een lichte kolom. points(el, { label, items: [{ name, value }] }) */
  function points(el, { label, items }) {
    const W = 310, H = 118, v = items.map(i => i.value), lo = Math.min(...v), span = Math.max(20, Math.max(...v) - lo), slot = W / items.length, last = items.length - 1;
    const P = v.map((q, i) => [slot * (i + .5), 78 - (q - lo) / span * 52]), line = P.map(p => p.map(n1).join()).join(" ");
    el.innerHTML = `<svg class="chart points" role="img" aria-label="${label}" viewBox="0 0 ${W} ${H}" fill="none"><rect class="today" x="${n1(P[last][0] - 18)}" y="0" width="36" height="${H}" rx="5"/><path class="grid" d="M0 26H${W}M0 78H${W}"/><polygon points="${n1(P[0][0])},96 ${line} ${n1(P[last][0])},96" fill="url(#fadePower)"/><polyline points="${line}" style="stroke:var(--data-1)" stroke-width="1.5"/>${P.map((p, i) => `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="3.4" style="stroke:var(--data-1);fill:${i === last ? "var(--text)" : "var(--solid)"}" stroke-width="1.6"/><text class="value${i === last ? " now" : ""}" x="${n1(p[0])}" y="${n1(p[1] - 9)}" text-anchor="middle">${v[i]}</text><text class="${i === last ? "now" : ""}" x="${n1(p[0])}" y="112" text-anchor="middle">${items[i].name}</text>`).join("")}</svg>`;
  }

  /* ---- Zones ---- per zone het deel van de tijd, met een gestippeld vak voor wat normaal is voor jou. usual: [[van, tot], ...] in delen van 1, of null */
  const zones = ({ secs, ranges, usual, format }) => {
    const total = secs.reduce((a, b) => a + b, 0);
    return `<div class="zonelist">${secs.map((s, i) => { const share = total ? s / total : 0, u = usual?.[i]; return `<div class="zoneline" style="--c:var(--zone-${i + 1});--t:var(--tone-${i + 1})"><span>Zone ${i + 1}</span><span class="muted">${ranges?.[i] || ""}</span><b class="share">${Math.round(share * 100)}%</b><b class="number">${format(s)}</b><span class="lane"><i style="width:${n1(share * 100)}%"></i>${u && u[1] > .005 ? `<em style="left:${n1(u[0] * 100)}%;width:${n1(Math.max(1.2, (u[1] - u[0]) * 100))}%"></em>` : ""}</span></div>`; }).join("")}</div>`;
  };
  /* Het middelste deel (van een kwart tot driekwart) van eerdere verdelingen; te weinig gegevens geeft null. */
  const usual = (lists, least) => {
    const good = lists.map(l => [l, l.reduce((a, b) => a + b, 0)]).filter(q => q[1] > 0); if (good.length < least) return null;
    return good[0][0].map((_, i) => { const v = good.map(([l, t]) => l[i] / t).sort((a, b) => a - b), q = f => { const p = f * (v.length - 1), a = Math.floor(p); return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (p - a); }; return [q(.25), q(.75)]; });
  };
  return { dial, ruler, bars, points, zones, usual };
})();
