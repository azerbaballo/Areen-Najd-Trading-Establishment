// Signature drawing box, shared by the admin page and the client portal.
export class SigPad {
  constructor(canvas) {
    this.cv = canvas; this.value = ""; this.drawing = false;
    canvas.addEventListener("pointerdown", e => { this.drawing = true; this.cv.setPointerCapture(e.pointerId); this.last = this.pt(e); this.dot(this.last); });
    canvas.addEventListener("pointermove", e => { if (!this.drawing) return; const p = this.pt(e); this.line(this.last, p); this.last = p; });
    const end = () => { if (!this.drawing) return; this.drawing = false; this.value = this.export(); };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointerleave", end); canvas.addEventListener("pointercancel", end);
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }
  resize() {
    const r = this.cv.getBoundingClientRect(); if (!r.width) return;
    const d = window.devicePixelRatio || 1;
    this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d);
    this.c = this.cv.getContext("2d"); this.c.setTransform(d, 0, 0, d, 0, 0);
    this.c.strokeStyle = this.c.fillStyle = "#0b2a6b"; this.c.lineWidth = 2.2; this.c.lineCap = this.c.lineJoin = "round";
    this.show(this.value);
  }
  pt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  dot(p) { this.c.beginPath(); this.c.arc(p.x, p.y, 1.1, 0, Math.PI * 2); this.c.fill(); }
  line(a, b) { this.c.beginPath(); this.c.moveTo(a.x, a.y); this.c.lineTo(b.x, b.y); this.c.stroke(); }
  clear() { this.value = ""; if (!this.c) return; this.c.save(); this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.cv.width, this.cv.height); this.c.restore(); }
  show(src) {
    this.clear(); this.value = src || ""; if (!src || !this.c) return;
    const img = new Image();
    img.onload = () => {
      const r = this.cv.getBoundingClientRect();
      const k = Math.min((r.width - 20) / img.width, (r.height - 16) / img.height, 1);
      this.c.drawImage(img, 10, (r.height - img.height * k) / 2, img.width * k, img.height * k);
    };
    img.src = src;
  }
  export() { // crop to the ink and return a PNG data URL
    const { width: w, height: h } = this.cv, d = this.c.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return "";
    const pad = 4; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext("2d").drawImage(this.cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  }
}
