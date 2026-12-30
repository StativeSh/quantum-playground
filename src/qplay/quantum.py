r"""Quantum mechanics: Schroedinger solvers, tunnelling, hydrogen, spin-1/2.

Time-independent: $-\frac{\hbar^2}{2m}\psi'' + V\psi = E\psi$.
Time-dependent:   $i\hbar\,\partial_t\psi = \hat H\psi$.
All solvers default to natural units $\hbar = m = 1$.
"""

from __future__ import annotations

import numpy as np
from scipy import constants
from scipy.linalg import eigh_tridiagonal, expm
from scipy.special import eval_genlaguerre, gammaln, xlogy

__all__ = [
    "infinite_well_energy", "infinite_well_state", "solve_tise", "gaussian_wavepacket",
    "split_step", "probability_density", "expectation", "barrier_transmission", "harmonic_state",
    "coherent_state", "coherent_alpha", "hydrogen_energy_eV", "hydrogen_wavelength_nm", "SIGMA_X",
    "SIGMA_Y", "SIGMA_Z", "PAULI", "evolve", "bloch_vector", "hydrogen_radial",
    "spherical_harmonic", "hydrogen_density_xz", "gaussian_wavepacket_2d", "split_step_2d",
    "absorbing_layer", "double_slit_potential", "double_slit_experiment",
    "photoelectron_energy_eV", "threshold_frequency",
    "de_broglie_wavelength",
]

# ---- particle in a box ---------------------------------------------------------

def _well_level(n):
    n = np.asarray(n)
    if not np.all((n >= 1) & (n == np.floor(n))):
        raise ValueError("well levels are positive integers")
    return n


def infinite_well_energy(n, L=1.0, m=1.0, hbar=1.0):
    r"""$E_n = n^2\pi^2\hbar^2 / (2 m L^2)$."""
    n = _well_level(n)
    return (n * np.pi * hbar / L) ** 2 / (2 * m)


def infinite_well_state(n, x, L=1.0):
    r"""$\psi_n(x) = \sqrt{2/L}\sin(n\pi x/L)$ on $[0, L]$."""
    return np.sqrt(2 / L) * np.sin(_well_level(n) * np.pi * np.asarray(x) / L)


# ---- numerical solvers ---------------------------------------------------------

def solve_tise(V, x, n_states=6, m=1.0, hbar=1.0):
    """Lowest eigenstates of an arbitrary 1D potential by finite differences.

    ``V`` is a callable or an array on the uniform grid ``x``. The wavefunction is
    taken to vanish just outside the grid. Returns ``(E, psi)`` with
    ``psi.shape == (n_states, len(x))`` and $\\int|\\psi|^2 dx = 1$.
    """
    x = np.asarray(x, float)
    dx = x[1] - x[0]
    Vx = np.broadcast_to(np.asarray(V(x) if callable(V) else V, float), x.shape)
    t = hbar**2 / (2 * m * dx**2)
    E, psi = eigh_tridiagonal(2 * t + Vx, -t * np.ones(len(x) - 1),
                              select="i", select_range=(0, n_states - 1))
    return E, psi.T / np.sqrt(dx)


def gaussian_wavepacket(x, x0=0.0, sigma=1.0, k0=0.0):
    r"""Normalised packet $\psi\propto e^{-(x-x_0)^2/4\sigma^2}e^{ik_0x}$ ($|\psi|^2$ has std $\sigma$)."""
    x = np.asarray(x, float)
    log_amplitude = -((x - x0) / (2 * sigma))**2
    psi = np.exp(log_amplitude - log_amplitude.max() + 1j * k0 * x)
    return psi / np.sqrt(np.sum(np.abs(psi) ** 2) * (x[1] - x[0]))


