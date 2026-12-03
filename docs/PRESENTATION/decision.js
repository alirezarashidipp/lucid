(() => {
  'use strict';

  const decision = document.getElementById('decision');
  const cover = document.getElementById('cover');
  const map = document.getElementById('capabilities');
  const decisionMount = decision.querySelector('.decision-model');
  const mapMount = map.querySelector('.map-model');
  let mount = null;
  const print = window.matchMedia('print');
  let renderer, scene, camera, model;
  let loadingStarted = false;
  let suspended = false;
  let contextLost = false;
  let frame = 0;
  let lastDraw = 0;
  let elapsed = 0;

  function visibleMount() {
    if (document.hidden || print.matches || suspended) return null;
    if (!decision.hidden) return decisionMount;
    if (!cover.hidden && !map.hidden) return mapMount;
    return null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  function draw() {
    model.position.y = 0.035 * Math.sin(elapsed * 0.9);
    model.rotation.set(0.255 + 0.065 * Math.cos(elapsed * 0.65),
      -0.42 + 0.17 * Math.sin(elapsed * 0.62), -0.1 + 0.034 * Math.sin(elapsed * 0.65));
    renderer.render(scene, camera);
  }

  function animate(now) {
    // A slow-moving presentation graphic needs only 30 distinct frames per second.
    if (now - lastDraw >= 1000 / 30) {
      elapsed += lastDraw ? Math.min((now - lastDraw) / 1000, 0.12) : 0;
      lastDraw = now;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastDraw = 0;
  }

  function resize() {
    if (!renderer || !mount || mount !== visibleMount() || contextLost) return;
    const {width, height} = mount.getBoundingClientRect();
    if (!width || !height) return;
    const halfHeight = 1.8;
    const halfWidth = halfHeight * width / height;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(Math.round(width), Math.round(height), false);
    draw();
  }

  function update() {
    const target = visibleMount();
    if (mount !== target) {
      mount?.classList.remove('has-model');
      mount = target;
    }
    if (!mount || contextLost) {
      stop();
      return;
    }
    if (!loadingStarted) {
      loadingStarted = true;
      startScene();
    }
    if (!renderer) return;
    // Both diagrams use the same paper, renderer and WebGL context.
    if (renderer.domElement.parentElement !== mount) mount.append(renderer.domElement);
    resize();
    mount.classList.add('has-model');
    if (mount.closest('.slide').classList.contains('motion-paused')) stop();
    else if (!frame) frame = requestAnimationFrame(animate);
  }

  function disposeScene() {
    stop();
    model?.traverse(part => {
      part.geometry?.dispose();
      part.material?.dispose();
    });
    if (renderer) {
      renderer.dispose();
      renderer.domElement.remove();
      renderer = null;
    }
    mount?.classList.remove('has-model');
  }

  async function startScene() {
    // Classic local scripts also work when the presenter opens index.html from disk.
    try {
      await Promise.all([loadScript('assets/decision-three.min.js'), loadScript('assets/decision-document.js')]);
      if (suspended) { loadingStarted = false; return; }
      const THREE = window.LucidThree;
      const canvas = document.createElement('canvas');
      const options = {alpha: true, antialias: true, powerPreference: 'low-power'};
      const context = canvas.getContext('webgl2', options);
      if (!context) return;
      renderer = new THREE.WebGLRenderer({...options, canvas, context});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-2, 2, 1.8, -1.8, 0.1, 30);
      camera.position.z = 8;
      model = new THREE.ObjectLoader().parse(window.LucidDocumentModel);
      scene.add(model, new THREE.AmbientLight(0xecf8ff, 1.85));
      const key = new THREE.DirectionalLight(0xfffbf3, 2.0);
      key.position.set(-3, 4, 5);
      const fill = new THREE.DirectionalLight(0x9de6ea, 0.55);
      fill.position.set(4, 1, 2);
      scene.add(key, fill);
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        contextLost = true;
        mount?.classList.remove('has-model');
        stop();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        update();
      });
      update();
    } catch {
      // Both diagrams have a CSS paper fallback for unavailable WebGL or local assets.
      disposeScene();
    }
  }

  const visibility = new MutationObserver(update);
  for (const view of [cover, map, decision]) {
    visibility.observe(view, {attributes: true, attributeFilter: ['class', 'hidden']});
  }
  const bounds = new ResizeObserver(resize);
  bounds.observe(decisionMount);
  bounds.observe(mapMount);
  document.addEventListener('visibilitychange', update);
  print.addEventListener('change', update);
  window.addEventListener('pagehide', event => {
    suspended = true;
    stop();
    if (!event.persisted) disposeScene();
  });
  window.addEventListener('pageshow', () => { suspended = false; update(); });
  update();
})();
