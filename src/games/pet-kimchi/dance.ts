import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const sequence = [
  "Salute", "Salute", "Salute", "Clap",
  "Clap", "Bow", "Prayer", "Prayer",
  "Step", "Step", "Step", "Cheek",
  "Cheek", "Kneel", "Hold", "Jump",
];

export class Dance {
  ready = true;
  fall: number | null = null;
  private renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  private scene = new T.Scene();
  private disposed = false;

  constructor(stage: HTMLElement, music: HTMLAudioElement) {
    stage.querySelector(".pk-placeholder")?.remove();
    stage.querySelector(".pk-video-layer")?.remove();
    stage.querySelector(".pk-vfx-claws")?.remove();
    const canvas = this.renderer.domElement;
    this.renderer.setSize(720, 720, false);
    const impact = document.createElement("div");
    impact.className = "dance-impact";
    impact.setAttribute("aria-hidden","true");
    for (let i=0;i<22;i++) {
      const spark = document.createElement("i");
      spark.style.rotate = `${i*360/22}deg`;
      impact.append(spark);
    }
    stage.append(impact);
    stage.prepend(canvas);
    const camera = new T.PerspectiveCamera(30, 1, .05, 12);
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const light = new T.DirectionalLight(0xffebd6,2.25);
    light.position.set(1.25,5,1.35);
    const fill = new T.DirectionalLight(0xffdec5,.65);
    fill.position.set(0,.3,3);
    const rim = new T.DirectionalLight(0x64eaff,3.6);
    rim.position.set(-2.5,1.1,-3);
    const back = new T.DirectionalLight(0xaaaaff,2.1);
    back.position.set(2,1.5,-3);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    light.castShadow = true;
    light.shadow.mapSize.set(512,512);
    Object.assign(light.shadow.camera, { left:-1, right:1, top:1.25, bottom:-.85, near:1, far:9 });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.radius = 9;
    light.shadow.normalBias = .003;
    const floor = new T.Mesh(new T.PlaneGeometry(6,6),new T.ShadowMaterial({color:0x141a4e,opacity:.38}));
    floor.rotation.x = -Math.PI/2;
    floor.position.y = -.003;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.scene.add(light,fill,rim,back,new T.HemisphereLight(0xd9efff,0xbfa4ff,1.25));
    new GLTFLoader().loadAsync("/dance.glb").then(({scene, animations}) => {
      scene.traverse(obj => { if (obj instanceof T.Mesh) obj.castShadow = true; });
      this.scene.add(scene);
      if (this.disposed) return this.dispose();
      const mixer = new T.AnimationMixer(scene);
      const actions = new Map(animations.map(clip => [clip.name,mixer.clipAction(clip).play()]));
      for (const key of [...sequence,"Fall"]) {
        if (!actions.has(key)) throw new Error(`Missing animation: ${key}`);
      }
      const durations = sequence.map(name => Math.round((actions.get(name)!.getClip().duration - 1/30)*2));
      const totalBeats = durations.reduce((sum, beats) => sum + beats, 0);
      const world = stage.parentElement!;
      const meters = world.querySelectorAll<HTMLElement>(".dance-meters i");
      const scenery = world.querySelector(".circle-preview .dance-scenery");
      if (scenery) {
        this.renderer.setSize(576, 576, false);
        const confetti = document.createElement("div");
        confetti.className = "dance-confetti";
        confetti.setAttribute("aria-hidden", "true");
        const colors = ["#ff7ada", "#70faff", "#ffdb57", "#acff00", "#bd94ff"];
        for (let i = 0; i < 24; i++) {
          const piece = document.createElement("i");
          const duration = 4 + (i % 7) * .32;
          piece.style.left = `${(i + .5) * 100 / 24}%`;
          piece.style.backgroundColor = colors[i % colors.length];
          piece.style.animationDuration = `${duration}s`;
          piece.style.animationDelay = `${-duration * ((i * 13) % 24) / 24}s`;
          confetti.append(piece);
        }
        world.after(confetti);
      }
      const beams = scenery ? ["left", "right"].map(side => {
        const beam = document.createElement("div");
        beam.className = `dance-beam ${side}`;
        scenery.prepend(beam);
        return beam;
      }) : [];
      const stars = scenery ? [[13,34],[29,46],[21,61],[35,56],[83,39],[70,51],[90,58],[76,29]].map(([x,y]) => {
        const star = document.createElement("div");
        star.className = "dance-star";
        star.style.left = `${x}%`;
        star.style.top = `${y}%`;
        scenery.append(star);
        return star;
      }) : [];
      const waves = scenery ? ["blue", "pink"].map(color => {
        const wave = document.createElement("div");
        wave.className = `dance-wave ${color}`;
        scenery.append(wave);
        return wave;
      }) : [];
      const readyStart = performance.now();
      let lastBeat = -1;
      let lastFall: number | null = null;
      let lastReady = this.ready;
      let lastMotion = reducedMotion.matches;
      camera.position.set(0,1.13,2.88);
      camera.lookAt(0,.565,0);
      this.renderer.setAnimationLoop((now) => {
        if (document.hidden) return;
        // The music clock only starts after the player presses Start.
        const beatsPerSecond = 130.1 / 60;
        const beat = Math.max(0,music.currentTime-.295) * beatsPerSecond;
        const waveBeat = this.ready ? Math.max(0, now - readyStart) / 1000 * beatsPerSecond : beat;
        if (music.paused && !this.ready && !lastReady && lastBeat === beat &&
            lastFall === this.fall && lastMotion === reducedMotion.matches) return;
        lastReady = this.ready;
        lastMotion = reducedMotion.matches;
        lastBeat = beat;
        let phase = this.ready ? (reducedMotion.matches ? 0 : waveBeat % durations[0]) : beat % totalBeats;
        let index = 0;
        while (phase >= durations[index]) phase -= durations[index++];
        // These clips share a continuous bow; blending would delay the upstroke.
        const continuous = sequence[index]==="Hold" || sequence[index]==="Jump";
        const blend = this.ready || continuous || beat < durations[0] ? 0 : Math.max(0,1-phase*2);
        const previous = sequence[(index+sequence.length-1)%sequence.length];
        const f = this.fall;
        const motion = reducedMotion.matches ? 0 : 1;
        const pulse = motion * (1-beat%1)**3;
        if (motion && scenery) {
          const sweep = 16 + 11 * Math.sin(waveBeat * Math.PI / 4);
          beams.forEach((beam, i) => {
            beam.style.transform = `rotate(${i ? -sweep : sweep}deg)`;
          });
          stars.forEach((star, i) => {
            const light = Math.cos((waveBeat + i * 1.5) * Math.PI / 4) ** 8;
            star.style.opacity = String(.12 + .88 * light);
            star.style.transform = `translate(-50%,-50%) scale(${.35 + .65 * light})`;
          });
        }
        waves.forEach((wave, i) => {
          // Launch every six beats; the outgoing ring fades over the last two.
          const age = (waveBeat - i * 6) % 12;
          const progress = Math.max(0, Math.min(1, age / 8));
          wave.style.transform = `scale(${motion ? progress : .65})`;
          wave.style.opacity = String(motion ? Math.min(1, progress * 5, (1 - progress) * 4) : 1 - i);
        });
        rim.intensity = 3.6 + .65 * pulse;
        back.intensity = 2.1 + .45 * pulse;
        meters.forEach((bar, i) => {
          const time = waveBeat * motion;
          const accent = Math.cos((time - i * .075) * Math.PI) ** 4;
          const level = .32 + .3 * Math.sin(time * 1.57 + i * 2.3) ** 2 + .38 * accent;
          bar.style.transform = `scaleY(${level})`;
        });
        // The backdrop is flat. Pan and zoom the entire stage in one coordinate system.
        const pan = motion * Math.sin(beat * Math.PI / 4);
        const push = motion * (1 - Math.cos(beat * Math.PI / 2)) / 2;
        const hit = f === null ? 0 : Math.max(0,1-Math.abs(f-.3)*5);
        const kick = motion * hit * Math.sin(beat*40) * 8;
        world.style.transform = `translate(${pan * 3.5}%,${kick}px) scale(${1 + .055 * push})`;
        if (f !== lastFall) {
          impact.style.setProperty("--impact",String(hit));
          impact.style.setProperty("--burst",String(1+(f??0)*6));
          lastFall = f;
        }
        world.style.setProperty("--pulse",pulse.toFixed(2));
        const penalty = f === null ? 0 : Math.max(0,Math.min(1,f*10,(1-f)*8));
        for (const [name,action] of actions) {
          const weight = (name===previous ? blend : 0) + (name===sequence[index] ? 1-blend : 0);
          action.setEffectiveWeight(name==="Fall" ? penalty : weight*(1-penalty));
          const outgoing = name===previous && previous!==sequence[index];
          action.time = outgoing ? action.getClip().duration-.001 : 1/30 + (name==="Fall" ? (f??0)*1.8 : phase/2);
        }
        mixer.update(0);
        const move = penalty>0 ? "Fall" : sequence[index];
        if (canvas.dataset.move !== move) canvas.dataset.move = move;
        this.renderer.render(this.scene,camera);
      });
    }).catch(error => {
      console.error(error);
      canvas.replaceWith("角色載入失敗，請重新整理");
    });
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.scene.traverse(obj => {
      if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
      if (!(obj instanceof T.Mesh)) return;
      obj.geometry.dispose();
      for (const mat of [obj.material].flat()) {
        for (const v of Object.values(mat)) if (v instanceof T.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.renderer.dispose();
  }
}
