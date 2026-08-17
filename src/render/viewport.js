import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const AXIS_COLORS = Object.freeze({ x: 0xe96d62, y: 0x75c98f, z: 0x6da9e9 });

function markSelectable(object, stableId) {
  object.userData.stableId = stableId;
  object.traverse((child) => {
    child.userData.stableId = stableId;
  });
}

function createBox(size, color, position = { x: 0, y: 0, z: 0 }) {
  const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x, position.y, position.z);
  return mesh;
}

function createEntityVisual(entity) {
  const group = new THREE.Group();
  group.name = entity.label;
  group.position.set(entity.position.x, entity.position.y, entity.position.z);

  if (entity.stableId === "entity:habitat-module") {
    group.add(createBox(entity.size, entity.color));
    group.add(
      createBox(
        { x: entity.size.x + 0.2, y: 0.25, z: entity.size.z + 0.2 },
        0xd4b879,
        { x: 0, y: entity.size.y / 2 + 0.125, z: 0 },
      ),
    );
    group.add(
      createBox(
        { x: 0.35, y: 0.9, z: 0.14 },
        0x1b2931,
        { x: entity.size.x / 2 + 0.071, y: -0.2, z: 0.35 },
      ),
    );
  } else if (entity.stableId === "entity:relay-tower") {
    group.add(createBox({ x: 0.45, y: entity.size.y, z: 0.45 }, entity.color));
    group.add(createBox({ x: 1.4, y: 0.2, z: 0.35 }, 0x7d8792, { x: 0, y: 1.1, z: 0 }));
    group.add(createBox({ x: 0.35, y: 0.2, z: 1.4 }, 0x7d8792, { x: 0, y: 0.45, z: 0 }));
    group.add(createBox({ x: 0.8, y: 0.35, z: 0.8 }, 0xd4b879, { x: 0, y: 1.9, z: 0 }));
  } else if (entity.stableId === "entity:solar-array") {
    group.add(createBox({ x: 0.2, y: 0.9, z: 0.2 }, 0x7d8792, { x: 0, y: -0.4, z: 0 }));
    group.add(createBox(entity.size, entity.color));
    for (let index = -1; index <= 1; index += 1) {
      group.add(createBox({ x: 0.04, y: 0.28, z: 1.3 }, 0x4f7699, { x: index, y: 0.02, z: 0 }));
    }
  } else if (entity.stableId === "entity:cargo-stack") {
    group.add(createBox({ x: 1, y: 1, z: 1 }, entity.color));
    group.add(createBox({ x: 0.7, y: 0.7, z: 0.7 }, 0xa66e45, { x: 0.35, y: 0.85, z: -0.15 }));
  } else {
    group.add(createBox(entity.size, entity.color));
  }

  markSelectable(group, entity.stableId);
  return group;
}

function axisTransform(mesh, axis, distance) {
  if (axis === "x") {
    mesh.rotation.z = -Math.PI / 2;
    mesh.position.x = distance;
  } else if (axis === "z") {
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = distance;
  } else {
    mesh.position.y = distance;
  }
}

function createTranslateGizmo() {
  const group = new THREE.Group();
  group.name = "Preview translate gizmo";
  for (const axis of ["x", "y", "z"]) {
    const material = new THREE.MeshBasicMaterial({ color: AXIS_COLORS[axis] });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), material);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.28, 10), material);
    axisTransform(shaft, axis, 0.5);
    axisTransform(head, axis, 1.12);
    shaft.userData.gizmoAxis = axis;
    head.userData.gizmoAxis = axis;
    group.add(shaft, head);
  }
  group.visible = false;
  return group;
}

function createDeterministicStars() {
  const positions = [];
  for (let index = 0; index < 180; index += 1) {
    const angle = index * 2.399963;
    const radius = 22 + (index % 9) * 1.4;
    positions.push(
      Math.cos(angle) * radius,
      5 + ((index * 17) % 23) - 11,
      Math.sin(angle) * radius,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0x8da7b3, size: 0.06 });
  return new THREE.Points(geometry, material);
}

function findGizmoAxis(object) {
  let current = object;
  while (current) {
    if (current.userData.gizmoAxis) return current.userData.gizmoAxis;
    current = current.parent;
  }
  return null;
}

function findStableId(object) {
  let current = object;
  while (current) {
    if (current.userData.stableId) return current.userData.stableId;
    current = current.parent;
  }
  return null;
}

export function createViewport({ canvas, entities, onSelect, onGizmoNudge }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071117);
  scene.fog = new THREE.Fog(0x071117, 18, 42);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
  camera.position.set(11, 8, 12);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 1, 0);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 6;
  controls.maxDistance = 30;
  controls.update();

  scene.add(new THREE.HemisphereLight(0xa8c7d2, 0x2b211a, 2.1));
  const key = new THREE.DirectionalLight(0xffe4bd, 3.2);
  key.position.set(5, 10, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x5aa3d8, 1.4);
  rim.position.set(-8, 4, -7);
  scene.add(rim);

  const ground = createBox({ x: 18, y: 0.15, z: 14 }, 0x182229, { x: 0, y: -0.15, z: 0 });
  ground.userData.decorative = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(18, 36, 0x38515c, 0x263a43);
  grid.position.y = -0.065;
  scene.add(grid);
  scene.add(createDeterministicStars());

  const visuals = new Map();
  for (const entity of entities) {
    const visual = createEntityVisual(entity);
    visuals.set(entity.stableId, visual);
    scene.add(visual);
  }

  const gizmo = createTranslateGizmo();
  scene.add(gizmo);
  let selectionHelper = null;
  let selectedStableId = null;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function setSelection(stableId) {
    selectedStableId = stableId;
    const visual = visuals.get(stableId);
    if (selectionHelper) {
      scene.remove(selectionHelper);
      selectionHelper.geometry.dispose();
      selectionHelper.material.dispose();
      selectionHelper = null;
    }
    if (!visual) {
      gizmo.visible = false;
      return;
    }
    selectionHelper = new THREE.BoxHelper(visual, 0xeab46d);
    selectionHelper.material.depthTest = false;
    selectionHelper.renderOrder = 4;
    scene.add(selectionHelper);
    gizmo.position.copy(visual.position);
    gizmo.position.y += 1.4;
    gizmo.visible = true;
  }

  function updateEntity(stableId, position) {
    const visual = visuals.get(stableId);
    if (!visual) return;
    visual.position.set(position.x, position.y, position.z);
    if (selectedStableId === stableId) setSelection(stableId);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
  }

  function pointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (gizmo.visible) {
      const gizmoHits = raycaster.intersectObject(gizmo, true);
      const axis = gizmoHits.length ? findGizmoAxis(gizmoHits[0].object) : null;
      if (axis) {
        event.preventDefault();
        event.stopPropagation();
        onGizmoNudge(axis);
        return;
      }
    }

    const hits = raycaster.intersectObjects([...visuals.values()], true);
    if (hits.length) {
      const stableId = findStableId(hits[0].object);
      if (stableId) onSelect(stableId);
    }
  }

  canvas.addEventListener("pointerdown", pointerDown);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  renderer.setAnimationLoop(() => {
    resize();
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    setSelection,
    updateEntity,
    dispose() {
      renderer.setAnimationLoop(null);
      canvas.removeEventListener("pointerdown", pointerDown);
      resizeObserver.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material?.dispose?.();
        }
      });
      renderer.dispose();
    },
  };
}