def split_step(psi0, x, V, dt, steps, m=1.0, hbar=1.0, save_every=1):
    """Time evolution by the Strang split-step Fourier method (periodic box).

    Unitary for real ``V`` and second order in ``dt``. A complex ``V`` (see
    :func:`absorbing_layer`) removes probability at the edges instead of letting it wrap.
    Returns ``(times, psi)`` with ``psi.shape == (n_saved, len(x))``.
    """
    x = np.asarray(x, float)
    dx = x[1] - x[0]
    k = 2 * np.pi * np.fft.fftfreq(len(x), dx)
    Vx = np.asarray(V(x) if callable(V) else V, complex)
    half_potential = np.exp(-0.5j * Vx * dt / hbar)
    kinetic = np.exp(-0.5j * hbar * k**2 * dt / m)
    psi = np.asarray(psi0, complex).copy()
    times, saved = [0.0], [psi.copy()]
    for s in range(1, steps + 1):
        psi = half_potential * np.fft.ifft(kinetic * np.fft.fft(half_potential * psi))
        if s % save_every == 0:
            times.append(s * dt)
            saved.append(psi.copy())
    return np.array(times), np.array(saved)


def probability_density(psi):
    return np.abs(psi) ** 2


def expectation(operator_values, psi, x):
    """$\\langle A\\rangle$ for a function ``A(x)`` sampled on the grid."""
    dx = x[1] - x[0]
    return np.real(np.sum(np.conj(psi) * operator_values * psi) * dx)


def barrier_transmission(E, V0, a, m=1.0, hbar=1.0):
    r"""Exact transmission through a rectangular barrier of height $V_0$ and width $a$."""
    scalar = np.ndim(E) == 0
    E = np.atleast_1d(np.asarray(E, float))
    V0, a, m, hbar = (np.asarray(value, dtype=float) for value in (V0, a, m, hbar))
    T = np.empty_like(E)
    below, above = E < V0, E > V0
    equal = ~(below | above)
    Eb, Ea = E[below], E[above]
    kappa = np.sqrt(2 * m * (V0 - Eb)) / hbar
    # Multiply numerator and denominator by exp(-2κa) before evaluating sinh².
    exponent = -2 * kappa * a
    numerator = 16 * (Eb / V0) * ((V0 - Eb) / V0) * np.exp(exponent)
    T[below] = numerator / (numerator + np.expm1(exponent)**2)
    k2 = np.sqrt(2 * m * (Ea - V0)) / hbar
    T[above] = 1 / (1 + V0**2 * np.sin(k2 * a) ** 2 / (4 * Ea * (Ea - V0)))
    T[equal] = 1 / (1 + m * V0 * a**2 / (2 * hbar**2))
    return float(T[0]) if scalar else T


# ---- harmonic oscillator and coherent states -------------------------------------

def harmonic_state(n, x, omega=1.0, m=1.0, hbar=1.0):
    r"""Oscillator eigenstate $\psi_n(x) = (2^n n!)^{-1/2}(m\omega/\pi\hbar)^{1/4}H_n(\xi)e^{-\xi^2/2}$,
    $\xi = x\sqrt{m\omega/\hbar}$, with energy $E_n = (n+\tfrac12)\hbar\omega$.

    Uses the stable recurrence $\psi_{k+1} = \sqrt{2/(k+1)}\,\xi\,\psi_k - \sqrt{k/(k+1)}\,\psi_{k-1}$.
    """
    xi = np.asarray(x, float) * np.sqrt(m * omega / hbar)
    prev = np.zeros_like(xi)
    if n < 0:
        raise ValueError("oscillator level must be nonnegative")
    cur = np.ones_like(xi)
    log_scale = np.log(m * omega / (np.pi * hbar)) / 4 - xi**2 / 2
    for k in range(n):
        prev, cur = cur, np.sqrt(2 / (k + 1)) * xi * cur - np.sqrt(k / (k + 1)) * prev
        # Rescale both recurrence terms together while the Gaussian is still in log space.
        shift = np.where(np.maximum(np.abs(prev), np.abs(cur)) > 2.**480, 480, 0)
        prev, cur = np.ldexp(prev, -shift), np.ldexp(cur, -shift)
        log_scale += shift * np.log(2.)
    with np.errstate(divide="ignore"):
        return np.sign(cur) * np.exp(log_scale + np.log(np.abs(cur)))


