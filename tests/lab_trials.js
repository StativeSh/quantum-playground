// A sequence of student actions for each practical. Use real controls and
// independent values, especially when the apparatus has to be re-balanced.
async () => {
  const { lessons: ls, layout } = await import("./lessons.js");
  const { gear } = await import("./equipment.js");
  const { simulate, check } = await import("./physics.js");
  const { wiringFault } = await import("./wiring-feedback.js");
  const { connections } = await import("./connections.js");
  const { observe } = await import("./observations.js");
  const { progress, trial } = await import("./learning.js");
  const { cleanSnapshot } = await import("./transfer.js");
  const { drawPaper, challenge, grade, markTask } = await import("./assessment.js");
  const errors = [],
    complete = [];
  for (const l of ls) {
    const id = l.id,
      s = layout(l);
    s.trials = [];
    const find = (type) => s.parts.find((a) => a.type === type);
    const change = (type, value, k = 0) => {
      find(type).p[k] = value;
    };
    const reverse = (i) =>
      (s.wires = s.wires.map((w) => w.map((p) => (p === i + "a" ? i + "b" : p === i + "b" ? i + "a" : p))));
    const record = () => {
      for (const a of s.parts)
        for (const [i, [key, , min, max]] of gear[a.type].settings.entries()) {
          if (a.p[i] < min || a.p[i] > max) errors.push([id, a.type, key, "invalid value"]);
        }
      const out = simulate(s),
        plan = connections(s, l),
        problem = check(s, l, out, plan) || wiringFault(s, out, plan)?.title,
        r = observe(s, l, out);
      if (problem) {
        errors.push([id, problem]);
        return;
      }
      if (Object.values(r).some((v) => !Number.isFinite(v))) errors.push([id, "non-finite"]);
      const q = trial(l, s, r);
      s.rows.push(r);
      s.trials.push(q);
    };
    const steps = {
      5: ["dc", [2, 4, 6]],
      6: ["rheo", [15, 20, 25]],
      12: ["prism", [40, 48, 55]],
      17: ["coil", [0, 1], 1],
      19: ["switch", [0, 1]],
      21: ["pot", [20, 70]],
      26: ["slab", [0, 45]],
      27: ["slit", [0.1, 0.05]],
      30: ["rheo", [10, 15, 20]],
      33: ["transformer", [125, 250, 750], 1],
      34: ["hollow", [38, 45, 53]],
      35: ["balls", [5, 7, 9]],
      36: ["coil", [400, 600, 800]],
      37: ["rheo", [10, 20, 30]],
      38: ["rheo", [15, 20, 25]],
      43: ["convex", [10, 20, 30]],
      44: ["coil", [400, 600, 800]],
      45: ["transformer", [125, 250, 750], 1],
      46: ["vernier", [10, 14, 23]],
      47: ["gauge", [0.36, 0.38, 0.42]],
      48: ["lamina", [40, 60, 80]],
      49: ["spher", [0.35, 0.4, 0.47], 1],
      51: ["forceBoard", [30, 60, 90], 2],
      52: ["pendulum", [45, 67, 90]],
      53: ["pendulum", [80, 100, 120], 1],
      54: ["mass", [0.1, 0.25, 0.5]],
      55: ["incline", [10, 20, 45]],
      56: ["paperScale", [25, 50], 1],
      57: ["pivot", [10, 20]],
      58: ["data", [1, 2, 3]],
      59: ["mass", [0.25, 0.5]],
      60: ["launcher", [30, 45]],
      61: ["doubleRamp", [30, 50]],
      62: ["damping", [5, 20]],
      63: ["mass", [0.25, 0.5, 1]],
      64: ["mass", [0.25, 0.5, 1]],
      65: ["gas", [40, 50, 60]],
      66: ["capillary", [0.3, 0.4, 0.5]],
      67: ["viscous", [0.4, 0.6, 0.8]],
      68: ["cool", [30, 60, 90]],
      69: ["mix", [50, 100, 150]],
      72: ["fork", [400, 450, 512]],
      73: ["wax", [180, 340]],
      74: ["strip", [20, 60]],
      75: ["expansion", [20, 80]],
      76: ["detergent", [0, 1]],
      77: ["heating", [100, 150]],
      78: ["mass", [0.25, 0.5]],
      79: ["venturi", [1, 2]],
      91: ["glasswork", [0, 1, 2]],
      92: ["phase", [1, 3, 4, 7]],
      93: ["thermometer", [15, 25, 35]],
      94: ["ph", [1, 2, 3]],
      95: ["burette", [5, 25, 30]],
      96: ["common", [0.1, 0.2, 0.3]],
      97: ["equilibrium", [1, 2, 3]],
      98: ["hydration", [0, 1, 2]],
      99: ["weigh", [2, 3, 5]],
      100: ["weigh", [1, 2, 3]],
      101: ["burette", [10, 25, 35]],
      102: ["salt", [0, 1, 2], 1],
      103: ["element", [0, 1, 2], 1],
      104: ["sol", [0, 1, 2], 1],
      105: ["dialysis", [0, 10, 20]],
      106: ["emulsion", [5, 10, 15]],
      107: ["thermometer", [15, 25, 35]],
      108: ["kinetics", [0.05, 0.1, 0.2]],
      109: ["enthalpy", [5, 10, 15], 1],
      110: ["daniel", [0.01, 0.1, 1]],
      111: ["chrom", [5, 7, 10]],
      112: ["yield", [70, 80, 90], 1],
      113: ["yield", [70, 80, 90], 1],
      114: ["functional", [0, 1, 2], 1],
      115: ["food", [0, 1, 2], 1],
      116: ["burette", [10, 25, 30]],
      117: ["salt", [0, 1, 2], 1],
    };
    const sameAs = { 80: 46, 81: 46, 82: 47, 83: 47, 85: 51, 86: 52, 87: 64, 90: 72 };
    const config = steps[sameAs[id] ?? id];
    if (config) {
      const [type, values, k] = config;
      for (const v of values) {
        change(type, v, k);
        if (id === 47 && v === 0.42) change("sample", 1);
        if (id === 99 && v === 3) change("weigh", 1, 2);
        if (id === 106 && v === 15) change("emulsion", 1, 1);
        if (id === 104 && v === 2) change("sol", 1, 0);
        record();
      }
    } else if (id === 0) {
      for (const material of [1.1, 0.55]) {
        change("wire", material, 2);
        for (const r of [10, 15, 20]) {
          change("rheo", r);
          record();
        }
      }
    } else if (l.kind === "bridge") {
      const X = id === 2 ? 20 : id === 3 ? 5 : 1.1 / (Math.PI * 0.25 ** 2);
      for (const factor of [0.7, 1, 1.5]) {
        const R = Math.round(X * factor * 100) / 100;
        change("box", R);
        change("bridge", Math.round((1000 * X) / (X + R)) / 10);
        record();
      }
    } else if (l.kind === "half") {
      record();
      change("key", 0);
      change("shunt", 49.875);
      record();
    } else if ([7, 71, 89].includes(id)) {
      for (const [mass, length] of [
        [0.25, 25],
        [1, 50],
        [2.25, 75],
      ]) {
        change("mass", mass);
        change("sono", length);
        record();
      }
    } else if ([8, 10, 28].includes(id)) {
      const obj = find("candle"),
        optic = s.parts[1],
        screen = find("screen"),
        f = optic.p[0];
      for (const u of [35, 38, 40]) {
        obj.x = optic.x - u * 6;
        screen.x = Math.round(optic.x + ((id === 8 ? -6 : 6) * u * f) / (u - f));
        record();
      }
    } else if (id === 9) {
      record();
      find("needle").x = 140;
      find("vm").x = 560;
      record();
    } else if (id === 11) {
      record();
      find("concave").x = 470;
      find("screen").x = 590;
      record();
    } else if (id === 13) {
      record();
      change("slab", 6, 2);
      change("scope", 4);
      record();
    } else if ([14, 15, 32].includes(id)) {
      record();
      change("liquid", 1.47);
      find("needle").x = id === 15 ? 157 : 163;
      record();
    } else if (id === 16) {
      for (const direction of [0, 1]) {
        if (direction) reverse(4);
        for (const v of [1, 2, 3]) {
          change("dc", v);
          record();
        }
      }
    } else if (id === 18) {
      record();
      change("multi", 3);
      s.parts.shift();
      s.wires = [
        ["1a", "2a"],
        ["1b", "2b"],
      ];
      record();
    } else if (id === 24) {
      record();
      reverse(1);
      record();
    } else if ([25, 31].includes(id)) {
      for (const x of [300, 350, 400]) {
        find("ldr").x = x;
        record();
      }
    } else if (id === 29) {
      record();
      s.parts[2].x = 470;
      find("screen").x = 542;
      record();
    } else if (id === 39) {
      record();
      s.wires = [
        ["0a", "1a"],
        ["1b", "2a"],
        ["2a", "3a"],
        ["3a", "4a"],
        ["2b", "3b"],
        ["3b", "0b"],
        ["0b", "4b"],
      ];
      record();
    } else if ([50, 84].includes(id)) {
      record();
      change("balance", 1);
      change("balance", 82.4, 1);
      record();
    } else if ([70, 88].includes(id)) {
      for (const [f, length] of [
        [100, 50],
        [125, 40],
        [200, 25],
      ]) {
        change("fork", f);
        change("sono", length);
        record();
      }
    } else record();
    if (!progress(l, s).ready) errors.push([id, "Unable to complete", s.trials.map((t) => t.setting)]);
    else {
      const { state } = cleanSnapshot({ index: l.id, state: s, guided: true });
      if (!progress(l, state).ready) errors.push([id, "lost progress on transfer"]);
      complete.push({ id, s: state });
    }
    if (s.rows.length && progress(l, { trials: Array(10).fill(s.trials[0]) }).count > 1)
      errors.push([id, "duplicate trial counted"]);
  }

  for (const { id, s } of complete) {
    if (!ls[id].section.endsWith("· Experiments")) continue;
    const task = { id, state: s };
    const expected = challenge(task).value;
    if (!Number.isFinite(expected)) errors.push([id, "no calculation prompt"]);
    task.answer = String(expected);
    if (markTask(task, 0).points !== 7) errors.push([id, "complete evidence not credited"]);
    task.answer = "";
    if (markTask(task, 0).points !== 5) errors.push([id, "blank calculation credited"]);
  }
  for (const subject of ["Physics XII", "Physics XI"]) {
    const paper = drawPaper(subject);
    if (
      paper.tasks.some(
        (task, i) => ls[task.id].subject !== subject || (i < 2 && !ls[task.id].section.startsWith(i ? "B" : "A")),
      )
    )
      errors.push([subject, "invalid selection"]);
    // Fix the paper for the scoring test, including an independently
    // verifiable calculation in each section.
    const known =
      subject === "Physics XII"
        ? [[0, 1.1 / (Math.PI * 0.25 ** 2)], [10, 20], [19], [33]]
        : [[52, 9.8], [64, 100], [60], [68]];
    for (let i = 0; i < 4; i++) {
      paper.tasks[i].id = known[i][0];
      const task = paper.tasks[i],
        s = (task.state = complete.find((row) => row.id === task.id).s);
      s.notes = "The observation at setting 2 supports my prediction.";
      const r = s.rows[0];
      if (i < 2) {
        task.answer = String(known[i][1]);
        const x = Object.keys(r).find((k) => new Set(s.rows.map((o) => o[k]).filter(Number.isFinite)).size > 1);
        if (x) s.axes = [x, Object.keys(r).find((k) => k !== x), true];
      }
    }
    for (const q of paper.questions) q.selected = q.correct;
    const { tasks, total } = grade(paper);
    if (total !== 30) errors.push([subject, paper.tasks.map((t) => t.id), tasks, total]);
  }
  return { errors, count: complete.length };
};
