import * as THREE from "three";
import { DISTRICTS, type District } from "./antep";

import kaleImg from "@/assets/kale.jpg";
import bakirImg from "@/assets/bakircilar.jpg";
import baklavaImg from "@/assets/baklava.jpg";
import kebapImg from "@/assets/patlican.jpg";
import zeugmaImg from "@/assets/zeugma.jpg";


type EngineCallbacks = {
  onReady?: () => void;
  onProximity?: (d: District | null) => void;
  onInteract?: (d: District) => void;
  onProgress?: (loaded: number, total: number) => void;
};

const TEX_LOADER = new THREE.TextureLoader();
function loadTex(src: string, repeat?: [number, number]) {
  const t = TEX_LOADER.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

export class GazicityEngine {
  container: HTMLElement;
  renderer!: THREE.WebGLRenderer;
  scene!: THREE.Scene;
  camera!: THREE.PerspectiveCamera;
  clock = new THREE.Clock();
  raf = 0;

  velocity = new THREE.Vector3();
  direction = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  keys: Record<string, boolean> = {};
  canJump = true;
  isLocked = false;
  bobT = 0;
  baseY = 2.2;

  districtMeshes: { d: District; group: THREE.Group; ring: THREE.Mesh }[] = [];
  activeDistrict: District | null = null;

  particles: THREE.Points[] = [];
  flames: { mesh: THREE.Points }[] = [];
  drones: THREE.Mesh[] = [];
  birds: THREE.Mesh[] = [];
  bigTitle!: THREE.Sprite;
  clouds: THREE.Mesh[] = [];

  cb: EngineCallbacks;

  constructor(container: HTMLElement, cb: EngineCallbacks = {}) {
    this.container = container;
    this.cb = cb;
    this.init();
  }

  init() {
    const { container } = this;
    const w = container.clientWidth, h = container.clientHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", precision: "mediump" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.1));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Antep alacakaranlık — soğuk gökyüzü, sıcak ufuk
    this.scene.background = new THREE.Color(0x1a2238);
    this.scene.fog = new THREE.FogExp2(0x2a3550, 0.004);

    this.camera = new THREE.PerspectiveCamera(70, w / h, 0.1, 1500);
    this.camera.position.set(0, this.baseY, 28);

    this.buildSky();
    this.buildGround();
    this.buildLights();
    this.buildDistricts();
    this.buildAmbientFX();
    this.buildBigTitle();

    this.bindEvents();
    this.cb.onProgress?.(1, 1);
    this.cb.onReady?.();
    this.animate();
  }

  // ---------------- Sky / Ambience ----------------
  buildSky() {
    const skyGeo = new THREE.SphereGeometry(800, 16, 10);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color("#0a1024") },   // gece koyu mavi
        midColor: { value: new THREE.Color("#3b4e7a") },   // alacakaranlık mavi
        botColor: { value: new THREE.Color("#e8a268") },   // sıcak ufuk
        offset: { value: 60 },
        exponent: { value: 0.9 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorldPos=wp.xyz;
          gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform vec3 topColor,midColor,botColor; uniform float offset,exponent;
        varying vec3 vWorldPos;
        void main(){
          float h=normalize(vWorldPos+vec3(0.0,offset,0.0)).y;
          float t=max(h,0.0);
          vec3 col=mix(botColor,midColor,pow(t,exponent));
          col=mix(col,topColor,pow(t,2.0));
          gl_FragColor=vec4(col,1.0);
        }`,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // gerçek bulutlar (yumuşak)
    const cloudTex = this.makeRadialTexture("#dfe7f3", "#5a6a90", 0.55);
    for (let i = 0; i < 14; i++) {
      const g = new THREE.PlaneGeometry(100 + Math.random() * 80, 30 + Math.random() * 22);
      const m = new THREE.MeshBasicMaterial({
        map: cloudTex, transparent: true, opacity: 0.25 + Math.random() * 0.2,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const c = new THREE.Mesh(g, m);
      const ang = Math.random() * Math.PI * 2;
      const r = 220 + Math.random() * 320;
      c.position.set(Math.cos(ang) * r, 80 + Math.random() * 90, Math.sin(ang) * r);
      c.lookAt(0, c.position.y, 0);
      this.clouds.push(c);
      this.scene.add(c);
    }

    // uzaktaki dağlar / şehir silüeti (kahverengi yeşil)
    const silTex = this.makeSilhouetteTexture();
    const silMat = new THREE.MeshBasicMaterial({ map: silTex, transparent: true, depthWrite: false });
    const sil = new THREE.Mesh(new THREE.CylinderGeometry(360, 360, 80, 24, 1, true), silMat);
    sil.position.y = 30;
    this.scene.add(sil);
  }

  makeSilhouetteTexture() {
    const c = document.createElement("canvas");
    c.width = 4096; c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    // arka sıra (mor-mavi)
    const grad = ctx.createLinearGradient(0, 200, 0, 512);
    grad.addColorStop(0, "rgba(40,55,90,0.85)");
    grad.addColorStop(1, "rgba(15,25,45,1)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (let x = 0; x <= c.width; x += 40) {
      const y = 280 + Math.sin(x * 0.012) * 60 + Math.cos(x * 0.004) * 40 + (Math.random() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(c.width, 512); ctx.closePath(); ctx.fill();
    // ön sıra (daha koyu, küçük binalar)
    const grad2 = ctx.createLinearGradient(0, 380, 0, 512);
    grad2.addColorStop(0, "rgba(20,15,12,0.9)");
    grad2.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = grad2;
    ctx.beginPath(); ctx.moveTo(0, 512);
    let x = 0;
    while (x < c.width) {
      const w = 30 + Math.random() * 50;
      const h = 60 + Math.random() * 90;
      ctx.lineTo(x, 512 - h);
      ctx.lineTo(x + w, 512 - h);
      x += w;
    }
    ctx.lineTo(c.width, 512); ctx.closePath(); ctx.fill();
    // ışıklar
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = Math.random() > 0.3 ? "#ffd9a8" : "#ffb070";
      const px = Math.random() * c.width;
      const py = 460 + Math.random() * 40;
      ctx.fillRect(px, py, 2, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  makeRadialTexture(inner: string, outer: string, stop = 0.5) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, inner); g.addColorStop(stop, outer); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ---------------- Ground ----------------
  buildGround() {
    const size = 600, seg = 200;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      const ridge = Math.sin(x * 0.02) * Math.cos(z * 0.022) * 3;
      const noise = (Math.sin(x * 0.07 + z * 0.05) + Math.cos(z * 0.06 - x * 0.03)) * 0.5;
      let y = ridge + noise;
      if (dist > 150) y += (dist - 150) * 0.3;
      pos.setY(i, y);
    }
    geo.computeVertexNormals();

    // Toprak/çim dokusu (procedural)
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0x4a4030,
        roughness: 0.95,
        metalness: 0.0,
      }),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Yeşil çim halkası (Kale çevresi gibi)
    const grass = new THREE.Mesh(
      new THREE.RingGeometry(0, 180, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: this.makeGrassTex(),
        roughness: 0.95,
      }),
    );
    grass.position.y = 0.02;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Taş yol — merkezden çıkan geniş ışınsal patikalar + kenar şeritleri
    const stoneTex = this.makeStoneTex();
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.95 });
    DISTRICTS.forEach((d) => {
      const [x, , z] = d.position;
      const len = Math.sqrt(x * x + z * z);
      const ang = Math.atan2(x, z);
      // Ana yol (geniş, dokulu)
      const path = new THREE.Mesh(
        new THREE.PlaneGeometry(5, len).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: stoneTex.clone(), roughness: 0.9 }),
      );
      path.position.set(x / 2, 0.06, z / 2);
      path.rotation.y = ang;
      path.receiveShadow = true;
      this.scene.add(path);
      // Kaldırım kenarları (iki yan koyu şerit)
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.18, len),
          curbMat,
        );
        const ox = Math.cos(ang) * side * 2.7;
        const oz = -Math.sin(ang) * side * 2.7;
        curb.position.set(x / 2 + ox, 0.12, z / 2 + oz);
        curb.rotation.y = ang;
        this.scene.add(curb);
      }
      // Yol boyunca aydınlatma fenerleri
      const lampCount = Math.floor(len / 12);
      for (let i = 1; i <= lampCount; i++) {
        const t = i / (lampCount + 1);
        const px = x * t, pz = z * t;
        for (const side of [-1, 1]) {
          const ox = Math.cos(ang) * side * 3.2;
          const oz = -Math.sin(ang) * side * 3.2;
          const lx = px + ox, lz = pz + oz;
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.08, 4, 8),
            new THREE.MeshStandardMaterial({ color: 0x0a0a0a }),
          );
          post.position.set(lx, 2, lz); this.scene.add(post);
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0xffd6a0 }),
          );
          bulb.position.set(lx, 4, lz); this.scene.add(bulb);
          const pl = new THREE.PointLight(0xffd0a0, 0.9, 12, 2);
          pl.position.set(lx, 4, lz); this.scene.add(pl);
        }
      }
    });

    // Merkez meydan (dairesel taş zemin)
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: this.makeStoneTex(), roughness: 0.88 }),
    );
    plaza.position.y = 0.07;
    plaza.receiveShadow = true;
    this.scene.add(plaza);
    // Meydan kenarı halkası
    const plazaRim = new THREE.Mesh(
      new THREE.RingGeometry(14, 14.6, 64).rotateX(-Math.PI / 2),
      curbMat,
    );
    plazaRim.position.y = 0.13;
    this.scene.add(plazaRim);
  }


  makeGrassTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#2f3d1f"; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6000; i++) {
      const r = 40 + Math.random() * 30;
      const g = 70 + Math.random() * 50;
      const b = 30 + Math.random() * 20;
      ctx.fillStyle = `rgba(${r},${g},${b},${0.4 + Math.random() * 0.5})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    return tex;
  }

  makeStoneTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#2a2620"; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const off = y % 2 ? 16 : 0;
      const g = 80 + Math.random() * 50;
      ctx.fillStyle = `rgb(${g},${g - 10},${g - 20})`;
      ctx.fillRect(x * 32 + off, y * 32, 30, 30);
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.strokeRect(x * 32 + off, y * 32, 30, 30);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 12);
    return tex;
  }

  // ---------------- Lights ----------------
  buildLights() {
    const hemi = new THREE.HemisphereLight(0xb6c4e0, 0x2a2418, 0.7);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd9a8, 1.1);
    sun.position.set(80, 110, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 400;
    sun.shadow.camera.left = -200; sun.shadow.camera.right = 200;
    sun.shadow.camera.top = 200; sun.shadow.camera.bottom = -200;
    sun.shadow.bias = -0.0003;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x6aa0d8, 0.5);
    rim.position.set(-90, 60, -80);
    this.scene.add(rim);

    // Sokak fenerleri — merkez meydan
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 18;
      this.addLampPost(Math.cos(a) * r, Math.sin(a) * r);
    }
  }

  addLampPost(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 5, 8),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.7, roughness: 0.5 }),
    );
    pole.position.y = 2.5; g.add(pole);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd6a0 }),
    );
    lamp.position.y = 5; g.add(lamp);
    const pl = new THREE.PointLight(0xffd0a0, 1.2, 14, 2);
    pl.position.y = 5; g.add(pl);
    this.scene.add(g);
  }

  // ---------------- Big Title ----------------
  buildBigTitle() {
    const c = document.createElement("canvas");
    c.width = 2048; c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0, "#ffe1a8");
    grad.addColorStop(0.5, "#ffb56a");
    grad.addColorStop(1, "#ff6a4a");
    ctx.fillStyle = grad;
    ctx.font = "900 320px 'Cinzel', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "#ffb070"; ctx.shadowBlur = 60;
    ctx.fillText("GAZICITY", c.width / 2, c.height / 2);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,220,180,0.4)"; ctx.lineWidth = 4;
    ctx.strokeText("GAZICITY", c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.75,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(420, 105, 1);
    sprite.position.set(0, 150, -380);
    this.scene.add(sprite);
    this.bigTitle = sprite;
  }

  // ---------------- Districts ----------------
  buildDistricts() {
    for (const d of DISTRICTS) {
      const group = new THREE.Group();
      group.position.set(...d.position);
      // her bölgeyi merkeze döndür (giriş kapısı içe baksın)
      group.rotation.y = Math.atan2(-d.position[0], -d.position[2]);
      this.scene.add(group);

      switch (d.id) {
        case "kale":    this.buildCastle(group); break;
        case "bakir":   this.buildBazaar(group); break;
        case "baklava": this.buildBaklava(group); break;
        case "kebap":   this.buildKebab(group); break;
        case "zeugma":  this.buildZeugma(group); break;
        case "tech":    this.buildTech(group); break;
      }

      // Marker
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(5, 6.4, 64),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(d.accent),
          side: THREE.DoubleSide, transparent: true, opacity: 0.7,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15;
      group.add(ring);

      // Işık huzmesi
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 2.4, 80, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(d.accent),
          transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide, depthWrite: false,
        }),
      );
      beam.position.y = 40;
      group.add(beam);

      // İsim etiketi
      const label = this.makeLabelSprite(d.icon + "  " + d.name, d.accent);
      label.position.set(0, 22, 0);
      label.scale.set(26, 6.5, 1);
      group.add(label);

      this.districtMeshes.push({ d, group, ring });
    }
  }

  makeLabelSprite(text: string, color: string) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 256;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(10,12,20,0.6)";
    const r = 60, x = 20, y = 40, w = c.width - 40, h = c.height - 80;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff7ea"; ctx.font = "700 90px 'Inter', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = color; ctx.shadowBlur = 30;
    ctx.fillText(text, c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }

  // ============= GAZIANTEP KALESİ =============
  buildCastle(g: THREE.Group) {
    // Yeşil höyük (kalenin oturduğu tepe)
    const hillMat = new THREE.MeshStandardMaterial({
      map: this.makeGrassTex(), roughness: 0.95,
    });
    const hill = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 26, 9, 48),
      hillMat,
    );
    hill.position.y = 4.5;
    hill.receiveShadow = true;
    g.add(hill);

    // Tepenin altı taş istinat duvarı
    const baseStone = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 28, 3, 48),
      new THREE.MeshStandardMaterial({
        map: this.makeCastleStoneTex(), roughness: 0.95,
      }),
    );
    baseStone.position.y = 1.5;
    g.add(baseStone);

    // ===== SURLAR — dairesel duvar + dendanlar (mazgallar) =====
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.makeCastleStoneTex(), roughness: 0.92,
    });

    const WALL_R = 17;
    const WALL_H = 6;
    // ana sur duvarı
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(WALL_R, WALL_R + 0.6, WALL_H, 32, 1, true),
      wallMat,
    );
    wall.position.y = 9 + WALL_H / 2;
    wall.castShadow = wall.receiveShadow = true;
    g.add(wall);

    // iç sur (kale içi platformu)
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(WALL_R - 0.8, WALL_R - 0.8, 0.4, 32),
      wallMat,
    );
    inner.position.y = 9 + WALL_H + 0.2;
    g.add(inner);

    // Dendanlar (üstteki dişler)
    const denMat = wallMat;
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const dx = Math.cos(a) * (WALL_R + 0.2);
      const dz = Math.sin(a) * (WALL_R + 0.2);
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.2, 0.9),
        denMat,
      );
      tooth.position.set(dx, 9 + WALL_H + 0.8, dz);
      tooth.lookAt(0, tooth.position.y, 0);
      tooth.castShadow = true;
      g.add(tooth);
    }

    // ===== KULELER — 4 büyük burç =====
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const tx = Math.cos(a) * WALL_R;
      const tz = Math.sin(a) * WALL_R;
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.6, WALL_H + 4, 16),
        wallMat,
      );
      tower.position.set(tx, 9 + (WALL_H + 4) / 2, tz);
      tower.castShadow = true;
      g.add(tower);
      // kulede mazgal pencereleri
      for (let w = 0; w < 3; w++) {
        const slot = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 1.2, 0.3),
          new THREE.MeshBasicMaterial({ color: 0x0a0805 }),
        );
        const wa = (w / 3) * Math.PI * 2;
        slot.position.set(tx + Math.cos(wa) * 2.5, 9 + 3 + w * 0.2, tz + Math.sin(wa) * 2.5);
        slot.lookAt(tx, slot.position.y, tz);
        g.add(slot);
      }
      // kule dendanları
      for (let k = 0; k < 10; k++) {
        const ka = (k / 10) * Math.PI * 2;
        const tooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.9, 0.55),
          denMat,
        );
        tooth.position.set(tx + Math.cos(ka) * 2.45, 9 + WALL_H + 4 + 0.35, tz + Math.sin(ka) * 2.45);
        g.add(tooth);
      }
    }

    // ===== KALE KAPISI (ön yönde — kameraya bakar) =====
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.85 });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.6), gateMat);
    gate.position.set(0, 9 + 2, WALL_R + 0.1);
    g.add(gate);
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.4, 8, 16, Math.PI),
      wallMat,
    );
    arch.position.set(0, 9 + 4, WALL_R + 0.1);
    g.add(arch);

    // ===== BAYRAK DİREĞİ — Türk bayrağı, kale içinde =====
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a }),
    );
    pole.position.set(0, 9 + WALL_H + 6, 0); g.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 3.2, 16, 8),
      new THREE.MeshStandardMaterial({
        color: 0xe30a17, side: THREE.DoubleSide, roughness: 0.8,
        emissive: 0x4a0808, emissiveIntensity: 0.3,
      }),
    );
    flag.position.set(2.6, 9 + WALL_H + 9, 0);
    (flag as unknown as { __isFlag: boolean }).__isFlag = true;
    g.add(flag);

    // Çevre sokak fenerleri
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 32;
      const lx = Math.cos(a) * r, lz = Math.sin(a) * r;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.1, 5, 8),
        new THREE.MeshStandardMaterial({ color: 0x0a0a0a }),
      );
      post.position.set(lx, 2.5, lz); g.add(post);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe0a8 }),
      );
      bulb.position.set(lx, 5, lz); g.add(bulb);
      const pl = new THREE.PointLight(0xffd0a0, 1.4, 18, 2);
      pl.position.set(lx, 5, lz); g.add(pl);
    }

    // Ön spot — kaleyi aydınlat
    const spot = new THREE.SpotLight(0xfff0d0, 6, 60, Math.PI / 5, 0.5, 1);
    spot.position.set(0, 4, 30); spot.target.position.set(0, 14, 0);
    g.add(spot); g.add(spot.target);
    const spot2 = new THREE.SpotLight(0xffd0a0, 4, 60, Math.PI / 5, 0.5, 1);
    spot2.position.set(-22, 4, 18); spot2.target.position.set(0, 14, 0);
    g.add(spot2); g.add(spot2.target);
  }

  makeCastleStoneTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#6a5942"; ctx.fillRect(0, 0, 512, 512);
    // taş blokları
    for (let y = 0; y < 16; y++) {
      const off = (y % 2) * 16;
      for (let x = 0; x < 16; x++) {
        const g = 90 + Math.random() * 50;
        ctx.fillStyle = `rgb(${g + 20},${g + 5},${g - 20})`;
        ctx.fillRect(x * 32 + off, y * 32, 30, 30);
        ctx.strokeStyle = "rgba(20,15,8,0.6)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x * 32 + off, y * 32, 30, 30);
        // pürüz noktaları
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(${30 + Math.random() * 40},${20 + Math.random() * 30},10,0.3)`;
          ctx.fillRect(x * 32 + off + Math.random() * 28, y * 32 + Math.random() * 28, 2, 2);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    return tex;
  }


  // ============= BAKIRCILAR ÇARŞISI (Uzun Koridor) =============
  buildBazaar(g: THREE.Group) {
    const LEN = 70;   // koridor uzunluğu (Z ekseni boyunca)
    const W = 7;      // genişlik

    // Zemin — taş kaldırım
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, LEN).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: this.makeStoneTex(), roughness: 0.95,
      }),
    );
    floor.position.set(0, 0.05, 0);
    floor.receiveShadow = true;
    g.add(floor);

    // Kemerli çatı — yarım silindir saydam (cam panelli pasaj çatısı gibi)
    const roofMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8b8c8, metalness: 0.3, roughness: 0.15,
      transparent: true, opacity: 0.35, side: THREE.DoubleSide,
    });
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(W / 2 + 0.3, W / 2 + 0.3, LEN, 24, 1, true, 0, Math.PI),
      roofMat,
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 4.5;
    g.add(roof);

    // Çatı kemer iskeleti (her 5m'de demir kemer)
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, metalness: 0.7, roughness: 0.5 });
    for (let z = -LEN / 2; z <= LEN / 2; z += 5) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(W / 2 + 0.35, 0.12, 6, 24, Math.PI),
        ironMat,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(0, 4.5, z);
      g.add(arch);
    }

    // İki yan duvar — sıralı dükkânlar
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.85 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6a5640, roughness: 0.9 });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xc8762e, metalness: 0.95, roughness: 0.2,
      emissive: 0x331505, emissiveIntensity: 0.3,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xc0c0c8, metalness: 0.95, roughness: 0.18,
    });

    // FOTOĞRAF DOKULU dükkân vitrinleri — gerçek çarşı fotoğrafı (her dükkân)
    const photoTex = loadTex(bakirImg);
    const photoMat = new THREE.MeshBasicMaterial({ map: photoTex });

    const stallCount = 6;
    for (let i = 0; i < stallCount; i++) {
      const z = -LEN / 2 + 6 + i * (LEN / stallCount);
      // sol ve sağ dükkân
      for (const side of [-1, 1]) {
        const x = side * (W / 2 + 0.6);
        // arka duvar
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 5, LEN / stallCount - 0.8),
          wallMat,
        );
        back.position.set(side * (W / 2 + 1.2), 2.5, z);
        back.castShadow = back.receiveShadow = true;
        g.add(back);

        // tezgah ahşap
        const counter = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.0, LEN / stallCount - 1.2),
          woodMat,
        );
        counter.position.set(x, 0.5, z);
        counter.castShadow = counter.receiveShadow = true;
        g.add(counter);

        // dükkân arka vitrin paneli — GERÇEK FOTOĞRAF
        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(LEN / stallCount - 1.0, 3.8),
          photoMat.clone(),
        );
        panel.position.set(side * (W / 2 + 0.55), 2.8, z);
        panel.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(panel);

        // bakır tabaklar yığını
        for (let j = 0; j < 4; j++) {
          const plate = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 0.08, 24),
            j % 2 ? copperMat : silverMat,
          );
          plate.position.set(x - side * 0.35, 1.2 + j * 0.1, z - 1);
          g.add(plate);
        }
        // bakır kazan
        const kazan = new THREE.Mesh(
          new THREE.SphereGeometry(0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          copperMat,
        );
        kazan.rotation.x = Math.PI;
        kazan.position.set(x - side * 0.3, 1.6, z + 0.5);
        g.add(kazan);

        // ibrik
        const ibrik = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.3, 0.6, 12),
          silverMat,
        );
        ibrik.position.set(x - side * 0.3, 1.4, z + 1.2);
        g.add(ibrik);

        // tavandan sarkan tencereler
        for (let h = 0; h < 3; h++) {
          const hang = new THREE.Mesh(
            new THREE.CylinderGeometry(0.25, 0.32, 0.45, 12),
            h % 2 ? silverMat : copperMat,
          );
          hang.position.set(x - side * 0.4, 4 - h * 0.05, z - 1 + h * 0.7);
          g.add(hang);
          const wire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6),
            ironMat,
          );
          wire.position.set(hang.position.x, hang.position.y + 0.4, hang.position.z);
          g.add(wire);
        }

        // sıcak nokta ışığı
        const sl = new THREE.PointLight(0xffc080, 1.5, 8, 2);
        sl.position.set(x, 3.5, z);
        g.add(sl);
      }
    }

    // Koridor başlangıç-bitiş tabelaları
    const signTex = this.makeSignTexture("BAKIRCILAR ÇARŞISI");
    for (const end of [-1, 1]) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(W + 1.5, 1.6),
        new THREE.MeshBasicMaterial({ map: signTex, transparent: true }),
      );
      sign.position.set(0, 5.6, end * (LEN / 2 + 0.1));
      sign.rotation.y = end > 0 ? Math.PI : 0;
      g.add(sign);
    }

    // Asılı renkli ampul zinciri (her iki yan boyunca)
    for (let z = -LEN / 2 + 2; z < LEN / 2; z += 1.5) {
      const c = z % 3 < 1 ? 0xff9050 : z % 3 < 2 ? 0xffd070 : 0x70ddff;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshBasicMaterial({ color: c }),
      );
      bulb.position.set(0, 5.2 + Math.sin(z * 0.6) * 0.2, z);
      g.add(bulb);
    }

    // Toz partikülleri lokal
    this.addLocalParticles(g, 240, 0xffe0b0, W, 5);
  }

  makeSignTexture(text: string) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 200;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(10,8,6,0.85)";
    ctx.fillRect(0, 30, c.width, c.height - 60);
    ctx.strokeStyle = "#c8762e"; ctx.lineWidth = 4;
    ctx.strokeRect(8, 38, c.width - 16, c.height - 76);
    ctx.fillStyle = "#ffd9a8";
    ctx.font = "700 80px 'Cinzel', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "#ffb070"; ctx.shadowBlur = 30;
    ctx.fillText(text, c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ============= BAKLAVA =============
  buildBaklava(g: THREE.Group) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a180a, roughness: 0.8 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xffe7a8, metalness: 0.1, roughness: 0.05,
      transmission: 0.6, transparent: true, opacity: 0.55, ior: 1.4,
    });

    // Hex altın platform
    const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 0.8, 6), dark);
    base.position.y = 0.4; g.add(base);

    // FOTOĞRAFLI MERKEZ VİTRİN — gerçek baklava
    const tex = loadTex(baklavaImg);
    const photoMat = new THREE.MeshBasicMaterial({ map: tex });
    const photoStand = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 1.5, 6), dark);
    photoStand.position.y = 1.5; g.add(photoStand);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      glass,
    );
    dome.position.y = 2.2; g.add(dome);

    // Gerçek baklava fotoğrafı 4 yüzde — dönen 4'lü panel
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), photoMat.clone());
      p.position.set(Math.cos(a) * 0.1, 2.6, Math.sin(a) * 0.1);
      p.rotation.y = -a + Math.PI / 2;
      (p as unknown as { __spin: boolean }).__spin = true;
      g.add(p);
    }
    // Altın çekirdek
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffc060, metalness: 0.9, roughness: 0.2,
        emissive: 0xff8a30, emissiveIntensity: 0.6,
      }),
    );
    core.position.y = 2.6;
    (core as unknown as { __spin: boolean }).__spin = true;
    g.add(core);
    const pl = new THREE.PointLight(0xffd97a, 2.5, 18, 2);
    pl.position.y = 4; g.add(pl);

    // Çevre stand'leri (uydu vitrinler, küçük foto)
    const around = [[7, 0], [-7, 0], [3.5, 6], [-3.5, 6], [3.5, -6], [-3.5, -6]];
    around.forEach(([x, z]) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 1.2, 6), dark);
      stand.position.set(x, 1.2, z); g.add(stand);
      const d2 = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        glass,
      );
      d2.position.set(x, 1.8, z); g.add(d2);
      // küçük foto
      const small = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), photoMat.clone());
      small.position.set(x, 2.2, z);
      (small as unknown as { __billboard: boolean }).__billboard = true;
      g.add(small);
      const pll = new THREE.PointLight(0xffd97a, 0.7, 8, 2);
      pll.position.set(x, 3.5, z); g.add(pll);
    });

    // Şeker partikülü
    this.addLocalParticles(g, 240, 0xffe7a8, 16, 14);
  }

  // ============= PATLICAN KEBABI (Tepsi) =============
  buildKebab(g: THREE.Group) {
    const stone = new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.85 });

    // Geniş ahşap masa (tepsi platformu)
    const table = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.5, 0.6, 32), wood);
    table.position.y = 0.9; table.receiveShadow = true; g.add(table);
    // 4 ayak
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.3, 1.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.9 }),
      );
      leg.position.set(Math.cos(a) * 6, 0.6, Math.sin(a) * 6); g.add(leg);
    }

    // Çelik tepsi
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0xcfcfcf, metalness: 0.95, roughness: 0.22,
    });
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.35, 48), trayMat);
    tray.position.y = 1.4; g.add(tray);
    // tepsi kenarı (yükseltilmiş bord)
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(5.35, 0.18, 12, 64),
      trayMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.62; g.add(rim);

    // Tepsi içinde GERÇEK patlıcan kebabı fotoğrafı
    const tex = loadTex(kebapImg);
    const photoTop = new THREE.Mesh(
      new THREE.CircleGeometry(5.05, 64),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    photoTop.rotation.x = -Math.PI / 2;
    photoTop.position.y = 1.59; g.add(photoTop);

    // Hafif sıcak buhar
    this.addFireParticles(g, 0, 1.7, 0, 160, 4);

    // Üst spot ışığı (tepsiyi vurgular)
    const top = new THREE.SpotLight(0xfff0d0, 5, 20, Math.PI / 5, 0.4, 1);
    top.position.set(0, 12, 0); top.target.position.set(0, 1.6, 0);
    g.add(top); g.add(top.target);

    // Etrafı aydınlatan sıcak sokak fenerleri
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const lx = Math.cos(a) * 11, lz = Math.sin(a) * 11;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.1, 5, 8),
        new THREE.MeshStandardMaterial({ color: 0x0a0a0a }),
      );
      post.position.set(lx, 2.5, lz); g.add(post);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe0a8 }),
      );
      bulb.position.set(lx, 5, lz); g.add(bulb);
      const pl = new THREE.PointLight(0xffc080, 1.6, 14, 2);
      pl.position.set(lx, 5, lz); g.add(pl);
    }
  }


  // ============= ZEUGMA =============
  buildZeugma(g: THREE.Group) {
    const polished = new THREE.MeshStandardMaterial({ color: 0x0a0a14, metalness: 0.5, roughness: 0.15 });

    // Zemin — Çingene Kızı mozaiği gerçek fotoğrafı
    const tex = loadTex(zeugmaImg);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(13, 64),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.12; g.add(floor);

    // Halka — siyah parlak
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(13, 14.5, 64).rotateX(-Math.PI / 2),
      polished,
    );
    ring.position.y = 0.13; g.add(ring);

    // 6 siyah pilon ile çevresinde holografik panel — her panelde mozaik fotoğrafı
    const photoMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 11;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 9, 16), polished);
      p.position.set(Math.cos(a) * r, 4.5, Math.sin(a) * r);
      g.add(p);

      const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.5), photoMat.clone());
      panel.position.set(Math.cos(a) * r * 0.78, 5.5, Math.sin(a) * r * 0.78);
      panel.lookAt(0, 5.5, 0);
      (panel as unknown as { __float: number }).__float = Math.random() * Math.PI * 2;
      g.add(panel);

      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 4.7),
        new THREE.MeshBasicMaterial({
          color: 0x5b8db8, transparent: true, opacity: 0.35,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      glow.position.copy(panel.position);
      glow.position.y -= 0.01;
      glow.lookAt(0, 5.5, 0);
      g.add(glow);
    }

    // Merkez — havada dönen mozaik (büyük portre)
    const portrait = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 5),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }),
    );
    portrait.position.y = 9;
    (portrait as unknown as { __spin: boolean }).__spin = true;
    g.add(portrait);
    const halo = new THREE.PointLight(0x8fc4e8, 2.5, 22, 2);
    halo.position.y = 9; g.add(halo);

    // Müze tarzı tavan ışıkları
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const sp = new THREE.SpotLight(0xeaf2ff, 3, 25, Math.PI / 6, 0.5, 1);
      sp.position.set(Math.cos(a) * 8, 14, Math.sin(a) * 8);
      sp.target.position.set(0, 0, 0);
      g.add(sp); g.add(sp.target);
    }
  }

  // ============= TEKNOLOJİ MERKEZİ =============
  buildTech(g: THREE.Group) {
    const neon = new THREE.MeshStandardMaterial({
      color: 0x0a1418, metalness: 0.8, roughness: 0.2,
      emissive: 0x4ad6ff, emissiveIntensity: 0.4,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x4ad6ff, transmission: 0.7, transparent: true, opacity: 0.6,
      roughness: 0.05, metalness: 0.4,
    });

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 0.5, 8), neon);
    plate.position.y = 0.25; g.add(plate);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(2, 22, 6), glass);
    spire.position.y = 11; g.add(spire);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0),
      new THREE.MeshBasicMaterial({ color: 0x7afff0 }));
    core.position.y = 11;
    (core as unknown as { __spin: boolean }).__spin = true;
    g.add(core);
    const coreL = new THREE.PointLight(0x4ad6ff, 3, 30, 2);
    coreL.position.y = 11; g.add(coreL);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 9;
      const h = 6 + Math.random() * 6;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.2), neon);
      tower.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      g.add(tower);
      const holo = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 1.2),
        new THREE.MeshBasicMaterial({
          color: 0x7afff0, transparent: true, opacity: 0.7,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        }),
      );
      holo.position.set(Math.cos(a) * r, h + 1.5, Math.sin(a) * r);
      holo.lookAt(0, h + 1.5, 0);
      (holo as unknown as { __float: number }).__float = Math.random() * Math.PI * 2;
      g.add(holo);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(12, 12.4, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7afff0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    );
    ring.position.y = 0.55; g.add(ring);

    for (let i = 0; i < 5; i++) {
      const drone = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.5, 0),
        new THREE.MeshStandardMaterial({
          color: 0x4ad6ff, emissive: 0x4ad6ff, emissiveIntensity: 1.5,
          metalness: 0.7, roughness: 0.3,
        }),
      );
      drone.position.set(Math.cos(i) * 8, 10 + Math.random() * 5, Math.sin(i) * 8);
      (drone as unknown as { __orbit: number }).__orbit = (i / 5) * Math.PI * 2;
      g.add(drone);
      this.drones.push(drone);
    }
  }

  // ---------------- FX ----------------
  addLocalParticles(g: THREE.Group, count: number, color: number, spread: number, height: number) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color, size: 0.08, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    g.add(pts);
    this.particles.push(pts);
  }

  addFireParticles(g: THREE.Group, x: number, y: number, z: number, count = 120, spread = 1.2) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x + (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = y + Math.random() * 2;
      pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
      vel[i] = 0.02 + Math.random() * 0.05;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xff7a3a, size: 0.25, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
      map: this.makeRadialTexture("#ffd07a", "#ff5a1a"),
    });
    const pts = new THREE.Points(geo, mat);
    (pts as unknown as { __fire: { vel: Float32Array; cx: number; cy: number; cz: number; spread: number } }).__fire = {
      vel, cx: x, cy: y, cz: z, spread,
    };
    g.add(pts);
    this.flames.push({ mesh: pts });
  }

  buildAmbientFX() {
    const count = 1000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 300;
      pos[i * 3 + 1] = Math.random() * 60;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 300;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xeaf2ff, size: 0.16, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false,
      map: this.makeRadialTexture("#ffffff", "#8ab0e0"),
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.particles.push(pts);

    // Kuşlar
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x0a0a10, side: THREE.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
        -0.6, 0, 0,   0.6, 0, 0,   0, 0.15, 0.4,
      ]), 3));
      bg.computeVertexNormals();
      const b = new THREE.Mesh(bg, birdMat);
      const a = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * 90;
      b.position.set(Math.cos(a) * r, 35 + Math.random() * 40, Math.sin(a) * r);
      const data = b as unknown as { __t: number; __r: number; __h: number; __spd: number };
      data.__t = a; data.__r = r; data.__h = b.position.y;
      data.__spd = 0.05 + Math.random() * 0.06;
      this.scene.add(b);
      this.birds.push(b);
    }
  }

  // ---------------- Events ----------------
  bindEvents() {
    window.addEventListener("resize", this.onResize);
    document.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("keyup", this.onKeyUp);
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("mousemove", this.onMouseMove);
    this.renderer.domElement.addEventListener("click", this.requestLock);
  }

  unbind() {
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("keydown", this.onKeyDown);
    document.removeEventListener("keyup", this.onKeyUp);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("mousemove", this.onMouseMove);
    this.renderer.domElement.removeEventListener("click", this.requestLock);
  }

  requestLock = () => { if (!this.isLocked) this.renderer.domElement.requestPointerLock(); };
  onLockChange = () => { this.isLocked = document.pointerLockElement === this.renderer.domElement; };
  onMouseMove = (e: MouseEvent) => {
    if (!this.isLocked) return;
    this.yaw -= e.movementX * 0.0022;
    this.pitch -= e.movementY * 0.0022;
    this.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.pitch));
  };
  onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === "KeyE" && this.activeDistrict) this.cb.onInteract?.(this.activeDistrict);
    if (e.code === "Space" && this.canJump) { this.velocity.y = 7; this.canJump = false; }
  };
  onKeyUp = (e: KeyboardEvent) => { this.keys[e.code] = false; };
  onResize = () => {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  // ---------------- Loop ----------------
  animate = () => {
    this.raf = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.updatePlayer(dt);
    this.updateWorld(t, dt);
    this.checkProximity();
    this.renderer.render(this.scene, this.camera);
  };

  updatePlayer(dt: number) {
    const speed = (this.keys["ShiftLeft"] || this.keys["ShiftRight"]) ? 22 : 11;
    const f = (this.keys["KeyW"] ? 1 : 0) - (this.keys["KeyS"] ? 1 : 0);
    const s = (this.keys["KeyD"] ? 1 : 0) - (this.keys["KeyA"] ? 1 : 0);
    this.direction.set(s, 0, -f).normalize();
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const dx = this.direction.x * cos + this.direction.z * sin;
    const dz = -this.direction.x * sin + this.direction.z * cos;
    const tvx = dx * speed, tvz = dz * speed;
    this.velocity.x += (tvx - this.velocity.x) * Math.min(1, dt * 8);
    this.velocity.z += (tvz - this.velocity.z) * Math.min(1, dt * 8);
    this.velocity.y -= 22 * dt;
    this.camera.position.x += this.velocity.x * dt;
    this.camera.position.z += this.velocity.z * dt;
    this.camera.position.y += this.velocity.y * dt;
    if (this.camera.position.y < this.baseY) {
      this.camera.position.y = this.baseY; this.velocity.y = 0; this.canJump = true;
    }
    const lim = 180;
    this.camera.position.x = Math.max(-lim, Math.min(lim, this.camera.position.x));
    this.camera.position.z = Math.max(-lim, Math.min(lim, this.camera.position.z));
    const moving = Math.abs(this.velocity.x) + Math.abs(this.velocity.z) > 1;
    if (moving && this.canJump) {
      this.bobT += dt * (speed > 15 ? 14 : 9);
      this.camera.position.y = this.baseY + Math.sin(this.bobT) * 0.08;
    } else this.bobT = 0;
    const q = new THREE.Quaternion();
    q.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    this.camera.quaternion.copy(q);
  }

  updateWorld(t: number, dt: number) {
    if (this.bigTitle) {
      this.bigTitle.position.y = 150 + Math.sin(t * 0.4) * 4;
      (this.bigTitle.material as THREE.SpriteMaterial).opacity = 0.6 + Math.sin(t * 0.8) * 0.1;
    }
    this.clouds.forEach((c, i) => {
      const a = Math.atan2(c.position.z, c.position.x) + dt * 0.01 * (i % 3 === 0 ? 1 : -1);
      const r = Math.sqrt(c.position.x ** 2 + c.position.z ** 2);
      c.position.x = Math.cos(a) * r; c.position.z = Math.sin(a) * r;
      c.lookAt(0, c.position.y, 0);
    });
    this.birds.forEach((b) => {
      const bd = b as unknown as { __t: number; __r: number; __h: number; __spd: number };
      bd.__t += dt * bd.__spd;
      b.position.x = Math.cos(bd.__t) * bd.__r;
      b.position.z = Math.sin(bd.__t) * bd.__r;
      b.position.y = bd.__h + Math.sin(bd.__t * 2) * 3;
      b.rotation.y = -bd.__t + Math.PI / 2;
    });
    this.drones.forEach((d) => {
      const dd = d as unknown as { __orbit: number };
      dd.__orbit += dt * 0.5;
      d.position.x = Math.cos(dd.__orbit) * 8;
      d.position.z = Math.sin(dd.__orbit) * 8;
      d.position.y = 10 + Math.sin(dd.__orbit * 2) * 1.5;
      d.rotation.y += dt * 2;
    });
    this.districtMeshes.forEach(({ ring }) => {
      ring.scale.setScalar(1 + Math.sin(t * 1.4) * 0.06);
      (ring.material as THREE.Material as { opacity: number }).opacity = 0.45 + Math.sin(t * 1.4) * 0.25;
    });
    this.particles.forEach((p) => {
      const pa = (p.geometry.attributes.position as THREE.BufferAttribute);
      for (let i = 0; i < pa.count; i++) {
        let y = pa.getY(i); y += dt * 0.4;
        if (y > 60) y = 0;
        pa.setY(i, y);
      }
      pa.needsUpdate = true;
    });
    this.flames.forEach(({ mesh }) => {
      const f = (mesh as unknown as { __fire: { vel: Float32Array; cx: number; cy: number; cz: number; spread: number } }).__fire;
      const pa = mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        let y = pa.getY(i) + f.vel[i] * 60 * dt;
        if (y > f.cy + 3.5) {
          y = f.cy;
          pa.setX(i, f.cx + (Math.random() - 0.5) * f.spread);
          pa.setZ(i, f.cz + (Math.random() - 0.5) * f.spread);
        }
        pa.setY(i, y);
      }
      pa.needsUpdate = true;
    });
    // Billboards bakışa dönsün
    const camPos = this.camera.position;
    this.scene.traverse((obj) => {
      const fk = (obj as unknown as { __flicker?: number }).__flicker;
      if (fk !== undefined && (obj as THREE.Light).isLight) {
        (obj as unknown as { __flicker: number }).__flicker = fk + dt * 8;
        (obj as THREE.PointLight).intensity = 1.6 + Math.sin(fk * 1.7) * 0.4 + Math.random() * 0.2;
      }
      if ((obj as unknown as { __isFlag?: boolean }).__isFlag) {
        const flag = obj as THREE.Mesh;
        const pos = flag.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          pos.setZ(i, Math.sin(t * 3 + x * 1.2) * 0.25 * (x + 2.5) / 5);
        }
        pos.needsUpdate = true;
      }
      if ((obj as unknown as { __spin?: boolean }).__spin) {
        obj.rotation.y += dt * 0.5;
      }
      if ((obj as unknown as { __float?: number }).__float !== undefined) {
        const o = obj as unknown as { __float: number };
        o.__float += dt;
        obj.position.y += Math.sin(o.__float * 1.2) * 0.005;
      }
      if ((obj as unknown as { __billboard?: boolean }).__billboard) {
        const wp = new THREE.Vector3();
        obj.getWorldPosition(wp);
        const look = new THREE.Vector3(camPos.x, wp.y, camPos.z);
        obj.lookAt(look);
      }
    });
  }

  checkProximity() {
    let nearest: District | null = null;
    let minD = 18;
    for (const { d, group } of this.districtMeshes) {
      const dx = this.camera.position.x - group.position.x;
      const dz = this.camera.position.z - group.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < minD) { minD = dist; nearest = d; }
    }
    if (nearest?.id !== this.activeDistrict?.id) {
      this.activeDistrict = nearest;
      this.cb.onProximity?.(nearest);
    }
  }

  teleportTo(d: District) {
    const [x, , z] = d.position;
    const len = Math.sqrt(x * x + z * z);
    const offset = 18;
    const nx = x - (x / len) * offset;
    const nz = z - (z / len) * offset;
    this.camera.position.set(nx, this.baseY, nz);
    this.yaw = Math.atan2(x - nx, z - nz);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.unbind();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
