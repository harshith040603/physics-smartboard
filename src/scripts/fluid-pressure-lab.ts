// Illustration dimensions are in canvas units. Physics calculations use SI units.
const ink = '#173e52';
const water = '#54bdcd';
type Point = [number, number];

function shape(ctx: CanvasRenderingContext2D, points: Point[], fill?: string) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  } else {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function label(ctx: CanvasRenderingContext2D, x: number, y: number, value: string) {
  ctx.fillStyle = ink;
  ctx.font = 'bold 19px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(value, x, y);
}

function vessels(ctx: CanvasRenderingContext2D, cm: number, density: number) {
  const pressure = density * 10 * cm / 100;
  const force = pressure * 0.01;
  [38, 75, 120].forEach((rim, i) => {
    const x = 145 + i * 275;
    const bottom = 193;
    const height = cm * 2.5;
    const surface = 75 + (rim - 75) * height / 165;
    shape(ctx, [[x-surface,bottom-height],[x-75,bottom],[x+75,bottom],[x+surface,bottom-height]], density === 800 ? '#eab658' : water);
    shape(ctx, [[x-rim,28],[x-75,bottom],[x+75,bottom],[x+rim,28]]);
    label(ctx, x, 226, force.toFixed(1) + ' N');
  });
  return cm + ' cm depth · ' + pressure.toFixed(0) + ' Pa gauge pressure · ' + force.toFixed(1) + ' N on each base';
}

function pistons(ctx: CanvasRenderingContext2D, stroke: number, ratio: number) {
  const rise = stroke / ratio;
  const left = 210, right = 600;
  const small = 30, large = small * Math.sqrt(ratio);
  const y1 = 70 + stroke * 2, y2 = 130 - rise * 2;
  const outline: Point[] = [[left-small,y1],[left-small,210],[right+large,210],[right+large,y2],
    [right-large,y2],[right-large,193],[left+small,193],[left+small,y1]];
  shape(ctx, outline, water);
  shape(ctx, [[left-small,55], ...outline.slice(1,3), [right+large,65]]);
  shape(ctx, [[right-large,65], ...outline.slice(5,7), [left+small,55]]);
  for (const [x,y,half] of [[left,y1,small],[right,y2,large]]) {
    ctx.fillStyle = ink;
    ctx.fillRect(x-half, y-7, half*2, 7);
  }
  ctx.fillStyle = '#c47848';
  ctx.fillRect(right-29,y2-36,58,29);
  label(ctx, left, y1-15, '↓ 50 N');
  label(ctx, right, y2-45, '↑ ' + (50*ratio) + ' N');
  label(ctx, left, 235, 'Input · 10 cm²');
  label(ctx, right, 235, 'Output · ' + 10*ratio + ' cm²');
  return stroke + ' cm down · ' + rise.toFixed(2) + ' cm up · ' + 50*ratio + ' N output · ' + (50*stroke/100).toFixed(1) + ' J of work on each side';
}

document.querySelectorAll<HTMLElement>('.lab section').forEach(panel => {
  const canvas = panel.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const range = panel.querySelector('input')!;
  const select = panel.querySelector('select')!;
  const output = panel.querySelector('output')!;
  const play = panel.querySelector('button')!;
  const initialLabel = play.textContent!;
  let frame = 0;

  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const render = panel.id === 'vessels' ? vessels : pistons;
    output.value = render(ctx, Number(range.value), Number(select.value));
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = initialLabel;
  }
  play.addEventListener('click', () => {
    if (frame) { stop(); return; }
    const max = Number(range.max);
    const from = Number(range.value) === max ? 0 : Number(range.value);
    const start = performance.now();
    play.textContent = 'Pause';
    function tick(now: number) {
      const value = Math.min(max, from + (now-start)*max/5000);
      range.value = String(Math.round(value));
      draw();
      if (value < max) frame = requestAnimationFrame(tick);
      else stop();
    }
    frame = requestAnimationFrame(tick);
  });
  range.addEventListener('input', () => { stop(); draw(); });
  select.addEventListener('change', draw);
  panel.querySelector('[data-reset]')!.addEventListener('click', () => {
    stop();
    range.value = range.defaultValue;
    select.value = select.querySelector('option[selected]')?.value ?? select.options[0].value;
    draw();
  });
  draw();
});
