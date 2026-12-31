import React, { useId, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Penyegar } from './akhir.jsx';
import { project } from './camera.js';
import { BASAH } from './parts.jsx';

const MAKS = 24;
// Tepi genangan yang sama untuk shader dan untuk topeng SVG
const TEPI = [[2, 0.16], [3, 0.1], [5, 0.055], [8, 0.03]];
const jari = ({ x, z, r }, a) => r * TEPI.reduce((s, [n, k]) => s + k * Math.sin(n * a + n * (x * 1.7 + z * 2.3)), 1);

export const Basahi = ({ nilai }) => { useLayoutEffect(() => { BASAH.value = nilai; }); return null; };

// Lapisan air di atas tanah: gelap dan agak mengilap di mana-mana, memantul jelas di genangan.
const AIR = {
  name: 'air',
  uniforms: Object.fromEntries(['color', 'tDiffuse', 'textureMatrix', 't', 'basah', 'hujan', 'kilat', 'langit', 'kilau', 'genangan', 'jumlah'].map((k) => [k, { value: null }])),
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vPantul;
    varying vec3 vDunia;
    void main() {
      vPantul = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vDunia = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 genangan[${MAKS}], langit, kilau;
    uniform float t, basah, hujan, kilat;
    uniform int jumlah;
    varying vec4 vPantul;
    varying vec3 vDunia;
    float acak(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float halus(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(acak(vec3(i, 1.0)), acak(vec3(i + vec2(1, 0), 1.0)), f.x), mix(acak(vec3(i + vec2(0, 1), 1.0)), acak(vec3(i + vec2(1, 1), 1.0)), f.x), f.y);
    }
    // cincin riak: satu tetes per petak, tempatnya diundi lagi setiap putaran; xy = kemiringan air, z = terang cincin
    vec3 riak(vec2 p, float petak, float benih) {
      vec2 q = p / petak, i = floor(q);
      float h = acak(vec3(i, benih)), s = t / (0.7 + 0.5 * h) + h * 7.0, n = floor(s), u = s - n;
      if (acak(vec3(i, benih + n)) > 0.7 * hujan) return vec3(0.0);
      vec2 d = fract(q) - 0.5 - 0.22 * (vec2(acak(vec3(i.yx, n)), acak(vec3(i, n + 3.0))) - 0.5);
      float l = length(d), g = (l - 0.38 * u) * 26.0, a = exp(-g * g) * (1.0 - u) * step(l, 0.39);
      return vec3(normalize(d + 1e-4) * -g * a, a);
    }
    void main() {
      float tepi = 0.0;
      for (int i = 0; i < ${MAKS}; i++) {
        if (i >= jumlah) break;
        vec2 d = vDunia.xz - genangan[i].xy;
        float a = atan(d.y, d.x), f = genangan[i].x * 1.7 + genangan[i].y * 2.3;
        float r = genangan[i].z * (1.0 ${TEPI.map(([n, k]) => `+ ${k.toFixed(2)} * sin(${n.toFixed(1)} * (a + f))`).join(' ')});
        tepi = max(tepi, 1.0 - length(d) / r);
      }
      vec3 mata = cameraPosition - vDunia;
      float jarak = length(mata), tegak = mata.y / jarak, dekat = 1.0 - smoothstep(16.0, 60.0, jarak);
      float air = smoothstep(0.0, 0.13, tepi) * smoothstep(0.2, 0.9, basah);
      vec3 r = (riak(vDunia.xz, 0.95, 1.0) + riak(vDunia.xz + 0.37, 0.6, 5.0)) * step(0.001, hujan) * (1.0 - smoothstep(12.0, 34.0, jarak));
      vec2 uv = vPantul.xy / vPantul.w, gelombang = r.xy * 0.011 + 0.0012 * vec2(sin(vDunia.z * 5.0 + t * 1.7), cos(vDunia.x * 4.0 + t * 1.3));
      vec3 jernih = texture2D(tDiffuse, uv + gelombang * air).rgb;
      // tanah lembap memantul kabur dan memanjang ke arah penonton
      vec3 kabur = (textureLod(tDiffuse, uv, 3.0) + textureLod(tDiffuse, uv + vec2(0.004, 0.03), 4.0) + textureLod(tDiffuse, uv + vec2(-0.004, 0.075), 4.5)).rgb / 3.0;
      float fresnel = pow(1.0 - tegak, 3.0), bercak = 0.45 + 0.75 * halus(vDunia.xz * 0.9);
      // di siang hari dinding terang membuat air tampak seperti susu, jadi pantulannya diredam ke biru langit; malam tidak berubah
      float siang = smoothstep(0.06, 0.2, dot(langit, vec3(0.2126, 0.7152, 0.0722)));
      vec3 permukaan = mix(mix(jernih, langit, 0.2), mix(jernih * vec3(0.36, 0.46, 0.62), langit * vec3(0.4, 0.55, 0.85), 0.35), siang);
      vec3 warna = mix(kabur, permukaan + kilau * 0.012, air);
      float pantul = mix(basah * bercak * (0.1 + 0.32 * fresnel) * dekat, 0.42 + 0.5 * fresnel, air);
      float gelap = mix(basah * 0.36 * (0.75 + 0.35 * halus(vDunia.xz * 0.45 + 9.0)), 0.5, air);
      // bibir air menangkap cahaya, supaya genangan tampak sebagai air dan bukan lubang
      float bibir = smoothstep(0.01, 0.06, tepi) * (1.0 - smoothstep(0.06, 0.16, tepi)) * smoothstep(0.2, 0.9, basah) * smoothstep(0.35, 0.75, halus(vDunia.xz * 1.6 + 3.0));
      vec3 cahaya = sqrt(kilau) * (0.13 * bibir + r.z * (0.2 * air + 0.05 * basah)) * (1.0 + kilat);
      gl_FragColor = vec4(warna, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      // warna sudah dikalikan alpha
      gl_FragColor = vec4(gl_FragColor.rgb * pantul + cahaya, 1.0 - (1.0 - pantul) * (1.0 - gelap));
    }`,
};

// Mencari tanah latar lewat namanya (lihat kontrak latar), jadi latar tidak perlu tahu apa-apa tentang hujan.
export const TanahBasah = ({ t, cuaca, kilat, langit, kilau, genangan = [], onKering }) => {
  const tempat = useRef(), air = useRef();
  useLayoutEffect(() => {
    let akar = tempat.current;
    while (akar.parent) akar = akar.parent;
    const lantai = akar.getObjectByName('lantai');
    if (!lantai) { onKering(); return undefined; }
    lantai.updateWorldMatrix(true, false);
    const kotak = new THREE.Box3().setFromObject(lantai), s = kotak.getSize(new THREE.Vector3()), p = kotak.getCenter(new THREE.Vector3());
    const r = new Reflector(new THREE.PlaneGeometry(s.x, s.z), { textureWidth: 540, textureHeight: 960, multisample: 0, shader: AIR });
    const { texture } = r.getRenderTarget();
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    Object.assign(r.material, { transparent: true, premultipliedAlpha: true, depthWrite: false });
    r.position.set(p.x, kotak.max.y + 0.015, p.z);
    r.rotation.x = -Math.PI / 2;
    r.renderOrder = -1;
    air.current = r;
    tempat.current.add(r);
    return () => { r.removeFromParent(); r.geometry.dispose(); r.dispose(); air.current = null; };
  }, []);
  useLayoutEffect(() => {
    const u = air.current?.material.uniforms;
    if (!u) return;
    const isi = genangan.slice(0, MAKS);
    Object.assign(u.genangan, { value: Array.from({ length: MAKS }, (_, i) => new THREE.Vector3(isi[i]?.x ?? 0, isi[i]?.z ?? 0, isi[i]?.r ?? 1)) });
    u.jumlah.value = isi.length;
    u.t.value = t; u.basah.value = cuaca.basah; u.hujan.value = cuaca.hujan; u.kilat.value = kilat;
    u.langit.value = new THREE.Color(langit);
    u.kilau.value = new THREE.Color(kilau);
  });
  return <group ref={tempat} />;
};

// Tokoh adalah SVG di atas kanvas, jadi bayangan cerminnya digambar terpisah: dibalik di telapak kaki, jelas di genangan, samar di tanah basah.
export const PantulanTokoh = ({ cam, x, z, basah, genangan = [], children }) => {
  const id = useId(), kaki = project(cam, x, z), bawah = project(cam, x, z, -4), tegak = (bawah.y - kaki.y) / (400 * kaki.s);
  const tepi = genangan.map((g) => `M${Array.from({ length: 36 }, (_, i) => {
    const a = (i / 18) * Math.PI, r = 0.95 * jari(g, a), q = project(cam, g.x + Math.cos(a) * r, g.z + Math.sin(a) * r);
    return q.s > 0 && q.s < 60 ? `${q.x.toFixed(1)} ${q.y.toFixed(1)}` : null;
  }).filter(Boolean).join('L')}Z`).filter((d) => d.length > 40);
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={kaki.y} y2={kaki.y + 330 * kaki.s}><stop offset="0" stopColor="#fff" stopOpacity={0.24 * basah} /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920">
          <rect y={kaki.y - 30} width="1080" height="1920" fill={`url(#${id}g)`} />
          {basah > 0.2 && tepi.map((d, i) => <path key={i} d={d} fill="#fff" fillOpacity={0.62 * Math.min(1, basah)} />)}
        </mask>
      </defs>
      <Penyegar />
      <g mask={`url(#${id})`} style={{ filter: 'blur(1.6px)' }}><g transform={`translate(${kaki.x} ${kaki.y}) scale(${kaki.s} ${-kaki.s * tegak})`}>{children}</g></g>
    </svg>
  );
};
