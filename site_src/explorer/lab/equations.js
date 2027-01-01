// Use the stable practical IDs shared with saved notebooks. Keep prose outside
// the math so it wraps normally in the narrower guide and tutor columns.
const tex = String.raw;
const bridge = tex`$$X=R\frac{\ell}{100-\ell}$$At balance, with $\ell$ in cm.`;
const half = tex`$$G=\frac{RS}{R-S}$$$$k=\frac{E}{(R+G)\theta}$$`;
const focus = tex`$$\frac{1}{f}=\frac{1}{v}+\frac{1}{u}$$Use real distance magnitudes.`;
const index = tex`$$n=1+R\left(\frac{1}{f}-\frac{1}{F}\right)$$`;
const transformer = tex`$$\frac{V_s}{V_p}=\frac{N_s}{N_p}$$`;
const lamp = tex`$$\text{Illuminance}\propto\frac{P}{d^2}$$`;
const solid = tex`$$V_{\mathrm{cylinder}}=\frac{\pi d^2h}{4}$$$$V_{\mathrm{sphere}}=\frac{\pi d^3}{6}$$`;
const gauge = tex`$$x=x_{\mathrm{main}}+n\,\mathrm{LC}$$$n$ is the circular scale reading and $\mathrm{LC}$ is the least count.`;
const equations = {
  0: tex`$$\rho=\frac{\Delta V}{\Delta I}\,\frac{\pi d^2}{4L}$$Use the slope of the $V$–$I$ graph.`,
  1: bridge + tex`$$\rho=\frac{X\pi d^2}{4L}$$`,
  2: tex`$$R=R_1+R_2$$` + bridge,
  3: tex`$$\frac{1}{R}=\frac{1}{R_1}+\frac{1}{R_2}$$` + bridge,
  4: half,
  5: tex`$$R=\frac{V}{30k}-G$$`,
  6: tex`$$S=\frac{30kG}{I-30k}$$`,
  7: tex`$$f=\frac{1}{4L}\sqrt{\frac{mg}{\mu}}$$For attraction at twice the supply frequency.`,
  8: focus,
  9: tex`$$|f|=\frac{P I_1}{2}$$At coincidence, $P I_1$ is the distance from the mirror pole to the original image.`,
  10: focus,
  11: tex`$$\frac{1}{f_2}=\frac{1}{v_2}-\frac{1}{u_2}$$$$u_2=L_2 I_1,\quad v_2=L_2 I_2$$`,
  12: tex`$$n=\frac{\sin\left(\frac{A+\delta_{\min}}{2}\right)}{\sin\left(\frac{A}{2}\right)}$$`,
  13: tex`$$n=\frac{\text{real depth}}{\text{apparent depth}}$$`,
  14: index,
  15: tex`$$n\approx\frac{R}{R_{\mathrm{apparent}}}$$For a shallow liquid layer.`,
  16: tex`$I$ rises rapidly above the forward knee. Reverse leakage is small.`,
  17: tex`$$Z=\sqrt{R^2+(2\pi fL)^2}$$`,
  18: tex`$$V=IR$$`,
  19: tex`$$I=I_1+I_2+I_3$$`,
  20: tex`$$R=\frac{V}{I}$$`,
  21: tex`$$V=\frac{I\rho\ell}{A}$$`,
  25: lamp,
  26: tex`$$d=\frac{t\sin(i-r)}{\cos r}$$`,
  27: tex`$$w\approx\frac{2\lambda D}{a}$$$w$ is the central maximum width.`,
  28: tex`$$|m|=\left|\frac{v}{u}\right|$$`,
  29: tex`$$\frac{1}{F}=\frac{1}{f_1}+\frac{1}{f_2}-\frac{d}{f_1f_2}$$`,
  30: tex`$$V=E-Ir$$`,
  31: lamp,
  32: index,
  33: transformer,
  34: tex`$$D=i+e-A$$`,
  35: tex`$$q=r\sqrt{\frac{mg\tan\theta}{k_e}}$$`,
  36: tex`$$L\propto\mu N^2,\quad X=2\pi fL$$`,
  37: tex`$$B_h=\frac{\mu_0NI}{2r\tan\theta}$$`,
  38: tex`$$\frac{R}{\ell}=\frac{V}{I\ell}$$`,
  40: bridge,
  41: half,
  43: tex`$$P=\frac{1}{f}$$Use $f$ in metres for power in dioptres.`,
  44: tex`$$L=\frac{\mu N^2A}{\ell}$$`,
  45: transformer,
  46: solid,
  47: gauge,
  48: tex`$$V=\left(N+\frac{n}{2}\right)a^2t$$`,
  49: tex`$$R=\frac{\ell^2}{6h}+\frac{h}{2}$$`,
  50: tex`$$m_1gL=m_2gL$$`,
  51: tex`$$W^2=P^2+Q^2+2PQ\cos\theta$$`,
  52: tex`$$T^2=\frac{4\pi^2L}{g}$$`,
  53: tex`$$T=2\pi\sqrt{\frac{L}{g}}$$`,
  54: tex`$$F=\mu N$$`,
  55: tex`$$F=mg\sin\theta$$`,
  56: tex`$$\mathrm{LC}=\frac{L}{N}$$`,
  57: tex`$$m_1d_1=m_2d_2$$`,
  58: tex`$$Y\pm\Delta Y$$`,
  59: tex`$$F_r=\mu_r N$$`,
  60: tex`$$R=\frac{u^2\sin(2\theta)}{g}$$`,
  61: tex`$$mgh_2=mgh_1-E_{\mathrm{loss}}$$`,
  62: tex`$$A^2=A_0^2 e^{-2kt}$$`,
  63: tex`$$Y=\frac{FL}{A\Delta L}$$`,
  64: tex`$$F=kx$$`,
  65: tex`$$PV=\text{constant}$$`,
  66: tex`$$S=\frac{\rho grh}{2\cos\theta}$$`,
  67: tex`$$v=\frac{2r^2(\rho_s-\rho_f)g}{9\eta}$$`,
  68: tex`$$T-T_0=(T_i-T_0)e^{-kt}$$`,
  69: tex`$$mc(T_s-T_f)=M_wc_w(T_f-T_w)$$`,
  70: tex`$$f=\frac{1}{2L}\sqrt{\frac{T}{\mu}}$$`,
  71: tex`$$L=\frac{1}{2f}\sqrt{\frac{T}{\mu}}$$`,
  72: tex`$$v=2f(L_2-L_1)$$`,
  73: tex`$$Q=mL$$`,
  74: tex`$$\text{Curvature}\propto(\alpha_1-\alpha_2)\Delta T$$`,
  75: tex`$$\Delta V=V_0(\beta_{\mathrm{liquid}}-\beta_{\mathrm{glass}})\Delta T$$`,
  76: tex`$$h\propto S$$At fixed radius and contact angle.`,
  77: tex`$$\text{Rate}\approx hA\Delta T$$`,
  78: tex`$$\delta=\frac{FL^3}{3EI}\quad\text{or}\quad\frac{FL^3}{48EI}$$`,
  79: tex`$$\Delta p=\frac{\rho}{2}(v_2^2-v_1^2)$$`,
  91: tex`$$A=\frac{\pi d^2}{4}$$`,
  92: tex`$$Q=mL$$During a change of state.`,
  93: tex`$$m_{\mathrm{crystals}}=\max(0,m-C)$$$C$ is the mass the solvent can hold.`,
  94: tex`$$\mathrm{pH}=-\log_{10}[\mathrm{H}^+]$$`,
  95: tex`$$[\mathrm{H}^+]-[\mathrm{OH}^-]=\frac{c_aV_a-c_bV_b}{V_a+V_b}$$`,
  96: tex`$$K_a=\frac{x(c_{\mathrm{salt}}+x)}{c-x}$$`,
  97: tex`$$K=\frac{[\text{complex}]}{[\mathrm{Fe}^{3+}][\mathrm{SCN}^-]}$$`,
  98: tex`$$\frac{\text{blue}}{\text{pink}}\propto\frac{[\mathrm{Cl}^-]^4}{[\mathrm{H_2O}]^6}$$`,
  99: tex`$$m_{\mathrm{net}}=m_{\mathrm{gross}}-m_{\mathrm{tare}}$$`,
  100: tex`$$c=\frac{m}{MV}$$Use $V$ in litres.`,
  101: tex`$$2c_1V_1=c_2V_2$$For either listed pair.`,
  104: tex`$$\text{Dispersed fraction}=e^{-kc}$$In this model.`,
  105: tex`$$\frac{c}{c_0}=e^{-kt}$$`,
  106: tex`$$\text{Separated fraction}=1-e^{-kt}$$`,
  107: tex`$$k\propto e^{-E_a/(RT)}$$`,
  108: tex`$$\text{Rate}=kc$$In this model.`,
  109: tex`$$\Delta H=-\frac{mc\Delta T}{n}$$`,
  110: tex`$$E=1.10-\frac{0.05916}{2}\log_{10}Q$$`,
  111: tex`$$R_f=\frac{\text{spot distance}}{\text{solvent distance}}$$`,
  112: tex`$$\text{Yield}\,(\%)=100\frac{\text{actual}}{\text{theoretical}}$$`,
  113: tex`$$m_{\mathrm{pure}}=m_{\mathrm{collected}}-m_{\mathrm{impurities}}$$`,
  116: tex`$$5cV=z\,c_sV_s$$Use $z=2$ or $1$ for the selected reaction.`,
};
const repeats = { 39: 20, 80: 46, 81: 46, 82: 47, 83: 47, 84: 50, 85: 51, 86: 52, 87: 64, 88: 70, 89: 71, 90: 72 };
export const theory = (l) => equations[repeats[l.id] ?? l.id] ?? l.theory;
export const percentageError = tex`\frac{|\text{measured}-\text{accepted}|}{|\text{accepted}|}\times100`;

