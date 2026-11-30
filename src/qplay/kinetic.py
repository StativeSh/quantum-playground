r"""Kinetic theory: a hard-sphere gas in a box.

Units have $k_B = 1$, so "temperature" means $k_BT$ in energy units. In $d$ dimensions
equipartition gives $\langle\tfrac12 m v^2\rangle = \tfrac d2 k_BT$, and the speeds settle to the
Maxwell-Boltzmann distribution

$$f(v) = S_d\, v^{d-1}\left(\frac{m}{2\pi k_BT}\right)^{d/2} e^{-mv^2/2k_BT},
\qquad S_2 = 2\pi,\ S_3 = 4\pi .$$

Pressure, measured as momentum delivered to the walls per unit time per unit wall area,
obeys the ideal-gas law $pV = Nk_BT$ when the molecules take up a small fraction $\eta$ of the
box. For hard spheres the first correction is $pV/Nk_BT \approx 1 + 4\eta$ (discs: $1 + 2\eta$).
Here $V$ is the volume the centres can reach: a box of side $L - 2r$.
"""

from __future__ import annotations

from dataclasses import dataclass
from heapq import heappop, heappush

import numpy as np
from scipy.special import gamma as gamma_fn, gammaln, xlogy

__all__ = [
    "maxwell_boltzmann_speed", "mean_speed", "rms_speed", "kinetic_temperature", "GasRun",
    "gas_box",
]


def maxwell_boltzmann_speed(v, kT, m=1.0, dim=3):
    r"""Maxwell-Boltzmann speed distribution $f(v)$ in ``dim`` dimensions (normalised on $v\ge0$)."""
    v = np.asarray(v, float)
    kT, m = np.asarray(kT, float), np.asarray(m, float)
    if np.any(kT <= 0) or np.any(m <= 0) or dim < 1:
        raise ValueError("positive temperature, mass and dimension are required")
    log_scale = np.log(2.) - gammaln(dim / 2) + dim / 2 * np.log(m / (2 * kT))
    log_pdf = log_scale + xlogy(dim - 1, np.maximum(v, 0)) - m * v**2 / (2 * kT)
    return np.where(v >= 0, np.exp(log_pdf), 0.)


def mean_speed(kT, m=1.0, dim=3):
    r"""$\langle v\rangle = \sqrt{2k_BT/m}\;\Gamma\!\left(\tfrac{d+1}{2}\right)/\Gamma\!\left(\tfrac d2\right)$; in 3D, $\sqrt{8k_BT/\pi m}$."""
    return np.sqrt(2 * kT / m) * np.exp(gammaln((dim + 1) / 2) - gammaln(dim / 2))


def rms_speed(kT, m=1.0, dim=3):
    r"""$c_{rms} = \sqrt{\langle v^2\rangle} = \sqrt{d\,k_BT/m}$; in 3D, $\sqrt{3k_BT/m}$."""
    return np.sqrt(dim * kT / m)


def kinetic_temperature(velocities, m=1.0, *, bulk_velocity=None):
    r"""$k_BT = m\langle v^2\rangle/d$ from peculiar velocities in an ensemble of shape ``(..., N, d)``.

    Subtract the ensemble mean unless the bulk velocity is known and supplied."""
    v = np.asarray(velocities, float)
    if bulk_velocity is None:
        flow = v.mean(axis=-2, keepdims=True)
    else:
        flow = np.asarray(bulk_velocity)
        if flow.ndim > 1 and flow.shape == v.shape[:-2] + (v.shape[-1],):
            flow = np.expand_dims(flow, axis=-2)
    return m * ((v - flow)**2).sum(-1).mean(-1) / v.shape[-1]


@dataclass
class GasRun:
    """Result of :func:`gas_box`. Histories have shape ``(n_saved, N, dim)``."""

    t: np.ndarray
    positions: np.ndarray
    velocities: np.ndarray
    wall_impulse: np.ndarray   # cumulative momentum given to the walls at each saved time
    collisions: np.ndarray     # cumulative number of molecule-molecule collisions
    L: float
    radius: float
    m: float

    @property
    def dim(self):
        return self.positions.shape[-1]

    @property
    def n_particles(self):
        return self.positions.shape[1]

    @property
    def side(self):
        """Side $L - 2r$ of the box the centres can reach."""
        return self.L - 2 * self.radius

    @property
    def volume(self):
        """Volume available to the centres, $(L - 2r)^d$."""
        return self.side**self.dim

    @property
    def packing_fraction(self):
        r"""Fraction $\eta$ of the box filled by molecules (discs or spheres)."""
        ball = np.pi ** (self.dim / 2) / gamma_fn(self.dim / 2 + 1) * self.radius**self.dim
        return self.n_particles * ball / self.L**self.dim

    def pressure(self, start=0):
        r"""Mean pressure $p = \Delta J / (\Delta t\, A_{walls})$ from saved index ``start`` to the end,
        with total wall area $A_{walls} = 2d\,(L-2r)^{d-1}$."""
        area = 2 * self.dim * self.side ** (self.dim - 1)
        return (self.wall_impulse[-1] - self.wall_impulse[start]) / ((self.t[-1] - self.t[start]) * area)

    def temperature(self):
        """Kinetic temperature (constant: collisions are elastic)."""
        return float(kinetic_temperature(self.velocities[0], self.m, bulk_velocity=0.))

    def speeds(self, start=0):
        """All molecular speeds from saved index ``start`` onwards, flattened."""
        return np.linalg.norm(self.velocities[start:], axis=-1).ravel()


