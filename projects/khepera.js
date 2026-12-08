
/* ========================================
   KHEPERA IV — SCIENTIFIC VISUALIZATIONS
   ======================================== */

(() => {
  const colors = {
    background: "#17191b",
    grid: "#303234",
    muted: "#888888",
    white: "#dededb",
    red: "#e34346",
  };

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  /* ========================================
     01 — SHARED DRAWING FUNCTIONS
     ======================================== */

  function createScene(id, render) {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let visible = false;
    let time = 0;
    let previous = null;
    let animationId = null;

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      draw(0);
    }

    function draw(dt) {
      ctx.clearRect(0, 0, width, height);

      render(ctx, width, height, time, dt);
    }

    function frame(timestamp) {
      animationId = null;

      const dt = previous === null
        ? 0
        : Math.min((timestamp - previous) / 1000, 0.05);

      previous = timestamp;
      time += dt;

      draw(dt);

      if (visible && !reducedMotion.matches) {
        animationId = requestAnimationFrame(frame);
      }
    }

    function update() {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }

      previous = null;

      if (visible && !reducedMotion.matches) {
        animationId = requestAnimationFrame(frame);
      } else {
        draw(0);
      }
    }

    new ResizeObserver(resize).observe(canvas);

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(canvas);

    reducedMotion.addEventListener("change", update);

    resize();

    return {
      redraw: () => draw(0),
    };
  }

  function line(ctx, a, b, color, dash = []) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash(dash);
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function grid(ctx, width, height) {
    for (let x = 0; x < width; x += 20) {
      line(ctx, [x, 0], [x, height], colors.grid);
    }

    for (let y = 0; y < height; y += 20) {
      line(ctx, [0, y], [width, y], colors.grid);
    }
  }

  function label(ctx, text, x, y, color = colors.muted) {
    ctx.fillStyle = color;
    ctx.font = "10px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.fillText(text, x, y);
  }

  function robot(ctx, x, y, angle, radius, leader = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const color = leader ? colors.red : colors.white;

    ctx.fillStyle = "#252729";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Differential-drive wheels

    ctx.fillStyle = colors.white;

    ctx.fillRect(
      -radius * 0.55,
      -radius,
      radius * 1.1,
      radius * 0.3
    );

    ctx.fillRect(
      -radius * 0.55,
      radius * 0.7,
      radius * 1.1,
      radius * 0.3
    );

    // Central tracking marker

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Heading indicator

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radius * 1.4, 0);
    ctx.lineTo(radius, -radius * 0.25);

    ctx.moveTo(radius * 1.4, 0);
    ctx.lineTo(radius, radius * 0.25);
    ctx.stroke();

    ctx.restore();
  }

  function polygon(ctx, points, color, fill = null) {
    ctx.beginPath();

    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(...p);
      else ctx.lineTo(...p);
    });

    ctx.closePath();

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /* ========================================
     02 — INDIVIDUAL VS COLLECTIVE MOTION
     ======================================== */

  let playing = !reducedMotion.matches;
  let speed = 1;
  let motionTime = 0;

  const motionScene = createScene(
    "collective-motion",
    (ctx, w, h, time, dt) => {
      if (playing) motionTime += dt * speed * 0.65;

      const t = motionTime;
      const cy = h * 0.5;
      const r = Math.min(w * 0.13, h * 0.22);
      const offset = Math.min(w * 0.075, 36);
      const size = Math.min(w * 0.026, 12);

      grid(ctx, w, h);

      line(
        ctx,
        [w / 2, 0],
        [w / 2, h],
        "#555555"
      );

      label(ctx, "INDEPENDENT", w * 0.25, 24);
      label(ctx, "COORDINATED", w * 0.75, 24, colors.red);

      function independent(s, i) {
        const a = s * (1 + i * 0.12) + i * 2.1;

        return [
          w * 0.25 + r * Math.cos(a),
          cy + r * 1.2 * Math.sin(a),
        ];
      }

      function collective(s, i) {
        const a = s + Math.PI / 2;

        const x = i === 0 ? 0 : -offset;

        const y = i === 0
          ? 0
          : (i === 1 ? -1 : 1) * offset * 0.75;

        return [
          w * 0.75 + r * 0.65 * Math.cos(s)
            + x * Math.cos(a) - y * Math.sin(a),

          cy + r * 0.65 * Math.sin(s)
            + x * Math.sin(a) + y * Math.cos(a),
        ];
      }

      [independent, collective].forEach((fn, side) => {
        const points = [0, 1, 2].map(i => fn(t, i));

        for (let i = 0; i < 3; i++) {
          ctx.beginPath();

          for (let j = 0; j < 100; j++) {
            const p = fn(t - (99 - j) * 0.025, i);

            if (j === 0) ctx.moveTo(...p);
            else ctx.lineTo(...p);
          }

          ctx.strokeStyle = side
            ? (i === 0 ? colors.red : "#804247")
            : "#666666";

          ctx.lineWidth = 1;
          ctx.stroke();
        }

        if (side === 1) {
          polygon(ctx, points, colors.red, "#b8202512");
        }

        points.forEach((p, i) => {
          const next = fn(t + 0.001, i);

          const angle = Math.atan2(
            next[1] - p[1],
            next[0] - p[0]
          );

          robot(ctx, ...p, angle, size, side === 1 && i === 0);
        });
      });

      label(ctx, "INDIVIDUAL GOALS", w * 0.25, h - 20);
      label(ctx, "SHARED GOAL", w * 0.75, h - 20, colors.red);
    }
  );

  const toggle = document.getElementById("motion-toggle");

  if (toggle) {
    toggle.textContent = playing ? "Pause" : "Play";

    toggle.addEventListener("click", () => {
      playing = !playing;
      toggle.textContent = playing ? "Pause" : "Play";
      motionScene?.redraw();
    });
  }

  document
    .getElementById("motion-speed")
    ?.addEventListener("input", event => {
      speed = Number(event.target.value);
    });

  /* ========================================
     03 — FORMATION ARCHITECTURES
     ======================================== */

  let formationMode = "leader";

  const descriptions = {
    behaviour: {
      title: "Behaviour-based control",
      text: "Individual behaviours such as attraction, separation and obstacle avoidance are combined to generate coordinated motion.",
      note: "LOCAL BEHAVIOURAL INTERACTIONS",
    },

    virtual: {
      title: "Virtual structure",
      text: "The robots track positions associated with a common virtual geometric structure.",
      note: "SHARED GEOMETRIC REFERENCE",
    },

    leader: {
      title: "Leader-follower",
      text: "The leader provides a moving reference. Each follower adjusts its motion to maintain a desired relative position.",
      note: "APPROACH INVESTIGATED IN THIS PROJECT",
    },
  };

  const formationScene = createScene(
    "formation-architectures",
    (ctx, w, h, time) => {
      grid(ctx, w, h);

      const t = time * 0.6;
      const cx = w / 2 + Math.sin(t * 0.7) * w * 0.08;
      const cy = h / 2;

      const s = Math.min(w * 0.22, h * 0.25, 100);
      const a = 0.4 * Math.sin(t);
      const radius = Math.min(w * 0.045, 18);

      const offsets = [
        [s, 0],
        [-s, -s * 0.8],
        [-s, s * 0.8],
      ];

      const points = offsets.map(([x, y], i) => {
        const dx = formationMode === "behaviour"
          ? Math.sin(t * 1.7 + i * 2) * 14
          : 0;

        const dy = formationMode === "behaviour"
          ? Math.cos(t * 1.4 + i * 2) * 12
          : 0;

        return [
          cx + x * Math.cos(a) - y * Math.sin(a) + dx,
          cy + x * Math.sin(a) + y * Math.cos(a) + dy,
        ];
      });

      if (formationMode === "behaviour") {
        points.forEach((p, i) => {
          ctx.beginPath();
          ctx.arc(...p, s * 0.75, 0, Math.PI * 2);
          ctx.fillStyle = "#b8202512";
          ctx.fill();
          ctx.strokeStyle = "#804247";
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          line(
            ctx,
            p,
            points[(i + 1) % 3],
            "#804247",
            [4, 4]
          );
        });
      }

      if (formationMode === "virtual") {
        polygon(ctx, points, colors.red, "#b8202520");

        line(ctx, [cx - 10, cy], [cx + 10, cy], colors.red);
        line(ctx, [cx, cy - 10], [cx, cy + 10], colors.red);

        label(ctx, "VIRTUAL REFERENCE", cx, cy - 20, colors.red);
      }

      if (formationMode === "leader") {
        [1, 2].forEach(i => {
          const start = points[0];
          const end = points[i];

          line(ctx, start, end, colors.red, [5, 5]);

          const angle = Math.atan2(
            end[1] - start[1],
            end[0] - start[0]
          );

          const x = start[0] + (end[0] - start[0]) * 0.6;
          const y = start[1] + (end[1] - start[1]) * 0.6;

          line(ctx, [x, y], [
            x - 10 * Math.cos(angle - 0.5),
            y - 10 * Math.sin(angle - 0.5),
          ], colors.red);

          line(ctx, [x, y], [
            x - 10 * Math.cos(angle + 0.5),
            y - 10 * Math.sin(angle + 0.5),
          ], colors.red);
        });
      }

      points.forEach((p, i) => {
        const isLeader = formationMode === "leader" && i === 0;

        robot(ctx, ...p, a, radius, isLeader);

        const name = formationMode === "leader"
          ? (i === 0 ? "LEADER" : `FOLLOWER ${i}`)
          : `AGENT ${i + 1}`;

        label(
          ctx,
          name,
          p[0],
          p[1] + radius + 19,
          isLeader ? colors.red : colors.white
        );
      });
    }
  );

  document.querySelectorAll("[data-formation]").forEach(button => {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.formation === formationMode)
    );

    button.addEventListener("click", () => {
      formationMode = button.dataset.formation;

      document.querySelectorAll("[data-formation]").forEach(b => {
        const active = b === button;

        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      const data = descriptions[formationMode];

      document.getElementById("formation-title").textContent =
        data.title;

      document.getElementById("formation-description").textContent =
        data.text;

      document.getElementById("formation-note").textContent =
        data.note;

      formationScene?.redraw();
    });
  });

  /* ========================================
     04 — MODEL VS REALITY
     ======================================== */

  createScene("model-reality", (ctx, w, h, time) => {
    grid(ctx, w, h);

    const progress = reducedMotion.matches
      ? 1
      : Math.min((time % 8) / 6, 1);

    const half = w / 2;

    line(ctx, [half, 0], [half, h], "#555555");

    label(ctx, "IDEAL MODEL", half * 0.5, 24);
    label(ctx, "PHYSICAL SYSTEM", half * 1.5, 24);

    function trajectory(s, side, disturbed = false) {
      const x = side * half + half * (0.12 + 0.76 * s);

      let y = h * 0.7 - h * 0.38 * Math.sin(Math.PI * s);

      if (disturbed) {
        y += h * 0.025 * Math.sin(s * 35);
        y += h * 0.018 * Math.sin(s * 73);
        y += h * 0.04 * s;
      }

      return [x, y];
    }

    function trace(side, disturbed, end, color, dash = []) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(dash);

      for (let i = 0; i <= 150; i++) {
        const p = trajectory(i / 150 * end, side, disturbed);

        if (i === 0) ctx.moveTo(...p);
        else ctx.lineTo(...p);
      }

      ctx.stroke();
      ctx.setLineDash([]);
    }

    trace(0, false, 1, "#555555", [4, 4]);
    trace(1, false, 1, "#777777", [4, 4]);

    trace(0, false, progress, colors.red);
    trace(1, true, progress, colors.red);

    [0, 1].forEach(side => {
      const p = trajectory(progress, side, side === 1);

      const next = trajectory(
        progress + 0.001,
        side,
        side === 1
      );

      const angle = Math.atan2(
        next[1] - p[1],
        next[0] - p[0]
      );

      robot(ctx, ...p, angle, 10);
    });

    label(ctx, "REFERENCE TRAJECTORY", half * 0.5, h - 18);
    label(ctx, "ILLUSTRATIVE DEVIATIONS", half * 1.5, h - 18);
  });
})();


