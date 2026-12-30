r"""Electric circuits: capacitor charge and discharge, and the series RLC circuit.

Series RLC with source $V(t)$ (charge $q$ on the capacitor, current $I = \dot q$):

$$L\ddot q + R\dot q + \frac{q}{C} = V(t).$$

With $L = 0$ this is the RC circuit, time constant $\tau = RC$. The undamped resonant angular
frequency is $\omega_0 = 1/\sqrt{LC}$, the quality factor $Q = \frac1R\sqrt{L/C}$, and for a drive
$V_0\cos\omega t$ the steady current amplitude is $V_0/|Z|$ with
$Z = R + i\left(\omega L - \frac{1}{\omega C}\right)$.
"""

from __future__ import annotations

from collections.abc import Callable
import warnings

import numpy as np

from .integrators import solve

__all__ = [
    "rc_discharge", "rc_charge", "rc_trajectory", "rc_circuit", "rlc_trajectory", "rlc_series",
    "resonant_frequency", "quality_factor", "impedance", "current_amplitude",
    "capacitor_energy",
]


def _source_step(t_max, n):
    """Limit internal steps to the output spacing for a time-dependent source."""
    return abs(t_max) / max(1, n - 1) if t_max else np.inf


def rc_discharge(t, V0, R, C):
    r"""Capacitor voltage while discharging: $V = V_0 e^{-t/RC}$."""
    return V0 * np.exp(-np.asarray(t, float) / (R * C))


def rc_charge(t, V0, R, C):
    r"""Capacitor voltage while charging from a supply $V_0$: $V = V_0(1 - e^{-t/RC})$."""
    return V0 * -np.expm1(-np.asarray(t, float) / (R * C))


def rc_trajectory(
    R: float, C: float, V: float | Callable[[float], float] = 0.0, q0: float = 0.0,
    t_max: float = 1.0, n: int = 500,
) -> tuple[np.ndarray, np.ndarray]:
    r"""Integrate $R\dot q + q/C = V(t)$. ``V`` is a number or a function of $t$.

    For a callable source, choose ``n`` so the output spacing resolves changes in voltage.
    Return time and a state matrix with columns for charge and current.
    """
    t = np.linspace(0, t_max, n)
    if not callable(V):
        decay = np.exp(-t / (R * C))
        q = q0 * decay + C * rc_charge(t, V, R, C)
        current = ((V - q0 / C) / R) * decay
    else:
        voltage = np.array([V(ti) for ti in t])
        charge_scale = max(abs(q0), C * np.max(np.abs(voltage))) or 1.0
        t, y = solve(lambda t, q: [(V(t) - q[0] / C) / R], [q0], (0, t_max), n,
                     atol=max(np.finfo(float).tiny, 1e-12 * charge_scale),
                     max_step=_source_step(t_max, n))
        q = y[:, 0]
        current = (voltage - q / C) / R
    return t, np.column_stack((q, current))


def rc_circuit(R, C, V=0.0, q0=0.0, t_max=1.0, n=500):
    """Compatibility interface. Use :func:`rc_trajectory` for time and a state matrix."""
    warnings.warn("rc_circuit is deprecated; use rc_trajectory", DeprecationWarning, stacklevel=2)
    t, y = rc_trajectory(R, C, V, q0, t_max, n)
    return t, y[:, 0], y[:, 1]


def rlc_trajectory(
    R: float, L: float, C: float, V: float | Callable[[float], float] = 0.0, q0: float = 0.0, i0:
    float = 0.0, t_max: float = 1.0, n: int = 1000,
) -> tuple[np.ndarray, np.ndarray]:
    r"""Integrate $L\ddot q + R\dot q + q/C = V(t)$.

    For a callable source, choose ``n`` so the output spacing resolves changes in voltage.
    Return time and a state matrix with columns for charge and current.
    """
    if L == 0:
        # In the reduced first-order system Kirchhoff's law fixes the current.
        return rc_trajectory(R, C, V, q0, t_max, n)
    if callable(V):
        src = V
        voltage_scale = max((abs(V(t)) for t in np.linspace(0, t_max, n)), default=0.0)
        max_step = _source_step(t_max, n)
    else:
        voltage = float(V)
        src = lambda t: voltage
        voltage_scale = abs(voltage)
        max_step = np.inf

    # Charge and current have different units. Relate their scales using
    # equal capacitor and inductor energies, q²/(2C) = L i²/2.
    time_scale = np.sqrt(L) * np.sqrt(C)
    charge_scale = max(abs(q0), abs(i0) * time_scale, C * voltage_scale) or 1.0
    current_scale = charge_scale / time_scale
    atol = np.clip(1e-12 * np.array([charge_scale, current_scale]), np.finfo(float).tiny, 1e-12)

    def rhs(t, y):
        q, i = y
        return [i, (src(t) - R * i - q / C) / L]

    t, y = solve(rhs, [q0, i0], (0, t_max), n, atol=atol, max_step=max_step)
    return t, y


def rlc_series(R, L, C, V=0.0, q0=0.0, i0=0.0, t_max=1.0, n=1000):
    """Compatibility interface. Use :func:`rlc_trajectory` for time and a state matrix."""
    warnings.warn("rlc_series is deprecated; use rlc_trajectory", DeprecationWarning, stacklevel=2)
    t, y = rlc_trajectory(R, L, C, V, q0, i0, t_max, n)
    return t, y[:, 0], y[:, 1]


def resonant_frequency(L, C):
    r"""$\omega_0 = 1/\sqrt{LC}$ in rad/s."""
    return 1 / np.sqrt(L * C)


def quality_factor(R, L, C):
    r"""$Q = \dfrac{1}{R}\sqrt{\dfrac{L}{C}}$; the resonance full width at half power is $\omega_0/Q = R/L$."""
    return np.sqrt(L / C) / R


def impedance(omega, R, L, C):
    r"""Complex impedance $Z = R + i(\omega L - 1/\omega C)$ of the series circuit."""
    omega = np.asarray(omega, float)
    with np.errstate(divide="ignore"):
        reactance = omega * L - 1 / (omega * C)
    real, imag = np.broadcast_arrays(R, reactance)
    z = np.array(real, dtype=complex)
    z.imag = imag
    return z[()]


def current_amplitude(omega, V0, R, L, C):
    r"""Steady-state current amplitude $I_0 = V_0/|Z|$ for a drive $V_0\cos\omega t$."""
    return V0 / np.abs(impedance(omega, R, L, C))


def capacitor_energy(capacitance: float, voltage: float) -> float:
    r"""Stored energy $U=CV^2/2$ in J for capacitance in F and potential difference in V."""
    if capacitance < 0:
        raise ValueError("capacitance must be nonnegative")
    return 0.5 * capacitance * voltage**2
