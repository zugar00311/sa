import { useEffect, useRef, useState, useCallback } from "react";
import { GazicityEngine } from "@/lib/gazicity-engine";
import { DISTRICTS, HINTS, type District } from "@/lib/antep";
import { audio } from "@/lib/audio";

type Phase = "menu" | "loading" | "play";

type AchievementToast = {
  id: number;
  title: string;
  subtitle: string;
};

export function GazicityExperience() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GazicityEngine | null>(null);

  const [phase, setPhase] = useState<Phase>("menu");
  const [aboutOpen, setAboutOpen] = useState(false);
  const [nearDistrict, setNearDistrict] = useState<District | null>(null);
  const [openDistrict, setOpenDistrict] = useState<District | null>(null);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [achievements, setAchievements] = useState<AchievementToast[]>([]);
  const [muted, setMuted] = useState(false);
  const [hint, setHint] = useState(HINTS[0]);
  const [showControls, setShowControls] = useState(true);

  // Boot engine once on play
  useEffect(() => {
    if (phase !== "play") return;
    if (!containerRef.current) return;
    if (engineRef.current) return;

    const engine = new GazicityEngine(containerRef.current, {
      onProximity: (d) => setNearDistrict(d),
    });
    engineRef.current = engine;
    audio.startAmbient();

    const hintInt = setInterval(() => {
      setHint(HINTS[Math.floor(Math.random() * HINTS.length)]);
    }, 9000);

    const ctrlTimer = setTimeout(() => setShowControls(false), 8000);

    return () => {
      clearInterval(hintInt);
      clearTimeout(ctrlTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, [phase]);

  // Begin button
  const begin = useCallback(() => {
    audio.click();
    setPhase("loading");
    setTimeout(() => setPhase("play"), 1800);
  }, []);

  const enterFullscreen = useCallback(() => {
    audio.click();
    const el = document.documentElement;
    if (!document.fullscreenElement) el.requestFullscreen?.();
    else document.exitFullscreen?.();
  }, []);

  // Interaction on E
  const handleInteract = useCallback(
    (d: District) => {
      audio.click();
      // E ile aç / kapat toggle
      setOpenDistrict((prev) => (prev?.id === d.id ? null : d));
      if (!completed.has(d.id)) {
        setCompleted((prev) => {
          const next = new Set(prev);
          next.add(d.id);
          return next;
        });
        const id = Date.now();
        setAchievements((a) => [
          ...a,
          { id, title: d.achievement.title, subtitle: d.achievement.subtitle },
        ]);
        audio.achievement();
        setTimeout(() => {
          setAchievements((a) => a.filter((x) => x.id !== id));
        }, 5200);
      }
    },
    [completed],
  );


  // wire engine interact callback
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.cb.onInteract = handleInteract;
  }, [handleInteract, phase]);

  // ESC closes panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") setOpenDistrict(null);
      if (e.code === "KeyM") setMuted(audio.toggleMute());
      if (e.code === "KeyH") setShowControls((s) => !s);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---------------- RENDER ----------------
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* 3D Canvas mount */}
      <div ref={containerRef} className="absolute inset-0" />

      {/* Cinematic vignette over canvas */}
      {phase === "play" && <div className="cinematic-vignette" />}

      {/* Menu */}
      {phase === "menu" && <MainMenu onBegin={begin} onAbout={() => { audio.click(); setAboutOpen(true); }} onFullscreen={enterFullscreen} />}

      {/* Loading */}
      {phase === "loading" && <LoadingOverlay />}

      {/* Play HUD */}
      {phase === "play" && (
        <>
          <div className="crosshair" />
          <TopBar completed={completed.size} total={DISTRICTS.length} muted={muted} onMute={() => setMuted(audio.toggleMute())} onMenu={() => { audio.click(); setPhase("menu"); setOpenDistrict(null); }} onFs={enterFullscreen} />
          <QuestPanel completed={completed} />
          <HintBar hint={hint} />
          {showControls && <ControlsHint onClose={() => setShowControls(false)} />}
          {nearDistrict && !openDistrict && <ProximityPrompt d={nearDistrict} />}
          {openDistrict && <DistrictPanel d={openDistrict} done={completed.has(openDistrict.id)} onClose={() => { audio.click(); setOpenDistrict(null); }} />}
          <AchievementStack list={achievements} />
        </>
      )}

      {/* About modal */}
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}

      {/* Footer */}
      <footer className="pointer-events-none absolute bottom-0 left-0 right-0 z-30 flex items-center justify-center pb-2">
        <p className="text-[10px] uppercase tracking-[0.35em] text-muted-foreground/70">
          <span className="inline-block h-px w-8 bg-primary/40 align-middle mr-3" />
          İl Genel Meclisi Anadolu Lisesi öğrencileri tarafından geliştirilmiştir
          <span className="inline-block h-px w-8 bg-primary/40 align-middle ml-3" />
        </p>
      </footer>
    </div>
  );
}