/* ========================================
   GENERATIVE EDITORIAL MARGIN
======================================== */

(() => {
  const canvas = document.getElementById(
    "project-margin-animation"
  );

  const overview = document.getElementById("overview");
  const conclusion = document.getElementById("conclusion");
  const main = canvas?.closest("main");

  if (!canvas || !overview || !conclusion || !main) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Move the canvas outside the Overview section.
  main.classList.add("project-with-margin");
  main.prepend(canvas);

  const desktop = window.matchMedia(
    "(min-width: 1100px)"
  );

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  const config = {
    lines: 28,
    speed: 0.000085,
    frequency: 0.013,
    amplitude: 0.37,
    opacity: 0.065,
    lineWidth: 0.9,
    resolution: 3,
  };

  let width = 0;
  let height = 0;
  let offset = 0;
  let animationId = null;

  function resize() {
    if (!desktop.matches) return false;

    const mainRect = main.getBoundingClientRect();
    const start = overview.getBoundingClientRect().top;
    const end = conclusion.getBoundingClientRect().bottom;

    // Render only the visible portion of the margin.
    const visibleStart = Math.max(start, 0);
    const visibleEnd = Math.min(end, window.innerHeight);

    if (visibleEnd <= visibleStart) {
      canvas.style.height = "0px";
      return false;
    }

    canvas.style.top =
      `${visibleStart - mainRect.top}px`;

    canvas.style.height =
      `${visibleEnd - visibleStart}px`;

    offset = visibleStart - start;

    const newWidth = canvas.clientWidth;
    const newHeight = canvas.clientHeight;

    const dpr = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    const pixelWidth = Math.round(newWidth * dpr);
    const pixelHeight = Math.round(newHeight * dpr);

    if (
      canvas.width !== pixelWidth ||
      canvas.height !== pixelHeight
    ) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    width = newWidth;
    height = newHeight;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    return width > 0 && height > 0;
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);

    for (let j = 0; j < config.lines; j++) {
      ctx.beginPath();

      const opacity = config.opacity + j * 0.003;

      ctx.strokeStyle =
        `rgba(190, 25, 30, ${opacity})`;

      ctx.lineWidth = config.lineWidth;

      for (
        let y = 0;
        y <= height + config.resolution;
        y += config.resolution
      ) {
        // Global vertical coordinate ensures continuity.
        const globalY = y + offset;

        const phase =
          globalY * config.frequency +
          time * config.speed;

        const x =
          width *
          (
            0.5 +
            config.amplitude *
              Math.sin(phase + j * 0.055) +
            0.19 *
              Math.sin(phase * 2.1 + j * 0.075)
          );

        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.stroke();
    }
  }

  function animate(time) {
    animationId = null;

    if (!desktop.matches || document.hidden) return;
    if (!resize()) return;

    draw(reducedMotion.matches ? 0 : time);

    if (!reducedMotion.matches) {
      animationId = requestAnimationFrame(animate);
    }
  }

  function update() {
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    if (!desktop.matches || document.hidden) return;

    animationId = requestAnimationFrame(animate);
  }

  window.addEventListener("scroll", () => {
    if (animationId === null) update();
  }, { passive: true });

  window.addEventListener("resize", update);

  new ResizeObserver(update).observe(main);

  desktop.addEventListener("change", update);
  reducedMotion.addEventListener("change", update);

  document.addEventListener(
    "visibilitychange",
    update
  );

  update();
})();