def _place(n, dim, L, radius, rng):
    """Random non-overlapping centres inside the box (rejection sampling)."""
    pos = np.empty((0, dim))
    tries = 0
    while len(pos) < n:
        tries += 1
        if tries > 1000 * n:
            raise ValueError("box too crowded to place the molecules; lower n or radius")
        p = rng.uniform(radius, L - radius, dim)
        if len(pos) == 0 or np.min(((pos - p) ** 2).sum(1)) > (2 * radius) ** 2:
            pos = np.vstack([pos, p])
    return pos


def gas_box(n=400, dim=3, L=1.0, radius=0.02, speed=1.0, m=1.0, t_max=5.0, dt=None,
            save_every=10, seed=0):
    r"""Hard spheres (discs if ``dim=2``) bouncing elastically off each other and off the walls.

    Every molecule starts with the same ``speed`` in a random direction, so you can watch the
    speeds spread out into the Maxwell-Boltzmann distribution. Collisions swap the velocity
    components along the line of centres, which conserves energy and momentum exactly.

    Collisions are resolved at contact between saved times. The sampling step
    ``dt`` defaults to a tenth of the time to travel one radius. Returns a :class:`GasRun`.
    """
    if n < 1 or dim < 1 or not 0 <= 2 * radius < L or speed < 0 or m <= 0:
        raise ValueError("require positive box clearance, mass and particle count, and nonnegative speed")
    rng = np.random.default_rng(seed)
    pos = _place(n, dim, L, radius, rng)
    vel = rng.normal(size=(n, dim))
    vel *= speed / np.linalg.norm(vel, axis=1, keepdims=True)
    if dt is None:
        dt = 0.1 * radius / speed if min(speed, radius) > 0 else (t_max or 1.) / max(1, save_every)
    if dt <= 0 or t_max < 0 or save_every < 1:
        raise ValueError("require a positive sampling step and nonnegative duration")
    steps = int(np.ceil(t_max / dt))
    if steps:
        dt = t_max / steps
    t = np.arange(0, steps + 1, save_every) * dt
    P = np.empty((len(t), n, dim))
    V = np.empty_like(P)
    J = np.zeros(len(t))
    C = np.zeros(len(t), dtype=int)
    P[0], V[0] = pos, vel

    # Each prediction carries the collision counts of the particles involved.
    # An intervening collision invalidates only their old predictions.
    events = []
    generation = np.zeros(n, dtype=int)
    now = impulse = 0.
    collisions = 0
    lo, hi = radius, L - radius

    def predict(i, partners):
        with np.errstate(divide="ignore", invalid="ignore"):
            wall_dt = np.where(vel[i] > 0, (hi - pos[i]) / vel[i],
                               np.where(vel[i] < 0, (lo - pos[i]) / vel[i], np.inf))
        axis = int(np.argmin(wall_dt))
        hit = now + max(0., wall_dt[axis])
        if hit <= t[-1]:
            heappush(events, (hit, i, -1-axis, generation[i], 0))

        # First approaching root of |r + v Δt|² = (2r_ball)².
        if radius == 0:
            return
        r = pos[partners] - pos[i]
        v = vel[partners] - vel[i]
        approach = np.einsum("ij,ij->i", r, v)
        gap = np.einsum("ij,ij->i", r, r) - (2 * radius)**2
        discriminant = approach**2 - np.einsum("ij,ij->i", v, v) * gap
        possible = (approach < 0) & (discriminant > 0)
        times = now + np.maximum(gap[possible], 0) / (
            -approach[possible] + np.sqrt(discriminant[possible]))
        for when, j in zip(times, partners[possible]):
            if when <= t[-1]:
                heappush(events, (when, i, j, generation[i], generation[j]))

    indices = np.arange(n)
    for i in range(n):
        predict(i, indices[i+1:])
    for k, until in enumerate(t[1:], 1):
        while events and events[0][0] <= until:
            when, i, j, gi, gj = heappop(events)
            if generation[i] != gi or (j >= 0 and generation[j] != gj):
                continue
            pos += vel * (when - now)
            now = when
            generation[i] += 1
            if j < 0:
                axis = -1-j
                pos[i, axis] = hi if vel[i, axis] > 0 else lo
                impulse += 2 * m * abs(vel[i, axis])
                vel[i, axis] *= -1
            else:
                normal = pos[i] - pos[j]
                kick = ((vel[i] - vel[j]) @ normal) / (normal @ normal) * normal
                vel[i] -= kick
                vel[j] += kick
                collisions += 1
                generation[j] += 1
                predict(j, indices[(indices != j) & (indices != i)])
            predict(i, indices[indices != i])
        P[k] = pos + vel * (until - now)
        V[k], J[k], C[k] = vel, impulse, collisions
    return GasRun(t, P, V, J, C, L, radius, m)