// Format only the lab's known result labels. Column names, axis options and
// stored numbers are still the original strings used by the solver and CSV.
const symbols = {
  "ρ (µΩ m)": [tex`\rho`, tex`\mu\Omega\,\mathrm{m}`],
  "X (Ω)": ["X", tex`\Omega`],
  "G (Ω)": ["G", tex`\Omega`],
  "r (Ω)": ["r", tex`\Omega`],
  "R/l (Ω/cm)": [tex`R/\ell`, tex`\Omega/\mathrm{cm}`],
  "f (Hz)": ["f", tex`\mathrm{Hz}`],
  "f (cm)": ["f", tex`\mathrm{cm}`],
  "|f| (cm)": ["|f|", tex`\mathrm{cm}`],
  "f₂ (cm)": ["f_2", tex`\mathrm{cm}`],
  "g (m/s²)": ["g", tex`\mathrm{m/s^2}`],
  "k (N/m)": ["k", tex`\mathrm{N/m}`],
  "v (m/s)": ["v", tex`\mathrm{m/s}`],
  "c (M)": ["c", tex`\mathrm{M}`],
  n: ["n", ""],
  μ: [tex`\mu`, ""],
};
const number = (n) => n.replace(/e([+-]?\d+)/i, (_, p) => tex`\times 10^{${Number(p)}}`);
const inline = (expr) => "$" + expr + "$";
export function results(text) {
  return text
    .replace(
      /(ρ \(µΩ m\)|[XGr] \(Ω\)|R\/l \(Ω\/cm\)|f \(Hz\)|(?:\|f\||f₂?) \(cm\)|g \(m\/s²\)|k \(N\/m\)|v \(m\/s\)|c \(M\)|\bn|μ) = (-?[\d.]+(?:e[+-]?\d+)?)/g,
      (_, label, n) => {
        const [symbol, unit] = symbols[label];
        return inline(symbol + "=" + number(n) + (unit ? tex`\,` + unit : ""));
      },
    )
    .replace(/(R₁R₂ \/ \(R₁ \+ R₂\)|R₁ \+ R₂|X) = ([\d.e+-]+) Ω/g, (_, left, v) =>
      inline(
        (left === "X" ? "X" : left.includes("/") ? tex`\frac{R_1R_2}{R_1+R_2}` : "R_1+R_2") +
          "=" +
          number(v) +
          tex`\,\Omega`,
      ),
    )
    .replace(/δmin ≈ ([\d.e+-]+)°/g, (_, d) => inline(tex`\delta_{\min}\approx ${number(d)}^\circ`))
    .replace(/i ≈ ([\d.e+-]+)°/g, (_, i) => inline(tex`i\approx ${number(i)}^\circ`))
    .replace(/slope ([\d.e+-]+) ± ([\d.e+-]+)/g, (_, s, e) => "slope " + inline(tex`${number(s)}\pm ${number(e)}`))
    .replace("f = 1 / intercept", () => inline(tex`f=\frac{1}{\text{intercept}}`))
    .replace(
      /Percentage error = \|measured − accepted\| \/ \|accepted\| × 100(?: = ([\d.e+-]+)%)?/g,
      (_, n) => "Percentage error " + inline("=" + percentageError + (n ? "=" + number(n) + tex`\%` : "")),
    );
}

export function tutorMath(answer, lesson) {
  const lines = answer.split("\n");
  return lines
    .map((line) => {
      if (lesson && line === lesson.theory) return theory(lesson);
      return results(line)
        .replace("R = V/I", () => inline(tex`R=\frac{V}{I}`))
        .replace("ρ = RA/L", () => inline(tex`\rho=\frac{RA}{L}`))
        .replace("X = 2πfL", () => inline(tex`X=2\pi fL`))
        .replace("f = 1/T", () => inline(tex`f=\frac{1}{T}`))
        .replace("n₁ sin i = n₂ sin r", () => inline(tex`n_1\sin i=n_2\sin r`))
        .replace("πd²/(4L)", () => inline(tex`\frac{\pi d^2}{4L}`))
        .replace("4π²/g", () => inline(tex`\frac{4\pi^2}{g}`))
        .replace("|measured − accepted| / |accepted| × 100", () => inline(percentageError));
    })
    .join("\n");
}