/* ========================================
   SWISTRACK — INTERACTIVE VISION PIPELINE
======================================== */

(() => {
  const canvas = document.getElementById("vision-canvas");

  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const slider = document.getElementById("vision-slider");
  const previous = document.getElementById("vision-prev");
  const next = document.getElementById("vision-next");
  const counter = document.getElementById("vision-counter");
  const title = document.getElementById("vision-title");
  const description = document.getElementById("vision-text");

  const W = canvas.width;
  const H = canvas.height;

  const stages = [
    {
      title: "Image acquisition",
      text: "The overhead camera captures the experimental arena and the three mobile robotic agents.",
    },
    {
      title: "Grayscale conversion",
      text: "Colour information is converted into grayscale intensity for subsequent image processing.",
    },
    {
      title: "Adaptive background subtraction",
      text: "The reference background is removed to isolate objects introduced into the experimental arena.",
    },
    {
      title: "Thresholding",
      text: "Intensity thresholding produces a binary representation of candidate objects.",
    },
    {
      title: "Blob detection",
      text: "Connected regions are detected and their geometric properties are extracted.",
    },
    {
      title: "Circular barcode recognition",
      text: "Circular markers provide individual identification and orientation. Camera calibration converts image coordinates into physical coordinates.",
    },
  ];

  const robots = [
    { x: 180, y: 125, angle: -0.5, id: 1 },
    { x: 570, y: 170, angle: 0.35, id: 2 },
    { x: 300, y: 320, angle: -1.1, id: 3 },
  ];

  const radius = 42;
  let stage = 0;

  function circle(x, y, r, fill, stroke = null) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }

    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(255,255,255,0.055)";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  function drawRobot(robot, grayscale) {
    ctx.save();
    ctx.translate(robot.x, robot.y);
    ctx.rotate(robot.angle);

    // Robot shadow
    circle(4, 6, radius + 1, "rgba(0,0,0,0.3)");

    // Robot body
    circle(
      0,
      0,
      radius,
      grayscale ? "#d0d0d0" : "#e7e5df"
    );

    // Blue outer edge
    ctx.lineWidth = 3;

    circle(
      0,
      0,
      radius - 1,
      null,
      grayscale ? "#777777" : "#547da6"
    );

    // Circular identification marker
    circle(0, 0, 33, "#222222");
    circle(0, 0, 23, "#dddddd");
    circle(0, 0, 13, "#222222");

    // Illustrative identification pattern
    ctx.fillStyle = "#dddddd";
    ctx.fillRect(0, -4, 33, 8);

    if (robot.id === 2) {
      ctx.fillRect(-4, 0, 8, 23);
    }

    if (robot.id === 3) {
      ctx.fillRect(-4, -23, 8, 23);
    }

    ctx.restore();
  }

  function drawArrow(x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.strokeStyle = "#e34346";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(72, 0);
    ctx.lineTo(61, -7);
    ctx.moveTo(72, 0);
    ctx.lineTo(61, 7);
    ctx.stroke();

    ctx.restore();
  }

  function draw() {
    const backgrounds = [
      "#363c3d",
      "#626262",
      "#171717",
      "#eeeeee",
      "#17191b",
      "#17191b",
    ];

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = backgrounds[stage];
    ctx.fillRect(0, 0, W, H);

    if (stage === 0 || stage === 5) {
      drawGrid();
    }

    robots.forEach((robot) => {
      const { x, y, id, angle } = robot;

      // Stages 1 and 2: acquisition and grayscale
      if (stage < 2) {
        drawRobot(robot, stage === 1);
      }

      // Stage 3: background subtraction
      else if (stage === 2) {
        circle(x, y, radius, "#cccccc");
        circle(x, y, 29, "#252525");
        circle(x, y, 19, "#cccccc");
      }

      // Stage 4: binary thresholding
      else if (stage === 3) {
        circle(x, y, radius, "#111111");
        circle(x, y, 28, "#eeeeee");
        circle(x, y, 16, "#111111");
      }

      // Stage 5: blob detection
      else if (stage === 4) {
        circle(x, y, radius, "#cccccc");

        ctx.strokeStyle = "#e34346";
        ctx.lineWidth = 2;

        ctx.strokeRect(
          x - radius - 7,
          y - radius - 7,
          (radius + 7) * 2,
          (radius + 7) * 2
        );

        ctx.beginPath();
        ctx.moveTo(x - 10, y);
        ctx.lineTo(x + 10, y);
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x, y + 10);
        ctx.stroke();

        ctx.fillStyle = "#e34346";
        ctx.font = "13px monospace";
        ctx.fillText(`BLOB 0${id}`, x - 48, y - 60);
      }

      // Stage 6: identification and orientation
      else {
        ctx.lineWidth = 2;

        circle(x, y, radius, "#222528", "#dddddd");
        circle(x, y, 23, null, "#dddddd");

        drawArrow(x, y, angle);

        ctx.fillStyle = "#e34346";
        ctx.font = "15px monospace";
        ctx.fillText(`ID 0${id}`, x - 35, y - 60);

        ctx.fillStyle = "#dddddd";
        ctx.font = "14px monospace";
        ctx.fillText(
          `(x${id}, y${id}, θ${id})`,
          x + 55,
          y + 35
        );
      }
    });

    // Technical annotation
    ctx.fillStyle = stage === 3 ? "#555555" : "#aaaaaa";
    ctx.font = "12px monospace";

    ctx.fillText(
      "CONCEPTUAL VISION PIPELINE",
      18,
      H - 18
    );
  }

  function update(value) {
    stage = Math.max(0, Math.min(5, Number(value)));

    slider.value = stage;

    counter.textContent = `0${stage + 1} / 06`;
    title.textContent = stages[stage].title;
    description.textContent = stages[stage].text;

    previous.disabled = stage === 0;
    next.disabled = stage === 5;

    draw();
  }

  slider.addEventListener("input", () => {
    update(slider.value);
  });

  previous.addEventListener("click", () => {
    update(stage - 1);
  });

  next.addEventListener("click", () => {
    update(stage + 1);
  });

  update(0);
})();


/* ========================================
   ARCHITECTURE — ANIMATION OPTIMIZATION
======================================== */

(() => {
  const panels = document.querySelectorAll(
    ".architecture-panel"
  );

  if (!panels.length) return;

  const visiblePanels = new Set();

  function updateAnimations() {
    panels.forEach((panel) => {
      panel.classList.toggle(
        "is-visible",
        visiblePanels.has(panel) && !document.hidden
      );
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visiblePanels.add(entry.target);
        } else {
          visiblePanels.delete(entry.target);
        }
      });

      updateAnimations();
    },
    { threshold: 0.1 }
  );

  panels.forEach((panel) => observer.observe(panel));

  document.addEventListener(
    "visibilitychange",
    updateAnimations
  );
})();


/* ========================================
   SWISTRACK — INTERACTIVE FRAME DECODER
======================================== */