def coherent_state(x, alpha, omega=1.0, m=1.0, hbar=1.0):
    r"""Coherent state $|\alpha\rangle = e^{-|\alpha|^2/2}\sum_n \frac{\alpha^n}{\sqrt{n!}}|n\rangle$ in position space:

    $$\psi_\alpha(x) = \left(\frac{m\omega}{\pi\hbar}\right)^{1/4}
    \exp\!\left(-\frac{\xi^2}{2} + \sqrt2\,\alpha\xi - \frac{\alpha^2 + |\alpha|^2}{2}\right).$$

    A Gaussian of width $\sigma_x = \sqrt{\hbar/2m\omega}$ centred on
    $x_0 = \sqrt{2\hbar/m\omega}\,\mathrm{Re}\,\alpha$ with momentum $p_0 = \sqrt{2m\omega\hbar}\,\mathrm{Im}\,\alpha$.
    Under $V = \tfrac12 m\omega^2x^2$ it stays this shape, with $\alpha \to \alpha e^{-i\omega t}$ and
    an overall phase $e^{-i\omega t/2}$.
    """
    xi = np.asarray(x, float) * np.sqrt(m * omega / hbar)
    alpha = complex(alpha)
    centre = np.sqrt(2) * alpha.real
    phase = alpha.imag * (np.sqrt(2) * xi - alpha.real)
    return (m * omega / (np.pi * hbar))**0.25 * np.exp(-(xi - centre)**2 / 2 + 1j * phase)


def coherent_alpha(x0, p0, omega=1.0, m=1.0, hbar=1.0):
    r"""$\alpha = \sqrt{m\omega/2\hbar}\,x_0 + i\,p_0/\sqrt{2m\omega\hbar}$ for a packet at $x_0$ with momentum $p_0$."""
    return np.sqrt(m * omega / (2 * hbar)) * x0 + 1j * p0 / np.sqrt(2 * m * omega * hbar)


# ---- hydrogen ------------------------------------------------------------------

_RYDBERG_EV = constants.physical_constants["Rydberg constant times hc in eV"][0]


def hydrogen_energy_eV(n, *, nuclear_mass=constants.m_p):
    r"""$E_n = -R_\infty hc/[n^2(1+m_e/M)]$ in eV; nuclear mass in kg defaults to protium."""
    return -_RYDBERG_EV / (1 + constants.m_e / nuclear_mass) / np.asarray(n, float)**2


def hydrogen_wavelength_nm(n_upper, n_lower, *, nuclear_mass=constants.m_p):
    r"""Vacuum photon wavelength (reduced mass, nuclear mass in kg defaults to protium) for the transition $n_u \to n_l$ via the Rydberg formula."""
    rydberg = constants.Rydberg / (1 + constants.m_e / nuclear_mass)
    inv = rydberg * (1 / np.asarray(n_lower, float) ** 2 - 1 / np.asarray(n_upper, float) ** 2)
    return 1e9 / inv


# ---- spin-1/2 ------------------------------------------------------------------

SIGMA_X = np.array([[0, 1], [1, 0]], dtype=complex)
SIGMA_Y = np.array([[0, -1j], [1j, 0]], dtype=complex)
SIGMA_Z = np.array([[1, 0], [0, -1]], dtype=complex)
PAULI = (SIGMA_X, SIGMA_Y, SIGMA_Z)


def evolve(H, psi0, t, hbar=1.0):
    r"""Exact $|\psi(t)\rangle = e^{-iHt/\hbar}|\psi_0\rangle$ for a matrix Hamiltonian."""
    return expm(-1j * np.asarray(H) * t / hbar) @ np.asarray(psi0, complex)


def bloch_vector(psi):
    """Bloch-sphere vector ``(<sx>, <sy>, <sz>)`` of a normalised qubit state."""
    psi = np.asarray(psi, complex)
    return np.array([np.real(np.conj(psi) @ s @ psi) for s in PAULI])


# ---- hydrogen orbitals ---------------------------------------------------------

def hydrogen_radial(n, l, r, a0=1.0):
    r"""Radial function $R_{nl}(r)$, normalised so that $\int_0^\infty R_{nl}^2 r^2\,dr = 1$.

    $R_{nl} = \sqrt{\left(\tfrac{2}{na_0}\right)^3\tfrac{(n-l-1)!}{2n(n+l)!}}\;e^{-\rho/2}\rho^l
    L^{2l+1}_{n-l-1}(\rho)$ with $\rho = 2r/(na_0)$.
    """
    if not 0 <= l < n:
        raise ValueError("need 0 <= l < n")
    rho = 2 * np.asarray(r, float) / (n * a0)
    log_norm = (3*np.log(2 / (n*a0)) + gammaln(n-l) - np.log(2*n) - gammaln(n+l+1)) / 2
    radial_power = np.exp(log_norm - rho/2 + xlogy(l, rho))
    return radial_power * eval_genlaguerre(n-l-1, 2*l+1, rho)


