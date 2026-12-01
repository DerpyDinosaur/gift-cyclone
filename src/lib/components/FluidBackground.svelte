<div class="fixed top-0 left-0 w-full h-full -z-10" aria-hidden="true">
  <canvas
    bind:this={canvas}
    style="display:block;width:100%;height:100%"
    class="{isReady ? 'opacity-100' : 'opacity-0'} transition duration-400 ease-in"
  ></canvas>
</div>

<script>
  import { onMount } from 'svelte';

  let {
    isReady = $bindable(false),
    /** Animation speed multiplier. 0 = static. */
    speed = 0.3,
    /** Frame cap. The motion is slow, so 30fps looks identical and halves GPU work. */
    fps = 30,
    /** Max device pixels per CSS pixel. The pattern is soft, so 1 looks the same as retina at a fraction of the cost. */
    maxPixelRatio = 1,
    /** Zoom. 1 = original; higher = bigger, calmer shapes. */
    size = 3,
    /** Swirl strength. 4 = original; lower = less twisty, less busy. */
    warp = 2.5
  } = $props();

  let canvas = $state();
  let redraw = null;

  // Redraw when size or warp change (the animated loop picks them up anyway).
  $effect(() => {
    size; warp;
    redraw?.();
  });

  // Ken Perlin's reference permutation table (same as the original CPU version).
  const PERM = new Uint8Array([151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180]);

  const SCALE = 0.003; // noise units per CSS pixel, as in the original

  const VERT = `
    attribute vec2 a_pos;
    void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
  `;

  // A direct port of the original noise / fbm / pattern / palette code.
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif

    uniform sampler2D u_perm;   // 256x1 permutation table
    uniform vec2  u_res;        // drawing-buffer size in device pixels
    uniform float u_pxRatio;    // device pixels per CSS pixel
    uniform float u_scale;
    uniform float u_time;
    uniform float u_warp;

    float perm(float i) {
      return floor(texture2D(u_perm, vec2((mod(i, 256.0) + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5);
    }

    float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

    float grad(float hash, float x, float y) {
      float h = mod(hash, 4.0);
      float u = h < 2.0 ? x : y;
      float v = h < 2.0 ? y : x;
      return (mod(h, 2.0) >= 1.0 ? -u : u) + (h >= 2.0 ? -2.0 * v : 2.0 * v);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = p - i;
      float X = mod(i.x, 256.0);
      float Y = mod(i.y, 256.0);
      float u = fade(f.x);
      float v = fade(f.y);
      float a = perm(X) + Y;
      float b = perm(X + 1.0) + Y;
      return mix(
        mix(grad(perm(a),       f.x,       f.y), grad(perm(b),       f.x - 1.0, f.y),       u),
        mix(grad(perm(a + 1.0), f.x,       f.y - 1.0), grad(perm(b + 1.0), f.x - 1.0, f.y - 1.0), u),
        v);
    }

    float fbm(vec2 p, int octaves) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;
      for (int i = 0; i < 6; i++) {
        if (i >= octaves) break;
        value += amplitude * noise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }

    void main() {
      // Top-left origin in CSS pixels, matching the 2D canvas version.
      vec2 css = vec2(gl_FragCoord.x - 0.5, u_res.y - gl_FragCoord.y - 0.5) / u_pxRatio;
      vec2 p = css * u_scale;
      float t = u_time;

      vec2 q = vec2(fbm(p + vec2(0.0, 0.0 + t * 0.1), 4),
                    fbm(p + vec2(5.2, 1.3 + t * 0.1), 4));
      vec2 r = vec2(fbm(p + u_warp * q + vec2(1.7, 9.2 + t * 0.15), 4),
                    fbm(p + u_warp * q + vec2(8.3, 2.8 + t * 0.15), 4));
      float f = fbm(p + u_warp * r, 5);

      float t1 = (f + 1.0) * 0.5;
      float t2 = length(q) * 0.5;
      float t3 = (r.y + 1.0) * 0.5;

      vec3 c;
      if (t1 < 0.4) {
        c = vec3(26.0, 77.0, 46.0) + t2 * vec3(50.0, 80.0, 30.0);           // forest green
      } else if (t1 < 0.6) {
        float m = (t1 - 0.4) * 5.0;                                         // transition
        c = mix(vec3(26.0, 77.0, 46.0), vec3(139.0, 26.0, 26.0), m) + t3 * vec3(40.0, 20.0, 0.0);
      } else {
        c = vec3(139.0, 26.0, 26.0) + t3 * vec3(80.0, 50.0, 32.0);          // red
      }

      float highlight = max(0.0, q.x * q.y) * 100.0;                       // gold
      c += highlight * vec3(1.0, 0.7, 0.2);
      c.rg += r.x * vec2(30.0, 20.0);

      gl_FragColor = vec4(clamp(c, 0.0, 255.0) / 255.0, 1.0);
    }
  `;

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let gl = null;
    let prog = null;
    let uniforms = {};
    let raf = 0;
    let lastFrame = 0;
    let elapsed = 0;          // animation time in seconds (only advances while animating)
    let lastNow = 0;
    let destroyed = false;

    const shouldAnimate = () => speed > 0 && !reducedMotion.matches;

    // ---------- WebGL path ----------
    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('ChristmasBackground shader error:', gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    }

    function initGL() {
      gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'low-power' });
      if (!gl) return false;

      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;

      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);

      // Full-screen triangle
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      // Permutation table as a 256x1 texture
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, PERM);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      uniforms = {
        perm: gl.getUniformLocation(prog, 'u_perm'),
        res: gl.getUniformLocation(prog, 'u_res'),
        pxRatio: gl.getUniformLocation(prog, 'u_pxRatio'),
        scale: gl.getUniformLocation(prog, 'u_scale'),
        time: gl.getUniformLocation(prog, 'u_time'),
        warp: gl.getUniformLocation(prog, 'u_warp')
      };
      gl.uniform1i(uniforms.perm, 0);
      return true;
    }

    function pixelRatio() {
      return Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    }

    function sizeCanvas(ratio) {
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    function drawGL() {
      if (!gl || gl.isContextLost()) return;
      const ratio = pixelRatio();
      sizeCanvas(ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.pxRatio, canvas.width / canvas.clientWidth || ratio);
      gl.uniform1f(uniforms.time, elapsed);
      gl.uniform1f(uniforms.scale, SCALE / size);
      gl.uniform1f(uniforms.warp, warp);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!isReady) isReady = true;
    }

    function loop(now) {
      if (destroyed) return;
      raf = requestAnimationFrame(loop);
      const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.1) : 0; // clamp after tab switches
      lastNow = now;
      elapsed += dt * speed;
      if (now - lastFrame < 1000 / fps - 1) return;
      lastFrame = now;
      drawGL();
    }

    function start() {
      stop();
      if (shouldAnimate()) {
        lastNow = 0;
        raf = requestAnimationFrame(loop);
      } else {
        drawGL();
      }
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    // ---------- CPU fallback (no WebGL): one static frame at half resolution ----------
    function drawCPU() {
      const DOWNSAMPLE = 2; // keeps the one-off CPU render cheap; the browser upscales it
      sizeCanvas(1 / DOWNSAMPLE);
      const ctx = canvas.getContext('2d');
      if (!ctx) { isReady = true; return; }
      const { width, height } = canvas;
      const img = ctx.createImageData(width, height);
      const d = img.data;
      const P = new Uint8Array(512);
      for (let i = 0; i < 512; i++) P[i] = PERM[i & 255];
      const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
      const grad = (h, x, y) => { h &= 3; const u = h < 2 ? x : y, v = h < 2 ? y : x; return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v); };
      const noise = (x, y) => {
        const fx = Math.floor(x), fy = Math.floor(y);
        const X = fx & 255, Y = fy & 255; x -= fx; y -= fy;
        const u = fade(x), v = fade(y), a = P[X] + Y, b = P[X + 1] + Y;
        const l1 = grad(P[a], x, y) + u * (grad(P[b], x - 1, y) - grad(P[a], x, y));
        const l2 = grad(P[a + 1], x, y - 1) + u * (grad(P[b + 1], x - 1, y - 1) - grad(P[a + 1], x, y - 1));
        return l1 + v * (l2 - l1);
      };
      const fbm = (x, y, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2; a *= 0.5; } return s; };
      const lerp = (t, a, b) => a + t * (b - a);
      const t = elapsed;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const sc = DOWNSAMPLE * SCALE / size, W4 = warp;
          const px = x * sc, py = y * sc;
          const qx = fbm(px, py + t * 0.1, 4), qy = fbm(px + 5.2, py + 1.3 + t * 0.1, 4);
          const rx = fbm(px + W4 * qx + 1.7, py + W4 * qy + 9.2 + t * 0.15, 4);
          const ry = fbm(px + W4 * qx + 8.3, py + W4 * qy + 2.8 + t * 0.15, 4);
          const f = fbm(px + W4 * rx, py + W4 * ry, 5);
          const t1 = (f + 1) * 0.5, t2 = Math.sqrt(qx * qx + qy * qy) * 0.5, t3 = (ry + 1) * 0.5;
          let r, g, b;
          if (t1 < 0.4) { r = 26 + t2 * 50; g = 77 + t2 * 80; b = 46 + t2 * 30; }
          else if (t1 < 0.6) { const m = (t1 - 0.4) * 5; r = lerp(m, 26, 139) + t3 * 40; g = lerp(m, 77, 26) + t3 * 20; b = lerp(m, 46, 26); }
          else { r = 139 + t3 * 80; g = 26 + t3 * 50; b = 26 + t3 * 32; }
          const hl = Math.max(0, qx * qy) * 100;
          const i = (y * width + x) * 4;
          d[i] = r + hl + rx * 30; d[i + 1] = g + hl * 0.7 + rx * 20; d[i + 2] = b + hl * 0.2; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      isReady = true;
    }

    // ---------- wiring ----------
    const useGL = initGL();

    let resizeTimer = 0;
    function onResize() {
      if (useGL) {
        if (!raf) drawGL(); // animated loop picks up the new size on its own
      } else {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(drawCPU, 150);
      }
    }

    function onMotionChange() {
      if (useGL) start();
    }

    function onContextLost(e) {
      e.preventDefault();
      stop();
    }

    function onContextRestored() {
      if (initGL()) start();
    }

    if (useGL) {
      start();
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);
    } else {
      // No WebGL (or the shader failed to build): draw one static frame on the CPU.
      gl = null;
      drawCPU();
    }

    window.addEventListener('resize', onResize);
    redraw = onResize;
    reducedMotion.addEventListener('change', onMotionChange);

    return () => {
      destroyed = true;
      redraw = null;
      stop();
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      reducedMotion.removeEventListener('change', onMotionChange);
      canvas?.removeEventListener('webglcontextlost', onContextLost);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  });
</script>
