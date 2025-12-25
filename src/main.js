import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import * as dat from "dat.gui";

gsap.registerPlugin(ScrollTrigger);

/* ------------------ BASIC SETUP ------------------ */

const canvas = document.querySelector("#canvas");
const scene = new THREE.Scene();

const fov = 75;
const getCameraDistance = () =>
  window.innerHeight / (2 * Math.tan((fov * Math.PI) / 360));

const camera = new THREE.PerspectiveCamera(
  fov,
  window.innerWidth / window.innerHeight,
  0.1,
  5000
);
camera.position.z = getCameraDistance();

const renderer = new THREE.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

/* ------------------ SETTINGS ------------------ */

const settings = {
  bendFactor: 0.0004,
  hoverSpeed: 3.0,
  hoverFrequency: 10.0,
  hoverStrength: 25.0,
};

const gui = new dat.GUI();
gui.add(settings, "bendFactor", 0, 0.002);
gui.add(settings, "hoverSpeed", 0, 10);
gui.add(settings, "hoverFrequency", 0, 30);
gui.add(settings, "hoverStrength", 0, 100);

/* ------------------ RAYCASTER ------------------ */

const raycaster = new THREE.Raycaster();
const targetMouse = new THREE.Vector2(-1, -1);
const smoothMouse = new THREE.Vector2(-1, -1);
let hoveredPlane = null;

window.addEventListener("mousemove", (e) => {
  targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  targetMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

/* ------------------ SHADERS ------------------ */

const backgroundCoverUv = `
vec2 backgroundCoverUv(vec2 screenSize, vec2 imageSize, vec2 uv) {
  float screenRatio = screenSize.x / screenSize.y;
  float imageRatio = imageSize.x / imageSize.y;

  vec2 newSize = screenRatio < imageRatio 
      ? vec2(imageSize.x * screenSize.y / imageSize.y, screenSize.y)
      : vec2(screenSize.x, imageSize.y * screenSize.x / imageSize.x);

  vec2 newOffset = (screenRatio < imageRatio 
      ? vec2((newSize.x - screenSize.x) / 2.0, 0.0) 
      : vec2(0.0, (newSize.y - screenSize.y) / 2.0)) / newSize;

  return uv * screenSize / newSize + newOffset;
}
`;

const vertexShader = `
varying vec2 vUv;
uniform float uTime;
uniform float uBend;
uniform float uHover;
uniform vec2 uHoverPoint;

#define PI 3.14159265359

void main() {
  vUv = uv;
  vec3 pos = position;

  // Scroll bend (SAFE)
  pos.x += sin(uv.y * PI) * uBend * 40.0;

  // Hover ripple
  if (uHover > 0.0) {
    float d = distance(uv, uHoverPoint);
    pos.z += sin(d * 10.0 - uTime * 3.0) * exp(-d * 3.0) * uHover * 25.0;
  }

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = `
uniform sampler2D uTexture;
uniform float uHover;
uniform vec2 uHoverPoint;

varying vec2 vUv;

void main() {
  vec2 dir = normalize(vUv - uHoverPoint);
  float shift = uHover * 0.01;

  float r = texture2D(uTexture, vUv + dir * shift).r;
  float g = texture2D(uTexture, vUv).g;
  float b = texture2D(uTexture, vUv - dir * shift).b;

  gl_FragColor = vec4(r, g, b, 1.0);
}
`;

/* ------------------ PLANES ------------------ */

const imgs = document.querySelectorAll(".js-slide__img");
const planes = [];

imgs.forEach((img) => {
  const rect = img.getBoundingClientRect();
  const texture = new THREE.TextureLoader().load(img.src);
  texture.minFilter = THREE.LinearFilter;

  const geometry = new THREE.PlaneGeometry(rect.width, rect.height, 32, 32);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: texture },
      uBend: { value: 0 },
      uHover: { value: 0 },
      uHoverPoint: { value: new THREE.Vector2(0.5, 0.5) },
    },
    vertexShader,
    fragmentShader,
  });

  const plane = new THREE.Mesh(geometry, material);
  plane.position.x = rect.left + rect.width / 2 - window.innerWidth / 2;
  plane.position.y = -(rect.top + rect.height / 2 - window.innerHeight / 2);
  plane.userData.initialX = plane.position.x;

  scene.add(plane);
  planes.push(plane);
});

/* ------------------ TITLES TIMELINE ------------------ */

const titles = document.querySelectorAll(".js-title");

const titlesTl = gsap.timeline({ paused: true }).fromTo(
  ".js-titles",
  { yPercent: 0 },
  {
    yPercent: -(100 - 100 / titles.length),
    ease: "none",
  },
  0
);

/* ------------------ SCROLL ------------------ */

const slider = document.querySelector(".js-slider");
const sliderWidth = slider.scrollWidth - window.innerWidth;

const startupTime = Date.now();

ScrollTrigger.create({
  trigger: ".slider",
  start: "top top",
  end: () => `+=${sliderWidth}`,
  scrub: 1,
  pin: true,
  onUpdate(self) {
    const progress = self.progress;
    let velocity = Math.abs(self.getVelocity()) < 10 ? 0 : self.getVelocity();

    // Prevent bend on initial load
    if (Date.now() - startupTime < 1000) {
      velocity = 0;
    }

    titlesTl.progress(progress);

    planes.forEach((plane) => {
      plane.position.x = plane.userData.initialX - progress * sliderWidth;

      gsap.to(plane.material.uniforms.uBend, {
        value: velocity * settings.bendFactor,
        duration: 0.2,
        ease: "power2.out",
      });
    });
  },
});

/* ------------------ HOVER ------------------ */

function checkHover() {
  raycaster.setFromCamera(smoothMouse, camera);
  const hits = raycaster.intersectObjects(planes);

  if (hits.length) {
    const hit = hits[0].object;
    if (hoveredPlane !== hit) {
      hoveredPlane &&
        gsap.to(hoveredPlane.material.uniforms.uHover, {
          value: 0,
          duration: 0.3,
        });

      hoveredPlane = hit;
      gsap.to(hit.material.uniforms.uHover, {
        value: 1,
        duration: 0.3,
      });
    }

    hit.material.uniforms.uHoverPoint.value.copy(hits[0].uv);
  } else if (hoveredPlane) {
    gsap.to(hoveredPlane.material.uniforms.uHover, {
      value: 0,
      duration: 0.3,
    });
    hoveredPlane = null;
  }
}

/* ------------------ LOOP ------------------ */

let time = 0;
function animate() {
  time += 0.016;

  smoothMouse.lerp(targetMouse, 0.1);
  checkHover();

  planes.forEach((p) => (p.material.uniforms.uTime.value = time));
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

/* ------------------ RESIZE ------------------ */

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  camera.position.z = getCameraDistance();
  renderer.setSize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});