// ---------------- Subcomponents ----------------
function MainMenu({ onBegin, onAbout, onFullscreen }: { onBegin: () => void; onAbout: () => void; onFullscreen: () => void }) {
  return (
    <div className="absolute inset-0 z-40">
      {/* Background ambient gradient + animated layers */}
      <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
      <MenuBackdrop />
      <div className="cinematic-vignette" />

      <div className="relative z-10 grid h-full grid-cols-1 lg:grid-cols-[1.2fr_1fr]">
        {/* Left: brand */}
        <div className="flex flex-col justify-center px-10 lg:px-20">
          <div className="mb-6 flex items-center gap-3">
            <div className="h-px w-14 bg-primary" />
            <span className="text-[10px] uppercase tracking-[0.5em] text-primary">Gaziantep • Dijital Kültür</span>
          </div>
          <h1 className="title-display ember-text glow-text text-[18vw] leading-[0.85] sm:text-[12vw] lg:text-[8.5vw]">
            GAZICITY
            <span className="block text-primary/90">3D</span>
          </h1>
          <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
            Gaziantep'in tarihi sokakları, bakırın çekiç sesi, baklavanın altın katmanı, Zeugma'nın mozaik gözleri ve geleceğin teknolojisi —
            hepsi tek bir <span className="text-primary">interaktif evrende</span>. Hele bi gez rafık.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
            <span className="rounded-full border border-primary/30 px-3 py-1">WebGL</span>
            <span className="rounded-full border border-primary/30 px-3 py-1">Cinematic</span>
            <span className="rounded-full border border-primary/30 px-3 py-1">6 Bölge</span>
            <span className="rounded-full border border-primary/30 px-3 py-1">Antep Ağzı</span>
          </div>
        </div>

        {/* Right: menu */}
        <div className="flex flex-col justify-center px-10 lg:pr-20">
          <div className="glass rounded-2xl p-6">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.4em] text-primary">Launcher</span>
              <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">v 1.0 • Cinematic</span>
            </div>
            <div className="flex flex-col gap-3">
              <button className="menu-btn" onMouseEnter={() => audio.hover()} onClick={onBegin}>
                <span>Deneyimi Başlat</span>
                <span className="arrow">▸</span>
              </button>
              <button className="menu-btn" onMouseEnter={() => audio.hover()} onClick={onAbout}>
                <span>Proje Hakkında</span>
                <span className="arrow">▸</span>
              </button>
              <button className="menu-btn" onMouseEnter={() => audio.hover()} onClick={onFullscreen}>
                <span>Tam Ekran</span>
                <span className="arrow">▸</span>
              </button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              <div className="flex items-center gap-2"><span className="prompt-key" style={{ minWidth: "auto", padding: "0 0.4rem", height: "1.25rem", fontSize: "0.65rem" }}>WASD</span> Hareket</div>
              <div className="flex items-center gap-2"><span className="prompt-key" style={{ minWidth: "auto", padding: "0 0.4rem", height: "1.25rem", fontSize: "0.65rem" }}>Mouse</span> Bakış</div>
              <div className="flex items-center gap-2"><span className="prompt-key" style={{ minWidth: "auto", padding: "0 0.4rem", height: "1.25rem", fontSize: "0.65rem" }}>Shift</span> Koşu</div>
              <div className="flex items-center gap-2"><span className="prompt-key" style={{ minWidth: "auto", padding: "0 0.4rem", height: "1.25rem", fontSize: "0.65rem" }}>E</span> Etkileşim</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MenuBackdrop() {
  // CSS-only animated cinematic backdrop: silhouette + light rays + sparkles
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* sun glow */}
      <div className="absolute left-1/2 top-1/3 h-[60vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, oklch(0.85 0.18 65 / 0.55), transparent 60%)", filter: "blur(20px)" }} />
      {/* light rays */}
      <div className="absolute inset-0 opacity-50 mix-blend-screen"
        style={{
          background: "conic-gradient(from 200deg at 50% 60%, transparent 0deg, oklch(0.85 0.18 65 / 0.18) 30deg, transparent 60deg, transparent 200deg, oklch(0.85 0.18 65 / 0.12) 230deg, transparent 260deg)",
        }} />
      {/* city silhouette via inline SVG */}
      <svg className="absolute inset-x-0 bottom-0 h-[55vh] w-full" viewBox="0 0 1600 600" preserveAspectRatio="none">
        <defs>
          <linearGradient id="sil" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1a0a06" stopOpacity="0.5" />
            <stop offset="1" stopColor="#000" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="sil2" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#2a1208" stopOpacity="0.6" />
            <stop offset="1" stopColor="#000" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {/* back layer */}
        <path d="M0,380 L60,360 L120,370 L180,300 L220,340 L280,280 L340,320 L420,260 L460,290 L520,240 L580,300 L640,250 L700,290 L760,220 L820,260 L880,200 L940,250 L1020,210 L1080,260 L1140,180 L1220,240 L1280,200 L1360,260 L1440,210 L1520,260 L1600,230 L1600,600 L0,600 Z" fill="url(#sil2)" />
        {/* front layer with castle silhouette */}
        <path d="M0,470 L80,460 L120,440 L160,460 L200,430 L260,460 L300,420 L340,450 L400,410 L440,440 L500,400 L560,430 L600,380
          L640,400 L680,360 L720,360 L720,330 L740,330 L740,360 L780,360 L780,310 L800,310 L800,360 L840,360 L840,330 L860,330 L860,360 L880,360 L880,400
          L940,380 L1000,410 L1060,380 L1120,410 L1180,370 L1240,400 L1300,360 L1360,400 L1420,380 L1480,410 L1540,380 L1600,400 L1600,600 L0,600 Z"
          fill="url(#sil)" />
        {/* windows */}
        {Array.from({ length: 60 }).map((_, i) => (
          <rect key={i} x={40 + i * 26} y={500 + ((i * 7) % 50)} width="3" height="6"
            fill={i % 4 === 0 ? "#ffb070" : "#ffd9a8"} opacity={0.6 + ((i * 13) % 30) / 100} />
        ))}
      </svg>

      {/* floating sparks */}
      {Array.from({ length: 40 }).map((_, i) => (
        <span key={i}
          className="absolute h-1 w-1 rounded-full bg-primary/70"
          style={{
            left: `${(i * 53) % 100}%`,
            top: `${20 + ((i * 37) % 60)}%`,
            opacity: 0.4 + ((i * 17) % 60) / 100,
            animation: `float-slow ${4 + (i % 5)}s ease-in-out infinite`,
            animationDelay: `${(i % 7) * 0.4}s`,
            filter: "blur(0.3px)",
            boxShadow: "0 0 8px oklch(0.85 0.18 65 / 0.8)",
          }}
        />
      ))}
    </div>
  );
}