def spherical_harmonic(l, m, theta, phi):
    r"""$Y_l^m(\theta, \phi)$ with $\theta$ the polar angle and the Condon-Shortley phase."""
    if abs(m) > l:
        raise ValueError("need |m| <= l")
    am = abs(m)
    # Start at Y_m^m and raise the degree with the normalised Legendre recurrence.
    log_norm = (np.log((2*am + 1) / (4*np.pi)) + gammaln(2*am + 1)
                - 2*gammaln(am + 1) - am*np.log(4.)) / 2
    cur = (-1)**am * np.exp(log_norm) * np.sin(theta)**am
    prev = np.zeros_like(cur)
    cosine = np.cos(theta)
    for degree in range(am + 1, l + 1):
        den = degree**2 - am**2
        a = np.sqrt((4*degree**2 - 1) / den)
        b = (np.sqrt((2*degree+1) * ((degree-1)**2-am**2) / ((2*degree-3)*den))
             if degree > am + 1 else 0.)
        prev, cur = cur, a*cosine*cur - b*prev
    y = cur * np.exp(1j * am * np.asarray(phi, float))
    return (-1) ** am * np.conj(y) if m < 0 else y


def hydrogen_density_xz(n, l, m, extent=None, points=300, a0=1.0):
    r"""$|\psi_{nlm}|^2$ on a square in the $xz$-plane (it is symmetric about the $z$ axis).

    Returns ``(X, Z, density)``; ``extent`` defaults to a size that holds the orbital.
    """
    extent = extent or (2.2 * n**2 + 3) * a0
    s = np.linspace(-extent, extent, points)
    X, Z = np.meshgrid(s, s)
    r = np.hypot(X, Z)
    theta = np.arctan2(np.abs(X), Z)
    density = hydrogen_radial(n, l, r, a0) ** 2 * np.abs(spherical_harmonic(l, m, theta, 0.0)) ** 2
    return X, Z, density


# ---- two dimensions ------------------------------------------------------------

def gaussian_wavepacket_2d(x, y, x0=0.0, y0=0.0, sigma_x=1.0, sigma_y=1.0, kx=0.0, ky=0.0):
    """Normalised 2D Gaussian packet on the grid ``meshgrid(x, y)`` (shape ``(ny, nx)``)."""
    return (gaussian_wavepacket(y, y0, sigma_y, ky)[:, None]
            * gaussian_wavepacket(x, x0, sigma_x, kx)[None, :])


def split_step_2d(psi0, x, y, V, dt, steps, m=1.0, hbar=1.0, save_every=None):
    """2D split-step Fourier evolution on a periodic box; arrays are indexed ``[iy, ix]``.

    ``save_every`` defaults to saving only the first and last states.
    Returns ``(times, psi)`` with ``psi.shape == (n_saved, ny, nx)``.
    """
    stride = save_every or max(1, steps)
    saved, times = [], []
    for step, psi in enumerate(_split_step_2d_states(psi0, x, y, V, dt, steps, m, hbar)):
        if step % stride == 0:
            times.append(step * dt)
            saved.append(psi)
    return np.array(times), np.array(saved)


def _split_step_2d_states(psi0, x, y, V, dt, steps, m, hbar):
    kx = 2 * np.pi * np.fft.fftfreq(len(x), x[1] - x[0])
    ky = 2 * np.pi * np.fft.fftfreq(len(y), y[1] - y[0])
    KX, KY = np.meshgrid(kx, ky)
    half_potential = np.exp(-0.5j * np.asarray(V, complex) * dt / hbar)
    kinetic = np.exp(-0.5j * hbar * (KX**2 + KY**2) * dt / m)
    psi = np.asarray(psi0, complex).copy()
    yield psi
    for _ in range(steps):
        psi = half_potential * np.fft.ifft2(kinetic * np.fft.fft2(half_potential * psi))
        yield psi