(() => {
  const decoder = document.getElementById("frame-decoder");

  if (!decoder) return;

  const fields = decoder.querySelectorAll(
    "[data-frame-title]"
  );

  const title = document.getElementById(
    "frame-field-title"
  );

  const description = document.getElementById(
    "frame-field-description"
  );

  if (!title || !description) return;

  function selectField(field) {
    fields.forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        button === field ? "true" : "false"
      );
    });

    title.textContent = field.dataset.frameTitle;

    description.textContent =
      field.dataset.frameDescription;
  }

  fields.forEach((field) => {
    field.addEventListener("click", () => {
      selectField(field);
    });
  });
})();



/* ========================================
   CONTROL STRATEGIES — GRAPHICAL UTILITIES
======================================== */

(() => {
  const RED = "#e34346";
  const WHITE = "#dddddd";
  const MUTED = "#888888";
  const DARK = "#17191b";

  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  function wrapAngle(angle) {
    return Math.atan2(
      Math.sin(angle),
      Math.cos(angle)
    );
  }

  function line(
    ctx,
    x1,
    y1,
    x2,
    y2,
    color = WHITE,
    width = 1,
    dash = []
  ) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function arrow(
    ctx,
    x1,
    y1,
    x2,
    y2,
    color = WHITE,
    width = 1.5
  ) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 8;

    line(ctx, x1, y1, x2, y2, color, width);

    line(
      ctx,
      x2,
      y2,
      x2 - head * Math.cos(angle - Math.PI / 6),
      y2 - head * Math.sin(angle - Math.PI / 6),
      color,
      width
    );

    line(
      ctx,
      x2,
      y2,
      x2 - head * Math.cos(angle + Math.PI / 6),
      y2 - head * Math.sin(angle + Math.PI / 6),
      color,
      width
    );
  }

  function text(
    ctx,
    value,
    x,
    y,
    color = WHITE,
    size = 12,
    align = "left"
  ) {
    ctx.save();
    ctx.font = `${size}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
    ctx.restore();
  }

  function circle(
    ctx,
    x,
    y,
    radius,
    stroke,
    fill = null
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function grid(ctx, width, height, spacing = 25) {
    ctx.fillStyle = DARK;
    ctx.fillRect(0, 0, width, height);

    for (let x = 0; x <= width; x += spacing) {
      line(
        ctx,
        x,
        0,
        x,
        height,
        "rgba(255,255,255,0.055)"
      );
    }

    for (let y = 0; y <= height; y += spacing) {
      line(
        ctx,
        0,
        y,
        width,
        y,
        "rgba(255,255,255,0.055)"
      );
    }
  }

  function robot(
    ctx,
    x,
    y,
    heading,
    color = WHITE,
    radius = 23
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-heading);

    // Robot body
    circle(
      ctx,
      0,
      0,
      radius,
      color,
      "#292b2d"
    );

    // Differential-drive wheels
    ctx.fillStyle = "#bfc1c3";

    ctx.fillRect(
      -radius * 0.55,
      -radius - 2,
      radius * 1.1,
      7
    );

    ctx.fillRect(
      -radius * 0.55,
      radius - 5,
      radius * 1.1,
      7
    );

    // Central tracking marker
    circle(
      ctx,
      0,
      0,
      radius * 0.48,
      "#777777"
    );

    circle(ctx, 0, 0, 2, color, color);

    // Robot heading
    arrow(
      ctx,
      0,
      0,
      radius + 24,
      0,
      color,
      1.5
    );

    ctx.restore();
  }

  function angleArc(
    ctx,
    x,
    y,
    radius,
    start,
    end,
    color,
    label,
    labelOffset = 14
  ) {
    const delta = wrapAngle(end - start);

    if (Math.abs(delta) < 0.015) return;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    ctx.beginPath();

    ctx.arc(
      x,
      y,
      radius,
      -start,
      -(start + delta),
      delta > 0
    );

    ctx.stroke();
    ctx.restore();

    const mid = start + delta / 2;

    text(
      ctx,
      label,
      x + (radius + labelOffset) * Math.cos(mid),
      y - (radius + labelOffset) * Math.sin(mid),
      color,
      13,
      "center"
    );
  }

  /* ========================================
     A — VILLELA POSITION GEOMETRY
  ======================================== */

  function initVillela() {
    const canvas =
      document.getElementById("villela-canvas");

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    const headingInput =
      document.getElementById("villela-heading");

    const headingValue =
      document.getElementById("villela-heading-value");

    const distanceValue =
      document.getElementById("villela-distance");

    const alphaValue =
      document.getElementById("villela-alpha");

    const errorValue =
      document.getElementById("villela-error");

    const resetButton =
      document.getElementById("villela-reset");

    const W = canvas.width;
    const H = canvas.height;

    // Illustrative graphical scale:
    // 6 canvas units represent 1 cm.
    const scale = 6;

    const origin = {
      x: 55,
      y: H - 45
    };

    const C = {
      x: 220,
      y: 295
    };

    const P = {
      x: 590,
      y: 120
    };

    let heading = toRad(20);
    let dragging = false;

    function draw() {
      grid(ctx, W, H);

      // Global reference frame
      arrow(
        ctx,
        origin.x,
        origin.y,
        W - 30,
        origin.y,
        MUTED
      );

      arrow(
        ctx,
        origin.x,
        origin.y,
        origin.x,
        25,
        MUTED
      );

      text(ctx, "X", W - 20, origin.y + 15);
      text(ctx, "Y", origin.x - 15, 20);
      text(ctx, "O", origin.x - 15, origin.y + 15);

      const dx = P.x - C.x;
      const dy = C.y - P.y;

      const distance = Math.hypot(dx, dy) / scale;

      const alpha = Math.atan2(dy, dx);

      const error = wrapAngle(alpha - heading);

      // Cartesian projections of the target
      line(
        ctx,
        P.x,
        P.y,
        P.x,
        origin.y,
        "#555555",
        1,
        [5, 5]
      );

      line(
        ctx,
        origin.x,
        P.y,
        P.x,
        P.y,
        "#555555",
        1,
        [5, 5]
      );

      text(
        ctx,
        "xₚ",
        P.x,
        origin.y + 18,
        MUTED,
        12,
        "center"
      );

      text(
        ctx,
        "yₚ",
        origin.x - 18,
        P.y,
        MUTED,
        12,
        "center"
      );

      // Cartesian projections of the robot
      line(
        ctx,
        C.x,
        C.y,
        C.x,
        origin.y,
        "#555555",
        1,
        [5, 5]
      );

      line(
        ctx,
        origin.x,
        C.y,
        C.x,
        C.y,
        "#555555",
        1,
        [5, 5]
      );

      text(
        ctx,
        "x꜀",
        C.x,
        origin.y + 18,
        MUTED,
        12,
        "center"
      );

      text(
        ctx,
        "y꜀",
        origin.x - 18,
        C.y,
        MUTED,
        12,
        "center"
      );

      // Horizontal reference at the robot
      line(
        ctx,
        C.x,
        C.y,
        C.x + 145,
        C.y,
        MUTED,
        1,
        [4, 5]
      );

      // Distance between robot and target
      line(
        ctx,
        C.x,
        C.y,
        P.x,
        P.y,
        RED,
        1.6,
        [7, 5]
      );

      text(
        ctx,
        "d",
        (C.x + P.x) / 2 + 12,
        (C.y + P.y) / 2 - 15,
        RED,
        16
      );

      // Target direction alpha
      angleArc(
        ctx,
        C.x,
        C.y,
        115,
        0,
        alpha,
        MUTED,
        "α"
      );

      // Robot orientation theta
      angleArc(
        ctx,
        C.x,
        C.y,
        85,
        0,
        heading,
        WHITE,
        "θ"
      );

      // Orientation error
      angleArc(
        ctx,
        C.x,
        C.y,
        58,
        heading,
        alpha,
        RED,
        "θₑ",
        12
      );

      robot(
        ctx,
        C.x,
        C.y,
        heading,
        WHITE,
        25
      );

      text(
        ctx,
        "C",
        C.x - 36,
        C.y + 28,
        WHITE,
        14
      );

      // Target crosshair
      circle(ctx, P.x, P.y, 13, RED);

      line(
        ctx,
        P.x - 19,
        P.y,
        P.x + 19,
        P.y,
        RED,
        1.5
      );

      line(
        ctx,
        P.x,
        P.y - 19,
        P.x,
        P.y + 19,
        RED,
        1.5
      );

      circle(ctx, P.x, P.y, 3, RED, RED);

      text(
        ctx,
        "P",
        P.x + 24,
        P.y - 20,
        RED,
        15
      );

      // Readouts
      distanceValue.textContent =
        `${distance.toFixed(1)} cm`;

      alphaValue.textContent =
        `${toDeg(alpha).toFixed(1)}°`;

      errorValue.textContent =
        `${toDeg(error).toFixed(1)}°`;

      headingValue.textContent =
        `${Math.round(toDeg(heading))}°`;
    }

    function moveTarget(event) {
      const rect = canvas.getBoundingClientRect();

      const x =
        (event.clientX - rect.left) *
        (W / rect.width);

      const y =
        (event.clientY - rect.top) *
        (H / rect.height);

      P.x = Math.max(
        origin.x + 25,
        Math.min(W - 40, x)
      );

      P.y = Math.max(
        40,
        Math.min(origin.y - 25, y)
      );

      // Avoid undefined target direction at C = P.
      if (Math.hypot(P.x - C.x, P.y - C.y) < 8) {
        P.x = C.x + 8;
      }

      draw();
    }

    canvas.addEventListener(
      "pointerdown",
      (event) => {
        dragging = true;

        canvas.setPointerCapture(
          event.pointerId
        );

        moveTarget(event);
      }
    );

    canvas.addEventListener(
      "pointermove",
      (event) => {
        if (dragging) moveTarget(event);
      }
    );

    canvas.addEventListener(
      "pointerup",
      () => {
        dragging = false;
      }
    );

    canvas.addEventListener(
      "pointercancel",
      () => {
        dragging = false;
      }
    );

    canvas.addEventListener(
      "lostpointercapture",
      () => {
        dragging = false;
      }
    );

    headingInput.addEventListener(
      "input",
      () => {
        heading = toRad(
          Number(headingInput.value)
        );

        draw();
      }
    );

    resetButton.addEventListener(
      "click",
      () => {
        P.x = 590;
        P.y = 120;

        headingInput.value = 20;
        heading = toRad(20);

        draw();
      }
    );

    draw();
  }

  /* ========================================
     D — FORMATION GEOMETRY
  ======================================== */

  function initFormationGeometry() {
    const canvas = document.getElementById(
      "formation-geometry-canvas"
    );

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    const angleInput =
      document.getElementById("formation-angle");

    const uInput =
      document.getElementById("formation-u");

    const vInput =
      document.getElementById("formation-v");

    const angleValue =
      document.getElementById("formation-angle-value");

    const uValue =
      document.getElementById("formation-u-value");

    const vValue =
      document.getElementById("formation-v-value");

    const W = canvas.width;
    const H = canvas.height;

    const scale = 4;

    const L = {
      x: W / 2,
      y: H / 2
    };

    function draw() {
      const theta = toRad(
        Number(angleInput.value)
      );

      const u = Number(uInput.value);
      const v = Number(vInput.value);

      grid(ctx, W, H);

      // Local leader coordinates -> global canvas.
      // Canvas Y increases downwards.
      function transform(localU, localV) {
        return {
          x:
            L.x +
            scale *
              (
                localU * Math.cos(theta) -
                localV * Math.sin(theta)
              ),

          y:
            L.y -
            scale *
              (
                localU * Math.sin(theta) +
                localV * Math.cos(theta)
              )
        };
      }

      const F1 = transform(-u, v);
      const F2 = transform(-u, -v);
      const middle = transform(-u, 0);

      // Global reference frame
      arrow(
        ctx,
        50,
        H - 35,
        145,
        H - 35,
        MUTED
      );

      arrow(
        ctx,
        50,
        H - 35,
        50,
        H - 130,
        MUTED
      );

      text(ctx, "X", 155, H - 35, MUTED);
      text(ctx, "Y", 50, H - 142, MUTED);

      // Local leader reference frame
      const uAxis = transform(27, 0);
      const uBack = transform(-40, 0);
      const vAxis = transform(0, 25);
      const vBack = transform(0, -25);

      line(
        ctx,
        uBack.x,
        uBack.y,
        L.x,
        L.y,
        MUTED,
        1,
        [5, 5]
      );

      line(
        ctx,
        vBack.x,
        vBack.y,
        L.x,
        L.y,
        MUTED,
        1,
        [5, 5]
      );

      arrow(
        ctx,
        L.x,
        L.y,
        uAxis.x,
        uAxis.y,
        RED
      );

      arrow(
        ctx,
        L.x,
        L.y,
        vAxis.x,
        vAxis.y,
        WHITE
      );

      text(
        ctx,
        "u",
        uAxis.x + 10 * Math.cos(theta),
        uAxis.y - 10 * Math.sin(theta),
        RED,
        14,
        "center"
      );

      text(
        ctx,
        "v",
        vAxis.x - 12 * Math.sin(theta),
        vAxis.y - 12 * Math.cos(theta),
        WHITE,
        14,
        "center"
      );

      // Global horizontal direction through leader
      line(
        ctx,
        L.x,
        L.y,
        L.x + 150,
        L.y,
        MUTED,
        1,
        [4, 5]
      );

      // Leader orientation
      angleArc(
        ctx,
        L.x,
        L.y,
        65,
        0,
        theta,
        RED,
        "θL"
      );

      // Desired triangular formation
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(L.x, L.y);
      ctx.lineTo(F1.x, F1.y);
      ctx.lineTo(F2.x, F2.y);
      ctx.closePath();

      ctx.fillStyle = "rgba(227,67,70,0.045)";
      ctx.fill();

      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.restore();

      // Longitudinal offset dimension
      const dimU1 = transform(0, -v - 7);
      const dimU2 = transform(-u, -v - 7);

      line(
        ctx,
        dimU1.x,
        dimU1.y,
        dimU2.x,
        dimU2.y,
        MUTED
      );

      arrow(
        ctx,
        dimU2.x,
        dimU2.y,
        dimU1.x,
        dimU1.y,
        MUTED
      );

      arrow(
        ctx,
        dimU1.x,
        dimU1.y,
        dimU2.x,
        dimU2.y,
        MUTED
      );

      const labelU = transform(-u / 2, -v - 11);

      text(
        ctx,
        `${u} cm`,
        labelU.x,
        labelU.y,
        WHITE,
        12,
        "center"
      );

      // Lateral offsets
      const dimV1 = transform(-u - 10, v);
      const dimV2 = transform(-u - 10, -v);
      const dimVMid = transform(-u - 10, 0);

      line(
        ctx,
        dimV1.x,
        dimV1.y,
        dimV2.x,
        dimV2.y,
        MUTED
      );

      arrow(
        ctx,
        dimVMid.x,
        dimVMid.y,
        dimV1.x,
        dimV1.y,
        MUTED
      );

      arrow(
        ctx,
        dimVMid.x,
        dimVMid.y,
        dimV2.x,
        dimV2.y,
        MUTED
      );

      const labelV1 = transform(-u - 17, v / 2);
      const labelV2 = transform(-u - 17, -v / 2);

      text(
        ctx,
        `${v} cm`,
        labelV1.x,
        labelV1.y,
        WHITE,
        11,
        "center"
      );

      text(
        ctx,
        `${v} cm`,
        labelV2.x,
        labelV2.y,
        WHITE,
        11,
        "center"
      );

      // Central projection of the formation
      circle(
        ctx,
        middle.x,
        middle.y,
        3,
        MUTED,
        MUTED
      );

      // Leader
      robot(
        ctx,
        L.x,
        L.y,
        theta,
        RED,
        24
      );

      // Virtual target markers
      [F1, F2].forEach((point) => {
        ctx.save();
        ctx.setLineDash([4, 4]);

        circle(
          ctx,
          point.x,
          point.y,
          24,
          WHITE,
          "#242628"
        );

        ctx.restore();

        line(
          ctx,
          point.x - 8,
          point.y,
          point.x + 8,
          point.y,
          RED,
          1.5
        );

        line(
          ctx,
          point.x,
          point.y - 8,
          point.x,
          point.y + 8,
          RED,
          1.5
        );
      });

      // Labels remain horizontal when the frame rotates.
      const leaderLabel = transform(0, -10);
      const follower1Label = transform(-u, v + 10);
      const follower2Label = transform(-u, -v - 10);

      text(
        ctx,
        "LEADER",
        leaderLabel.x,
        leaderLabel.y,
        RED,
        11,
        "center"
      );

      text(
        ctx,
        "TARGET F1",
        follower1Label.x,
        follower1Label.y,
        WHITE,
        11,
        "center"
      );

      text(
        ctx,
        "TARGET F2",
        follower2Label.x,
        follower2Label.y,
        WHITE,
        11,
        "center"
      );

      // Legend
      circle(ctx, W - 180, 25, 5, RED, RED);

      text(
        ctx,
        "LEADER",
        W - 166,
        25,
        WHITE,
        10
      );

      circle(ctx, W - 180, 48, 5, WHITE);

      text(
        ctx,
        "VIRTUAL TARGET",
        W - 166,
        48,
        WHITE,
        10
      );

      angleValue.textContent =
        `${angleInput.value}°`;

      uValue.textContent = `${u} cm`;
      vValue.textContent = `${v} cm`;
    }

    [
      angleInput,
      uInput,
      vInput
    ].forEach((input) => {
      input.addEventListener("input", draw);
    });

    draw();
  }

  initVillela();
  initFormationGeometry();
})();



/* ========================================
   COOPERATIVE CONTROL — INTERACTIVE MODEL
======================================== */

(function initCooperativeControl() {

  const canvas = document.getElementById("cooperative-canvas");
  const slider1 = document.getElementById("cooperative-e1");
  const slider2 = document.getElementById("cooperative-e2");

  const value1 = document.getElementById("cooperative-e1-value");
  const value2 = document.getElementById("cooperative-e2-value");

  const velocityFill = document.getElementById("cooperative-velocity-fill");
  const velocityValue = document.getElementById("cooperative-velocity-value");

  if (
    !canvas || !slider1 || !slider2 ||
    !value1 || !value2 ||
    !velocityFill || !velocityValue
  ) return;

  const ctx = canvas.getContext("2d");

  if (!ctx) return;

  const W = 400;
  const H = 350;

  const colors = {
    background: "#17191b",
    grid: "rgba(255,255,255,0.045)",
    accent: "#e34346",
    white: "#cccccc",
    muted: "#888888",
    robot: "#232527"
  };

  const leader = { x: 200, y: 85 };

  const target1 = { x: 95, y: 200 };
  const target2 = { x: 305, y: 200 };

  const scale = 4.5;

  // Illustrative control parameters.

  const nominalVelocity = 20;
  const cooperativeGain = 0.5;

  /* DRAWING UTILITIES */

  function line(
    x1, y1, x2, y2,
    color,
    width = 1,
    dash = []
  ) {

    ctx.save();

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.restore();

  }

  function circle(
    x, y, radius,
    stroke,
    fill = null,
    dash = [],
    width = 1
  ) {

    ctx.save();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }

    ctx.stroke();
    ctx.restore();

  }

  function label(
    text, x, y,
    color = colors.muted,
    align = "center",
    size = 10,
    font = "mono"
  ) {

    ctx.save();

    ctx.font = font === "math"
      ? `italic ${size}px Georgia, serif`
      : `${size}px "IBM Plex Mono", monospace`;

    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";

    ctx.fillText(text, x, y);

    ctx.restore();

  }

  /* BACKGROUND */

  function drawGrid() {

    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, W, H);

    for (let x = 0; x <= W; x += 20) {
      line(x, 0, x, H, colors.grid);
    }

    for (let y = 0; y <= H; y += 20) {
      line(0, y, W, y, colors.grid);
    }

  }

  /* ROBOT DESIGN */

  function drawRobot(x, y, isLeader = false) {

    ctx.save();
    ctx.translate(x, y);

    const outline = isLeader
      ? colors.accent
      : colors.white;

    // Wheels

    ctx.fillStyle = "#999999";

    ctx.fillRect(-24, -12, 6, 24);
    ctx.fillRect(18, -12, 6, 24);

    // Chassis

    circle(
      0, 0, 21,
      outline,
      colors.robot,
      [],
      1.5
    );

    // Inner body

    circle(
      0, 0, 10,
      "#666666",
      null,
      [],
      0.8
    );

    // Heading indicator

    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.lineTo(0, -17);
    ctx.lineTo(5, -11);
    ctx.stroke();

    // Small sensor details

    const sensors = [
      [-13, -12],
      [13, -12],
      [-13, 12],
      [13, 12]
    ];

    sensors.forEach(([sx, sy]) => {

      ctx.beginPath();
      ctx.fillStyle = "#888888";
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();

    });

    ctx.restore();

  }

  /* VIRTUAL TARGET */

  function drawTarget(target) {

    circle(
      target.x,
      target.y,
      21,
      colors.accent,
      null,
      [4, 4],
      1.2
    );

    line(
      target.x - 6, target.y,
      target.x + 6, target.y,
      colors.accent
    );

    line(
      target.x, target.y - 6,
      target.x, target.y + 6,
      colors.accent
    );

  }

  /* DESIRED FORMATION */

  function drawFormation() {

    ctx.save();

    ctx.strokeStyle = "#777777";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.fillStyle = "rgba(255,255,255,0.015)";

    ctx.beginPath();

    ctx.moveTo(leader.x, leader.y);
    ctx.lineTo(target1.x, target1.y);
    ctx.lineTo(target2.x, target2.y);
    ctx.closePath();

    ctx.fill();
    ctx.stroke();

    ctx.restore();

  }

  /* POSITION ERROR */

  function drawError(target, follower, error, index) {

    if (error === 0) return;

    line(
      target.x,
      target.y,
      follower.x,
      follower.y,
      colors.accent,
      1.5,
      [3, 3]
    );

    label(
      index === 1 ? "e₁" : "e₂",
      target.x + 30,
      (target.y + follower.y) / 2,
      colors.accent,
      "left",
      15,
      "math"
    );

  }

  /* VELOCITY VECTOR */

  function drawVelocity(ratio) {

    const x = leader.x;
    const startY = leader.y - 27;
    const maxLength = 45;
    const endY = startY - maxLength * ratio;

    // Nominal reference

    line(
      x, startY,
      x, startY - maxLength,
      "#666666",
      1,
      [3, 4]
    );

    // Cooperative velocity

    if (ratio > 0) {

      line(
        x, startY,
        x, endY,
        colors.accent,
        2
      );

      ctx.save();

      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2;

      const head = Math.min(
        6,
        maxLength * ratio * 0.5
      );

      ctx.beginPath();
      ctx.moveTo(x - head * 0.7, endY + head);
      ctx.lineTo(x, endY);
      ctx.lineTo(x + head * 0.7, endY + head);
      ctx.stroke();

      ctx.restore();

    }

    label(
      "vₗ",
      x + 17,
      27,
      colors.accent,
      "left",
      17,
      "math"
    );

  }

  /* MAIN RENDER */

  function draw() {

    const e1 = Number(slider1.value);
    const e2 = Number(slider2.value);

    const velocity =
      nominalVelocity -
      cooperativeGain * (e1 + e2);

    const ratio = Math.max(
      0,
      Math.min(1, velocity / nominalVelocity)
    );

    const follower1 = {
      x: target1.x,
      y: target1.y + e1 * scale
    };

    const follower2 = {
      x: target2.x,
      y: target2.y + e2 * scale
    };

    drawGrid();
    drawFormation();

    drawTarget(target1);
    drawTarget(target2);

    drawError(target1, follower1, e1, 1);
    drawError(target2, follower2, e2, 2);

    drawRobot(leader.x, leader.y, true);
    drawRobot(follower1.x, follower1.y);
    drawRobot(follower2.x, follower2.y);

    drawVelocity(ratio);

    label(
      "LEADER",
      leader.x + 32,
      leader.y,
      colors.white,
      "left"
    );

    label(
      "FOLLOWER 01",
      follower1.x,
      follower1.y + 34
    );

    label(
      "FOLLOWER 02",
      follower2.x,
      follower2.y + 34
    );

    value1.textContent = `${e1} cm`;
    value2.textContent = `${e2} cm`;

    const percentage = Math.round(ratio * 100);

    velocityFill.style.width = `${percentage}%`;
    velocityValue.textContent = `${percentage}%`;

  }

  /* HIGH-DPI CANVAS */

  function resizeCanvas() {

    const dpr = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    canvas.width = W * dpr;
    canvas.height = H * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    draw();

  }

  slider1.addEventListener("input", draw);
  slider2.addEventListener("input", draw);

  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();

})();

/* 04 — EXPERIMENTAL RESULTS */

(() => {
  const root = document.getElementById("results");
  if (!root) return;

  const videoPath = "../assets/videos/khepera/";
  const imagePath = "../assets/images/khepera/results/";

  const experiments = {
    "non-coop": {
      title: "Non-cooperative",
      video: "Non_Coop.mp4",
      observation:
        "The leader advances independently of the followers’ tracking errors.",
      obstacles: false,
      phases: [
        { time: 0, label: "Initial configuration" },
        { time: 12, label: "Formation recovery" },
        { time: 26, label: "Final configuration" }
      ]
    },

    "non-coop-brait": {
      title: "Non-cooperative + Braitenberg",
      video: "Non_Coop_Brait1.mp4",
      observation:
        "Reactive obstacle avoidance modifies the nominal trajectories while the leader remains independent of the followers’ tracking errors.",
      obstacles: true,
      phases: [
        { time: 0, label: "Initial configuration" },
        { time: 17, label: "Obstacle interaction" },
        { time: 37, label: "Final configuration" }
      ]
    },

    "coop": {
      title: "Cooperative",
      video: "Coop_0.mp4",
      observation:
        "The leader adjusts its commanded velocity according to the followers’ tracking errors.",
      obstacles: false,
      phases: [
        { time: 0, label: "Initial configuration" },
        { time: 13, label: "Coordinated motion" },
        { time: 27, label: "Final configuration" }
      ]
    },

    "coop-brait": {
      title: "Cooperative + Braitenberg",
      video: "Coop_Brait1_1.mp4",
      observation:
        "Cooperative velocity control is combined with reactive obstacle avoidance.",
      obstacles: true,
      phases: [
        { time: 0, label: "Initial configuration" },
        { time: 19, label: "Obstacle interaction" },
        { time: 35, label: "Final configuration" }
      ]
    }
  };

  const video = root.querySelector("#results-video");
  const trajectory = root.querySelector("#results-trajectory");
  const buttons = root.querySelectorAll("[data-result-mode]");
  const phaseGrid = root.querySelector("#results-phase-grid");
  const videoLabel = root.querySelector("#results-video-label");
  const obstacleNote = root.querySelector("#results-obstacle-note");
  const observation = root.querySelector("#results-observation");

  if (!video || !trajectory) return;

  let currentMode = null;

  /* KEY EXPERIMENTAL PHASES */

  function renderPhases(key) {
    if (!phaseGrid) return;

    phaseGrid.replaceChildren();

    experiments[key].phases.forEach((phase, index) => {
      const button = document.createElement("button");
      button.type = "button";

      const image = document.createElement("img");

      image.src =
        imagePath + key + "-phase" + (index + 1) + ".jpg";

      image.alt = phase.label;
      image.loading = "lazy";

      const label = document.createElement("span");
      const time = document.createElement("small");

      const minutes = Math.floor(phase.time / 60);
      const seconds = phase.time % 60;

      time.textContent =
        `${minutes}:${String(seconds).padStart(2, "0")}`;

      label.append(time, phase.label);
      button.append(image, label);

      button.addEventListener("click", () => {
        function seek() {
          if (currentMode !== key) return;

          video.pause();

          video.currentTime = Math.min(
            phase.time,
            video.duration
          );
        }

        if (video.readyState >= 1) {
          seek();
        } else {
          video.addEventListener(
            "loadedmetadata",
            seek,
            { once: true }
          );
        }
      });

      phaseGrid.append(button);
    });
  }

  /* EXPERIMENT SELECTION */

  function selectExperiment(key) {
    const experiment = experiments[key];

    if (!experiment || currentMode === key) return;

    currentMode = key;

    buttons.forEach(button => {
      const active = button.dataset.resultMode === key;

      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    // Update video
    video.pause();
    video.src = videoPath + experiment.video;
    video.load();

    // Update trajectory figure
    trajectory.src = imagePath + key + ".png";

    trajectory.alt =
      "Recorded trajectories — " + experiment.title;

    // Update captions and observations
    if (videoLabel) {
      videoLabel.textContent =
        experiment.title.toUpperCase();
    }

    if (obstacleNote) {
      obstacleNote.hidden = !experiment.obstacles;
    }

    if (observation) {
      observation.textContent = experiment.observation;
    }

    // Update key experimental phases
    renderPhases(key);
  }

  buttons.forEach(button => {
    button.addEventListener("click", () => {
      selectExperiment(button.dataset.resultMode);
    });
  });

  /* INITIAL CONFIGURATION */

  selectExperiment("non-coop");

})();

/* PROJECT NAVIGATION — SCROLL SPY */

(() => {
    const navigation = document.querySelector(".project-navigation");

    if (!navigation) return;

    const links = [...navigation.querySelectorAll('a[href^="#"]')];

    const sections = links
        .map(link => document.getElementById(link.hash.slice(1)))
        .filter(Boolean);

    let ticking = false;
    let activeId = null;

    function updateNavigation() {
        const threshold =
            navigation.getBoundingClientRect().bottom + 100;

        let currentSection = null;

        for (const section of sections) {
            if (section.getBoundingClientRect().top <= threshold) {
                currentSection = section.id;
            }
        }

        // Ensure the conclusion is selected at the bottom.
        if (
            window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight - 5
        ) {
            currentSection = sections.at(-1)?.id;
        }

        if (currentSection !== activeId) {
            activeId = currentSection;

            links.forEach(link => {
                const active = link.hash === `#${activeId}`;

                link.classList.toggle("is-active", active);

                if (active) {
                    link.setAttribute("aria-current", "location");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        }

        ticking = false;
    }

    function onScroll() {
        if (!ticking) {
            requestAnimationFrame(updateNavigation);
            ticking = true;
        }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("load", onScroll);

    updateNavigation();
})();