function LoadingOverlay() {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-background">
      <div className="cinematic-vignette" />
      <h2 className="title-display ember-text text-4xl tracking-[0.4em] sm:text-5xl">GAZICITY</h2>
      <p className="mt-3 text-[10px] uppercase tracking-[0.5em] text-muted-foreground">Sahne Yükleniyor</p>
      <div className="loader-bar mt-8" />
      <p className="mt-6 max-w-md px-6 text-center text-xs text-muted-foreground/80">
        "Hele bi sabret rafık, dünya hazırlanıyor…"
      </p>
    </div>
  );
}

function TopBar({ completed, total, muted, onMute, onMenu, onFs }: {
  completed: number; total: number; muted: boolean;
  onMute: () => void; onMenu: () => void; onFs: () => void;
}) {
  return (
    <div className="absolute left-0 right-0 top-0 z-30 flex items-center justify-between p-4">
      <div className="glass rounded-xl px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="title-display text-primary glow-text text-sm tracking-[0.35em]">GAZICITY 3D</span>
          <span className="h-3 w-px bg-border/60" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Dijital Kültür</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="glass rounded-xl px-3 py-2">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Keşif</span>
          <span className="ml-2 text-sm font-semibold text-primary">{completed}/{total}</span>
        </div>
        <IconButton title="Sessize Al (M)" onClick={onMute}>{muted ? "🔇" : "🔊"}</IconButton>
        <IconButton title="Tam Ekran" onClick={onFs}>⛶</IconButton>
        <IconButton title="Ana Menü" onClick={onMenu}>☰</IconButton>
      </div>
    </div>
  );
}