def absorbing_layer(coords, width, strength=2.0):
    r"""Complex absorbing potential $-iW$ that grows as $W = \eta\,(d/w)^2$ over the last ``width``
    of each edge of a periodic box, so outgoing waves die instead of wrapping around.

    ``coords`` is ``x`` for 1D or ``(x, y)`` for 2D (returned on ``meshgrid(x, y)``).
    Add the result to a real potential before calling a split-step solver.
    """
    def ramp(s):
        s = np.asarray(s, float)
        depth = np.maximum(np.maximum(s.min() + width - s, s - (s.max() - width)), 0.0)
        return strength * (depth / width) ** 2

    if isinstance(coords, tuple):
        Wx, Wy = np.meshgrid(ramp(coords[0]), ramp(coords[1]))
        return -1j * (Wx + Wy)
    return -1j * ramp(coords)


def double_slit_potential(x, y, wall_x=0.0, thickness=1.5, slit_width=1.0, separation=5.0, height=50.0):
    """A wall at ``x = wall_x`` with two slits centred at ``y = +/- separation/2``.

    Keep the wall several grid cells thick and ``height`` moderate (well above the packet
    energy): a one-cell wall of huge height leaks badly in the split-step method.
    """
    X, Y = np.meshgrid(np.asarray(x, float), np.asarray(y, float))
    wall = np.abs(X - wall_x) < thickness / 2
    slits = (np.abs(Y - separation / 2) < slit_width / 2) | (np.abs(Y + separation / 2) < slit_width / 2)
    return np.where(wall & ~slits, height, 0.0)


def double_slit_experiment(n=256, k0=3.0, separation=5.0, slit_width=1.0, screen_x=30.0,
                           dt=0.01, t_max=16.0, save_every=4):
    r"""Run a wavepacket through two slits and record the time-integrated intensity on a screen.

    Far from the slits the fringes follow the two-source condition: dark where the path
    difference is a half-odd number of wavelengths $\lambda = 2\pi/k_0$.
    Returns a dict with ``x, y, times, psi`` (saved frames) and ``screen`` (normalised to max 1).
    """
    x = np.linspace(-20, 60, n, endpoint=False)
    y = np.linspace(-40, 40, n, endpoint=False)
    V = double_slit_potential(x, y, separation=separation, slit_width=slit_width)
    V = V + absorbing_layer((x, y), width=8.0, strength=2.0)
    psi0 = gaussian_wavepacket_2d(x, y, x0=-8.0, sigma_x=2.5, sigma_y=8.0, kx=k0)
    steps = int(round(t_max / dt))
    stride = save_every or max(1, steps)
    ix = np.argmin(np.abs(x - screen_x))
    screen = np.zeros_like(y)
    saved, times = [], []
    for step, state in enumerate(_split_step_2d_states(psi0, x, y, V, dt, steps, 1., 1.)):
        weight = 0.5 if step in (0, steps) else 1.
        if steps:
            screen += dt * weight * np.abs(state[:, ix])**2
        if step % stride == 0:
            times.append(step * dt)
            saved.append(state)
    times, psi = np.array(times), np.array(saved)
    peak = screen.max()
    if peak > 0:
        screen /= peak
    return {"x": x, "y": y, "times": times, "psi": psi, "V": V.real,
            "screen": screen, "screen_x": x[ix]}


def photoelectron_energy_eV(frequency: float, work_function_eV: float) -> float:
    r"""Maximum photoelectron energy $K_{\max}=\max(0,hf/e-\phi)$ in eV for frequency in Hz.

    Zero below threshold denotes no photoemission.
    """
    if frequency < 0 or work_function_eV < 0:
        raise ValueError("frequency and work function must be nonnegative")
    return max(0.0, constants.h * frequency / constants.e - work_function_eV)


def threshold_frequency(work_function_eV: float) -> float:
    r"""Photoemission threshold $f_0=e\phi/h$ in Hz for a work function in eV."""
    if work_function_eV < 0:
        raise ValueError("work function must be nonnegative")
    return constants.e * work_function_eV / constants.h


def de_broglie_wavelength(momentum: float, *, planck_constant: float = constants.h) -> float:
    r"""Matter wavelength $\lambda=h/p$ in m for momentum magnitude in kg m/s.

    Pass the Planck constant explicitly when working in scaled units.
    """
    if momentum <= 0 or planck_constant <= 0:
        raise ValueError("momentum magnitude and Planck constant must be positive")
    return planck_constant / momentum
