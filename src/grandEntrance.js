const assetRoot = import.meta.env.BASE_URL + 'assets/grand-entrance/';
export const entranceAsset = (name) => assetRoot + name + '.webp';
export const entranceQuote = '有幾多邂逅 會終生也未忘記';

const flightDuration = 6500;
const readingTime = 850;
const lightingDuration = 1200;
const clamp = (value) => Math.max(0, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function flightPose(progress, width, height, flight) {
  const travel = clamp((progress - .12) / .88);
  const position = mix(travel, smooth(travel), .68) * flight.length;
  const index = Math.min(Math.floor(position), flight.length - 1);
  const t = position - index;
  const u = 1 - t;
  const weights = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
  const curve = flight[index];
  const [x, y] = curve.reduce(([x, y], [px, py], i) =>
    [x + px * weights[i], y + py * weights[i]], [0, 0]);
  const [dx, dy] = [u * u, 2 * u * t, t * t].reduce(([dx, dy], weight, i) =>
    [dx + (curve[i + 1][0] - curve[i][0]) * weight, dy + (curve[i + 1][1] - curve[i][1]) * weight], [0, 0]);
  return {
    x: x * width,
    y: y * height + Math.sin(progress * 62) * Math.min(3, width / 240) * (1 - progress),
    heading: Math.atan2(dx * width, -dy * height),
  };
}

function flightAroundDrum(stage, canvas, width, height) {
  const bounds = stage.getBoundingClientRect();
  const origin = canvas.getBoundingClientRect();
  const scale = Math.max(bounds.width / stage.naturalWidth, bounds.height / stage.naturalHeight);
  // Upper-right rim, measured in the source stage image. Account for the centered cover crop.
  const rimX = bounds.left - origin.left + bounds.width / 2 + (939 - stage.naturalWidth / 2) * scale;
  const rimY = bounds.top - origin.top + bounds.height / 2 + (459 - stage.naturalHeight / 2) * scale;
  const x = rimX / width;
  const y = rimY / height;

  return [
    [[.87, .17], [.70, .15], [.49, .20], [.37, .28]],
    [[.37, .28], [.25, .36], [.22, y + .03], [.39, y + .11]],
    [[.39, y + .11], [.56, y + .19], [.83, y + .12], [.81, y + .01]],
    [[.81, y + .01], [.79, y - .10], [x + .055, y - .075], [x, y]],
  ];
}

function angleBetween(from, to) {
  const delta = to - from;
  return Math.atan2(Math.sin(delta), Math.cos(delta));
}

function image(name) {
  const sprite = new Image();
  sprite.src = entranceAsset(name);
  return sprite.decode().then(() => sprite);
}

function seededRandom() {
  let state = 17259;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sampleQuote(quote, canvas, random) {
  // Read the same layout and font as the accessible text, including mobile sizing.
  const bounds = quote.getBoundingClientRect();
  const origin = canvas.getBoundingClientRect();
  const style = getComputedStyle(quote);
  const mask = document.createElement('canvas');
  mask.width = Math.ceil(bounds.width) + 8;
  mask.height = Math.ceil(bounds.height) + 8;
  const pen = mask.getContext('2d', { willReadFrequently: true });
  pen.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
  pen.letterSpacing = style.letterSpacing;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(quote.textContent, mask.width / 2, mask.height / 2);
  const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
  const step = Math.max(1, Math.round(parseFloat(style.fontSize) / 20));
  const particles = [];
  for (let y = 0; y < mask.height; y += step) {
    for (let x = 0; x < mask.width; x += step) {
      const opacity = pixels[(y * mask.width + x) * 4 + 3] / 255;
      if (opacity < .25) continue;
      const lands = .80 + random() * .16;
      const gatherAt = .45 + random() * .18;
      particles.push({
        x: bounds.left - origin.left + x - 4,
        y: bounds.top - origin.top + y - 4,
        size: .42 + random() * .82,
        settledSize: step * .79,
        opacity,
        born: .12 + random() * .34,
        gatherAt,
        lands,
        drift: (random() - .5) * 2,
        fall: .17 + random() * .47,
        phase: random() * 2 * Math.PI,
      });
    }
  }
  return particles;
}

export function animateGrandEntrance(canvas, quote, stage, { onLighting, onSettled, onDone }) {
  const context = canvas.getContext('2d');
  let width, height, flight, particles, trailingDust, frame, start, stopped = false, settled = false;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    flight = flightAroundDrum(stage, canvas, width, height);
    const random = seededRandom();
    particles = sampleQuote(quote, canvas, random);
    for (const mote of particles) mote.source = flightPose(mote.born, width, height, flight);
    trailingDust = Array.from({ length: 240 }, (_, index) => {
      const born = .022 + (index + random()) / 252;
      return {
        born,
        source: flightPose(born, width, height, flight),
        drift: (random() - .5) * Math.min(185, width * .34),
        fall: 34 + random() * 115,
        size: .48 + random() * .92,
      };
    });
  }

  function drawDust(progress, textOpacity) {
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = '#d0b283';
    for (const mote of particles) {
      if (progress < mote.born) continue;
      const age = progress - mote.born;
      const fall = clamp(age / .73);
      const gather = smooth(clamp((progress - mote.gatherAt) / (mote.lands - mote.gatherAt)));
      const x = mote.source.x + (mote.drift * Math.min(width * .37, 360) + Math.sin(age * 9 + mote.phase) * 22) * fall;
      const y = mote.source.y + Math.min(height * .92, 650) * mote.fall * fall ** 1.2;
      const sparkle = .64 + .32 * Math.sin(progress * 61 + mote.phase);
      context.fillStyle = gather === 1 ? '#eedbb7' : '#d0b283';
      context.globalAlpha = clamp(age * 45) * mix(sparkle, mote.opacity, gather) * (1 - textOpacity * gather);
      const size = mix(mote.size, mote.settledSize, gather);
      const offset = (size - 1) / 2;
      context.fillRect(mix(x, mote.x, gather) - offset, mix(y, mote.y, gather) - offset, size, size);
    }
    context.fillStyle = '#d0b283';
    for (const mote of trailingDust) {
      const age = (progress - mote.born) / .28;
      if (age <= 0 || age >= 1) continue;
      context.globalAlpha = Math.sin(age * Math.PI) * clamp((1 - progress) * 36) * .76;
      context.fillRect(mote.source.x + mote.drift * age, mote.source.y + 5 + mote.fall * age ** 1.3, mote.size, mote.size);
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }

  function drawProfile(pose, size, heading, direction, flutter, turn, rest, opacity, [body, front, hind]) {
    const unit = size / 660;
    context.save();
    context.globalAlpha *= opacity;
    context.translate(pose.x, pose.y);
    context.rotate(heading - direction * Math.PI / 2);
    context.scale(-direction * unit * .81, unit);
    context.shadowColor = '#ffbf5880';
    context.shadowBlur = 5 * opacity;

    // The hind wing trails the forewing, and both pivot at the thorax.
    for (const [wing, phase, angle, shade] of [[hind, -.65, -.22, .78], [front, 0, .06, 1]]) {
      const stroke = Math.cos(flutter + phase) * (1 - rest);
      context.save();
      context.globalAlpha *= shade;
      context.rotate(angle + stroke * .20);
      context.scale(1, .65 + stroke * .32);
      context.drawImage(wing, -115, -218);
      context.restore();
    }

    // Keep the thorax anchored and give the long abdomen a slight follow-through.
    const abdomenStart = 215;
    context.drawImage(body, 0, 0, abdomenStart, 296, -115, -218, abdomenStart, 296);
    context.shadowBlur = 0;
    for (let x = abdomenStart; x < body.width; x += 6) {
      const strip = Math.min(6, body.width - x);
      const tail = (x - abdomenStart) / (body.width - abdomenStart);
      const bend = tail ** 2 * (8 - direction * turn * 34);
      context.drawImage(body, x, 0, strip, 296, x - 115, bend - 218, strip, 296);
    }
    context.restore();
  }

  function drawDragonfly(progress, time, [left, right, body, ...profile]) {
    const pose = flightPose(progress, width, height, flight);
    const span = Math.min(width * .10, height * .12, 96);
    const approach = smooth(clamp((progress - .10) / .49));
    const size = mix(Math.max(11, span * .13), span, approach) * mix(1, .58, smooth(clamp((progress - .69) / .31)));
    const before = flightPose(progress - .03, width, height, flight);
    const after = flightPose(progress + .035, width, height, flight);
    const flutter = (time / 1000) * Math.PI * 2 * 5 + .26 * Math.sin(time * .006);
    const rest = smooth(clamp((progress - .84) / .16));
    const landingAngle = -2.26;
    const turn = angleBetween(before.heading, after.heading);
    const travelHeading = before.heading + turn * .57;
    const heading = travelHeading + angleBetween(travelHeading, landingAngle) * rest;
    const bank = Math.sin(travelHeading) * (1 - rest);
    const foreshorten = 1 - Math.abs(bank) * .29;
    const sideView = smooth(clamp((Math.abs(bank) - .32) / .60));

    context.save();
    context.globalAlpha *= 1 - sideView;
    context.translate(pose.x, pose.y);
    context.rotate(heading);
    context.scale(size / 800 * foreshorten * mix(1, .64, sideView), size / 800 * mix(1, .85, sideView));
    context.shadowColor = '#ffbf58b0';
    context.shadowBlur = mix(7, 13, progress) * (1 - sideView);
    for (const [sprite, direction] of [[left, -1], [right, 1]]) {
      const lift = Math.cos(flutter + direction * .35);
      context.save();
      const span = mix(.24 + .76 * Math.abs(lift), .83, rest) * (1 + direction * bank * .19);
      context.transform(span, direction * lift * .23 * (1 - rest), 0, 1, 0, 0);
      context.drawImage(sprite, -400, -144);
      context.restore();
    }
    context.drawImage(body, -400, -144);
    context.restore();
    if (sideView > 0) drawProfile(pose, size, heading, Math.sign(bank), flutter, turn, rest, sideView, profile);
  }

  const sprites = ['left-wing', 'right-wing', 'body', 'profile-body', 'profile-front-wing', 'profile-hind-wing'];
  Promise.all([stage.decode(), ...sprites.map(image)]).then(([, ...sprites]) => {
    if (stopped) return;
    resize();
    window.addEventListener('resize', resize);
    function render(now) {
      start ??= now;
      const elapsed = now - start;
      const flightTime = elapsed - lightingDuration;
      const progress = clamp(flightTime / flightDuration);
      onLighting(
        smooth(clamp((elapsed - 320) / 760)),
        smooth(clamp((elapsed - 730) / 1240)),
        smooth(clamp((flightTime - flightDuration * .12) / 1500)),
      );
      const textOpacity = smooth(clamp((progress - .83) / .17));
      quote.style.setProperty('--quote-opacity', textOpacity);
      context.clearRect(0, 0, width, height);
      if (flightTime >= 0) {
        if (progress < 1) drawDust(progress, textOpacity);
        context.globalAlpha = smooth(clamp(flightTime / 320));
        drawDragonfly(progress, flightTime, sprites);
        context.globalAlpha = 1;
      }
      if (!settled && progress === 1) {
        settled = true;
        onSettled();
      }
      if (flightTime < flightDuration + readingTime) frame = requestAnimationFrame(render);
      else onDone();
    }
    frame = requestAnimationFrame(render);
  }).catch(() => { if (!stopped) onDone(); });

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  };
}