function IconButton({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button title={title} onClick={() => { audio.hover(); onClick(); }}
      className="glass flex h-10 w-10 items-center justify-center rounded-xl text-base transition hover:border-primary hover:text-primary">
      {children}
    </button>
  );
}

function QuestPanel({ completed }: { completed: Set<string> }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="absolute left-4 top-20 z-30 w-72">
      <div className="glass overflow-hidden rounded-xl">
        <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => { audio.hover(); setOpen(!open); }}>
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Görev Defteri</div>
            <div className="title-display text-sm tracking-[0.2em] text-primary">Kültür Yolculuğu</div>
          </div>
          <span className="text-primary/70">{open ? "▾" : "▸"}</span>
        </button>
        {open && (
          <div className="border-t border-border/40 px-2 py-2">
            {DISTRICTS.map((d) => {
              const done = completed.has(d.id);
              return (
                <div key={d.id} className="flex items-start gap-2 rounded-lg px-2 py-2">
                  <span className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                    {done ? "✓" : ""}
                  </span>
                  <div className="flex-1">
                    <div className={`text-xs font-medium tracking-wide ${done ? "text-primary line-through opacity-70" : "text-foreground"}`}>
                      {d.icon} {d.name}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{d.quest}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


function HintBar({ hint }: { hint: string }) {
  return (
    <div className="absolute bottom-12 left-1/2 z-20 -translate-x-1/2">
      <div className="glass rounded-full px-5 py-2 text-xs tracking-wide text-muted-foreground">
        <span className="text-primary">»</span> {hint}
      </div>
    </div>
  );
}

function ControlsHint({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute right-4 top-20 z-30 w-64 animate-fade-in">
      <div className="glass rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-[0.3em] text-primary">Kontroller</span>
          <button onClick={onClose} className="text-muted-foreground hover:text-primary">✕</button>
        </div>
        <ul className="space-y-2 text-xs text-muted-foreground">
          <li className="flex items-center justify-between"><span>Hareket</span><span className="prompt-key">WASD</span></li>
          <li className="flex items-center justify-between"><span>Bakış</span><span className="prompt-key">Mouse</span></li>
          <li className="flex items-center justify-between"><span>Koşma</span><span className="prompt-key">Shift</span></li>
          <li className="flex items-center justify-between"><span>Zıplama</span><span className="prompt-key">Space</span></li>
          <li className="flex items-center justify-between"><span>Etkileşim</span><span className="prompt-key">E</span></li>
          <li className="flex items-center justify-between"><span>Kapat</span><span className="prompt-key">ESC</span></li>
        </ul>
        <p className="mt-3 text-[10px] text-muted-foreground/70">Başlamak için sahneye tıkla.</p>
      </div>
    </div>
  );
}

function ProximityPrompt({ d }: { d: District }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-[58%] z-20 -translate-x-1/2 animate-fade-in">
      <div className="glass-strong flex items-center gap-3 rounded-full border px-5 py-3 shadow-2xl">
        <span className="text-xl">{d.icon}</span>
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-primary">{d.subtitle}</div>
          <div className="text-sm font-semibold">{d.name}</div>
        </div>
        <span className="ml-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="prompt-key">E</span> İncele
        </span>
      </div>
    </div>
  );
}

function DistrictPanel({ d, done, onClose }: { d: District; done: boolean; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="glass-strong relative w-full max-w-3xl overflow-hidden rounded-2xl">
        {/* shimmer top */}
        <div className="absolute inset-x-0 top-0 h-px shimmer" />
        <div className="p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.4em] text-primary">{d.subtitle}</div>
              <h2 className="title-display ember-text mt-2 text-4xl tracking-[0.1em]">
                <span className="mr-3">{d.icon}</span>{d.name}
              </h2>
            </div>
            <button onClick={onClose} className="rounded-lg border border-border/60 px-3 py-1 text-sm hover:border-primary hover:text-primary">
              ESC
            </button>
          </div>

          <p className="mt-5 text-base leading-relaxed text-foreground/85">{d.description}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {d.facts.map((f, i) => (
              <div key={i} className="rounded-xl border border-border/40 bg-background/40 p-4">
                <div className="text-[10px] uppercase tracking-[0.3em] text-primary/80">Bilgi {String(i + 1).padStart(2, "0")}</div>
                <p className="mt-2 text-sm text-foreground/90">{f}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 p-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.3em] text-primary">Görev</div>
              <div className="mt-1 text-sm">{d.quest}</div>
            </div>
            <span className={`rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.3em] ${done ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground"}`}>
              {done ? "Tamamlandı" : "Beklemede"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AchievementStack({ list }: { list: AchievementToast[] }) {
  return (
    <div className="pointer-events-none absolute right-6 top-1/3 z-30 flex flex-col gap-3">
      {list.map((a) => (
        <div key={a.id} className="achievement-toast glass-strong w-80 rounded-xl border-l-2 border-primary p-4 shadow-2xl">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-primary">
            <span>★</span> Başarım Açıldı
          </div>
          <div className="mt-1 text-base font-semibold ember-text">{a.title}</div>
          <div className="mt-1 text-xs text-muted-foreground">{a.subtitle}</div>
        </div>
      ))}
    </div>
  );
}

function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <div className="glass-strong w-full max-w-2xl rounded-2xl p-8">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.4em] text-primary">Proje Hakkında</div>
            <h2 className="title-display ember-text mt-2 text-3xl tracking-[0.15em]">GAZICITY 3D</h2>
          </div>
          <button onClick={onClose} className="rounded-lg border border-border/60 px-3 py-1 text-sm hover:border-primary hover:text-primary">✕</button>
        </div>
        <p className="mt-5 text-foreground/85">
          GAZICITY 3D, Gaziantep'in tarihini, sanatını, gastronomisini ve dijital geleceğini interaktif bir 3D evrende birleştiren
          sinematik bir kültür deneyimidir. Kalenin taşından bakırın ezgisine, baklavanın altın katmanından Zeugma'nın
          mozaiklerine kadar şehrin ruhunu modern teknolojiyle yeniden yorumlar.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4 text-xs text-muted-foreground sm:grid-cols-4">
          <div><div className="text-primary">6</div>Bölge</div>
          <div><div className="text-primary">∞</div>Detay</div>
          <div><div className="text-primary">WebGL</div>Three.js</div>
          <div><div className="text-primary">TR</div>Antep Ağzı</div>
        </div>
        <p className="mt-6 border-t border-border/40 pt-4 text-center text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
          İl Genel Meclisi Anadolu Lisesi
        </p>
      </div>
    </div>
  );
}
