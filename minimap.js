function addOverviewMap(map, prefecture, panel) {
  const boundaries = prefecture.features.find(feature => feature.properties.k === 'line')?.geometry;
  if (boundaries?.type !== 'MultiLineString' || !prefecture.bbox) return;

  const control = document.createElement('figure');
  control.className = 'maplibregl-ctrl minimap';
  control.innerHTML = '<canvas width="384" height="384" role="img" aria-label="広島県の輪郭と地図の表示範囲"></canvas><figcaption class="minimap-caption"><span>広島県</span><span class="minimap-key">表示範囲</span></figcaption>';
  const canvas = control.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const radius = size / 2;
  const viewColor = getComputedStyle(document.documentElement).getPropertyValue('--minimap-view').trim() || '#ffd76a';
  const [west, south, east, north] = prefecture.bbox;
  const toMercator = (lng, lat) => maplibregl.MercatorCoordinate.fromLngLat({lng, lat});
  const upperLeft = toMercator(west, north);
  const lowerRight = toMercator(east, south);
  const originX = (upperLeft.x + lowerRight.x) / 2;
  const originY = (upperLeft.y + lowerRight.y) / 2;
  const rings = boundaries.coordinates.map(ring => ring.map(([lng, lat]) => toMercator(lng, lat)));
  let furthest = 0;
  for (const ring of rings) {
    for (const {x, y} of ring) furthest = Math.max(furthest, Math.hypot(x - originX, y - originY));
  }
  if (!furthest) return;
  const scale = (radius - 12) / furthest;
  const project = ({x, y}) => [radius + (x - originX) * scale, radius + (y - originY) * scale];
  const outline = new Path2D();
  for (const ring of rings) {
    ring.forEach((point, index) => {
      const [x, y] = project(point);
      if (index === 0) outline.moveTo(x, y);
      else outline.lineTo(x, y);
    });
    outline.closePath();
  }
  const rim = new Path2D();
  rim.arc(radius, radius, radius - 4, 0, Math.PI * 2);

  const mapElement = map.getContainer();
  let frame = 0;

  function draw() {
    frame = 0;
    const mapRect = mapElement.getBoundingClientRect();
    // On phones the bottom sheet covers part of the map without resizing its canvas.
    const sheetTop = panel.getBoundingClientRect().top;
    const visibleHeight = matchMedia('(max-width:760px)').matches
      ? Math.min(mapRect.height, sheetTop - mapRect.top)
      : mapRect.height;
    const covered = control.getBoundingClientRect().bottom - mapRect.top > visibleHeight;
    control.classList.toggle('is-covered', covered);
    if (covered || visibleHeight <= 0 || mapRect.width <= 0) return;

    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = '#284e4033';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 16; x < size; x += 32) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
    }
    for (let y = 8; y < size; y += 32) {
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#739b8155';
    ctx.fill(outline, 'evenodd');
    ctx.strokeStyle = '#365d4c';
    ctx.lineWidth = 2.5;
    ctx.stroke(outline);

    const viewportPoint = (x, y) => {
      const {lng, lat} = map.unproject([x, y]);
      return project(toMercator(lng, lat));
    };
    const corners = [[0, 0], [mapRect.width, 0], [mapRect.width, visibleHeight], [0, visibleHeight]];
    const viewport = new Path2D();
    corners.forEach(([x, y], index) => {
      const point = viewportPoint(x, y);
      if (index === 0) viewport.moveTo(...point);
      else viewport.lineTo(...point);
    });
    viewport.closePath();

    ctx.save();
    ctx.clip(rim);
    ctx.fillStyle = viewColor;
    ctx.globalAlpha = 0.12;
    ctx.fill(viewport);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#26352f';
    ctx.lineWidth = 7;
    ctx.stroke(viewport);
    ctx.strokeStyle = viewColor;
    ctx.lineWidth = 4;
    ctx.stroke(viewport);
    // Highlight the rim wherever the viewport extends past the circular overview.
    ctx.clip(viewport);
    ctx.stroke(rim);
    ctx.restore();

    const center = viewportPoint(mapRect.width / 2, visibleHeight / 2);
    ctx.beginPath();
    ctx.arc(...center, 6, 0, Math.PI * 2);
    ctx.fillStyle = viewColor;
    ctx.fill();
    ctx.strokeStyle = '#152622';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#26463b';
    ctx.textAlign = 'center';
    ctx.fillText('N', radius, 25);
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const observer = new ResizeObserver(scheduleDraw);
  map.addControl({
    onAdd() {
      map.on('move', scheduleDraw);
      map.on('resize', scheduleDraw);
      observer.observe(mapElement);
      observer.observe(panel);
      scheduleDraw();
      return control;
    },
    onRemove() {
      map.off('move', scheduleDraw);
      map.off('resize', scheduleDraw);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      control.remove();
    }
  }, 'top-left');
}