/* ========================================
   COMMUNICATION NETWORK
======================================== */

(() => {
    const canvas = document.getElementById(
        "communication-network-canvas"
    );

    const toggle = document.getElementById(
        "communication-toggle"
    );

    if (!canvas || !toggle) return;

    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    const colors = {
        background: "#17191a",
        grid: "#292b2c",
        red: "#e34346",
        white: "#dddddd",
        muted: "#888888"
    };

    let playing = true;
    let visible = false;
    let animationId = null;
    let previousTime = null;
    let elapsed = 0;

    /* GRID */

    function drawGrid() {
        ctx.fillStyle = colors.background;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 0.6;
        ctx.beginPath();

        for (let x = 0; x <= W; x += 22) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
        }

        for (let y = 0; y <= H; y += 22) {
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
        }

        ctx.stroke();
    }

    /* TEXT */

    function text(
        value, x, y,
        color = colors.white,
        size = 13,
        align = "center"
    ) {
        ctx.fillStyle = color;
        ctx.font = `${size}px "IBM Plex Mono", monospace`;
        ctx.textAlign = align;
        ctx.textBaseline = "middle";
        ctx.fillText(value, x, y);
    }

    /* CONNECTION PATHS */

    const paths = [
        [[172, 190], [232, 190]],

        [[410, 190], [458, 190],
         [458, 65], [530, 65]],

        [[410, 190], [530, 190]],

        [[410, 190], [458, 190],
         [458, 315], [530, 315]]
    ];

    function drawPath(points, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.moveTo(...points[0]);

        points.slice(1).forEach(point => {
            ctx.lineTo(...point);
        });

        ctx.stroke();

        const end = points[points.length - 1];
        const before = points[points.length - 2];

        const angle = Math.atan2(
            end[1] - before[1],
            end[0] - before[0]
        );

        ctx.beginPath();
        ctx.moveTo(
            end[0] - 8 * Math.cos(angle - 0.5),
            end[1] - 8 * Math.sin(angle - 0.5)
        );
        ctx.lineTo(...end);
        ctx.lineTo(
            end[0] - 8 * Math.cos(angle + 0.5),
            end[1] - 8 * Math.sin(angle + 0.5)
        );
        ctx.stroke();
    }

    /* MOVING DATA PACKETS */

    function pointOnPath(points, progress) {
        const lengths = [];
        let total = 0;

        for (let i = 1; i < points.length; i++) {
            const length = Math.hypot(
                points[i][0] - points[i - 1][0],
                points[i][1] - points[i - 1][1]
            );

            lengths.push(length);
            total += length;
        }

        let distance = progress * total;

        for (let i = 0; i < lengths.length; i++) {
            if (distance <= lengths[i]) {
                const f = distance / lengths[i];

                return {
                    x: points[i][0] +
                       (points[i + 1][0] - points[i][0]) * f,

                    y: points[i][1] +
                       (points[i + 1][1] - points[i][1]) * f
                };
            }

            distance -= lengths[i];
        }

        const end = points[points.length - 1];

        return { x: end[0], y: end[1] };
    }

    function drawPacket(path, progress, color) {
        const point = pointOnPath(path, progress);

        ctx.fillStyle = color;
        ctx.fillRect(point.x - 6, point.y - 3, 12, 6);
    }

    /* SOFTWARE MODULES */

    function drawModule(x, y, w, h, title, subtitle, active) {
        ctx.fillStyle = colors.background;
        ctx.strokeStyle = active ? colors.red : colors.muted;
        ctx.lineWidth = 1.4;

        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);

        text(
            title,
            x + w / 2,
            y + 24,
            active ? colors.red : colors.white,
            17
        );

        text(
            subtitle,
            x + w / 2,
            y + 45,
            colors.muted,
            10
        );

        if (active) {
            text(
                "44-BYTE BUFFER",
                x + w / 2,
                y + 63,
                colors.muted,
                10
            );
        }
    }

    /* KHEPERA IV — TOP VIEW */

