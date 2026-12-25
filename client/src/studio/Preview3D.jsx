import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CMD } from "../../../shared/stitch-engine/compile.js";
import { useErp } from "../context/BusinessProvider.jsx";

const FABRICS = ["#f4f1ea", "#1c1917", "#1e3a8a", "#7f1d1d", "#14532d"];
// An approximation of how the thread will catch light; not a photograph of the finished work
export default function Preview3D({ compiled, frame }) {
  const host = useRef(null), { t } = useErp(), [fabric, setFabric] = useState(FABRICS[0]), [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { return setFailed(true); }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#d6d3d1");
    const size = Math.max(frame.width, frame.height), camera = new THREE.PerspectiveCamera(40, el.clientWidth / el.clientHeight, 1, size * 20);
    camera.position.set(0, -size * 0.55, size * 1.25);
    const controls = new OrbitControls(camera, renderer.domElement);
    scene.add(new THREE.HemisphereLight("#ffffff", "#78716c", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 1.8);
    sun.position.set(-size, size, size);
    scene.add(sun);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(frame.width, frame.height), new THREE.MeshStandardMaterial({ color: fabric, roughness: 1 }));
    cloth.position.z = -0.1;
    scene.add(cloth);
    const { x, y, cmd, count, colors } = compiled, segments = [];
    let color = 0, layer = 0;
    for (let i = 1; i < count; i++) {
      if (cmd[i] === CMD.COLOR) color++;
      if (cmd[i] === CMD.STITCH) segments.push(i, color);
      if (i % 2000 === 0) layer++;
    }
    const total = segments.length / 2;
    const thread = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 5, 1, true), new THREE.MeshPhongMaterial({ shininess: 70, specular: "#777777" }), total);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), pos = new THREE.Vector3(), scale = new THREE.Vector3(), tint = new THREE.Color();
    for (let s = 0; s < total; s++) {
      const i = segments[2 * s], x0 = x[i - 1] / 10, y0 = -y[i - 1] / 10, x1 = x[i] / 10, y1 = -y[i] / 10, len = Math.hypot(x1 - x0, y1 - y0) || 0.01;
      const z = 0.15 + (s / total) * 0.9; // later stitches sit on top
      pos.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      q.setFromUnitVectors(up, dir.set((x1 - x0) / len, (y1 - y0) / len, 0));
      thread.setMatrixAt(s, m.compose(pos, q, scale.set(1, len, 1)));
      thread.setColorAt(s, tint.set(colors[segments[2 * s + 1]]?.hex || "#1f2937"));
    }
    scene.add(thread);
    let raf;
    const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
    loop();
    const resize = new ResizeObserver(() => { camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); });
    resize.observe(el);
    return () => {
      cancelAnimationFrame(raf); resize.disconnect(); controls.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, [compiled, frame.width, frame.height, fabric]);
  return (
    <div className="relative size-full">
      <div ref={host} className="size-full" />
      {failed && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm">{t("This device cannot show the 3D preview")}</p>}
      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md bg-white/90 p-2 text-xs">{t("Fabric colour")}{FABRICS.map((c) => <button key={c} aria-label={c} aria-pressed={fabric === c} onClick={() => setFabric(c)} className={`size-7 rounded-full border-2 ${fabric === c ? "border-teal-700" : "border-white"}`} style={{ background: c }} />)}</div>
    </div>
  );
}
