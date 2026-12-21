const SAMPLE_INTERVAL_MS = 250;

export function createPerformanceMonitor(renderer) {
  const overlay = document.createElement("div");
  overlay.id = "performance-monitor";
  overlay.setAttribute("aria-label", "Performance statistics");
  document.body.appendChild(overlay);

  let sampleStartTime = null;
  let frameCount = 0;

  function update(currentTime) {
    if (sampleStartTime === null) sampleStartTime = currentTime;
    frameCount += 1;

    const elapsed = currentTime - sampleStartTime;
    if (elapsed < SAMPLE_INTERVAL_MS) return;

    const info = renderer.info;
    const fps = (frameCount * 1000) / elapsed;
    const averageFrameTime = elapsed / frameCount;

    overlay.textContent = [
      `FPS: ${fps.toFixed(1)}`,
      `Frame: ${averageFrameTime.toFixed(2)} ms`,
      `Draw calls: ${info.render.calls}`,
      `Triangles: ${info.render.triangles}`,
      `Geometries: ${info.memory.geometries}`,
      `Textures: ${info.memory.textures}`,
    ].join("\n");

    sampleStartTime = currentTime;
    frameCount = 0;
  }

  window.addEventListener("keydown", (event) => {
    if (event.key !== "F3") return;
    event.preventDefault();
    overlay.hidden = !overlay.hidden;
  });

  return { update };
}