function drawKhepera(x, y, id, label, leader) {
    ctx.save();
    ctx.translate(x, y);

    // Circular chassis
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#242627";
    ctx.fill();

    ctx.strokeStyle = leader ? colors.red : "#aaaaaa";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner circle
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.strokeStyle = "#777777";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Differential drive wheels
    ctx.fillStyle = "#bbbbbb";
    ctx.fillRect(-32, -14, 6, 28);
    ctx.fillRect(26, -14, 6, 28);

    // Robot identifier
    text(id, 0, 0, colors.white, 12);

    ctx.restore();

    // Robot label
    text(
        label,
        x + 44,
        y - 7,
        leader ? colors.red : colors.white,
        12,
        "left"
    );

    text(
        "C / LINUX",
        x + 44,
        y + 12,
        colors.muted,
        10,
        "left"
    );
}

    /* RENDER */

    function render() {
        drawGrid();

        paths.forEach((path, i) => {
            drawPath(
                path,
                i === 0 ? colors.muted : colors.red
            );
        });

        drawModule(
            12, 156, 160, 68,
            "SwisTrack",
            "LOCALIZATION",
            false
        );

        drawModule(
            232, 147, 178, 86,
            "EjsS / Java",
            "MONITOR MODULE",
            true
        );

        text("30001", 202, 177, colors.muted, 10);

        drawKhepera(563, 65, "1", "LEADER", true);
        drawKhepera(563, 190, "2", "FOLLOWER 01", false);
        drawKhepera(563, 315, "3", "FOLLOWER 02", false);

        paths.forEach((path, i) => {
            const progress =
                ((elapsed + i * 320) % 2200) / 2200;

            drawPacket(
                path,
                progress,
                i === 0 ? colors.white : colors.red
            );
        });
    }

    /* ANIMATION LIFECYCLE */

    function animate(now) {
        animationId = null;

        if (!playing || !visible || document.hidden) {
            previousTime = null;
            return;
        }

        if (previousTime !== null) {
            elapsed += Math.min(now - previousTime, 50);
        }

        previousTime = now;

        render();

        animationId = requestAnimationFrame(animate);
    }

    function start() {
        if (
            animationId === null &&
            playing &&
            visible &&
            !document.hidden
        ) {
            previousTime = null;
            animationId = requestAnimationFrame(animate);
        }
    }

    function stop() {
        if (animationId !== null) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }

        previousTime = null;
    }

    /* PLAY / PAUSE */

    toggle.addEventListener("click", () => {
        playing = !playing;

        toggle.textContent = playing ? "Ⅱ" : "▷";

        toggle.setAttribute(
            "aria-label",
            playing
                ? "Pause communication animation"
                : "Play communication animation"
        );

        playing ? start() : stop();
    });

    /* STOP WHEN OUTSIDE THE VIEWPORT */

    const observer = new IntersectionObserver(
        entries => {
            visible = entries[0].isIntersecting;
            visible ? start() : stop();
        },
        { threshold: 0.05 }
    );

    observer.observe(canvas);

    document.addEventListener("visibilitychange", () => {
        document.hidden ? stop() : start();
    });

    render();
})();