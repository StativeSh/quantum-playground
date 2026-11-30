r"""Hamiltonian mechanics with SymPy.

Hamilton's equations: $\dot q_i = \frac{\partial H}{\partial p_i}$, $\dot p_i = -\frac{\partial H}{\partial q_i}$.
Legendre transform: $p_i = \frac{\partial L}{\partial \dot q_i}$, $H = \sum_i p_i\dot q_i - L$.

Here ``qs`` and ``ps`` are plain SymPy symbols (not functions of time).
"""

from __future__ import annotations

import numpy as np
import sympy as sp

__all__ = [
    "hamilton_equations", "legendre_transform", "to_numeric_rhs", "to_numeric_energy",
]


def hamilton_equations(H, qs, ps):
    """Return ``(qdot, pdot)`` as lists of SymPy expressions."""
    return [sp.diff(H, p) for p in ps], [-sp.diff(H, q) for q in qs]


def legendre_transform(L, qs_t, t):
    """Hamiltonian from a Lagrangian written with coordinates ``q(t)``.

    Returns ``(H, qs, ps)`` where ``qs = q0, q1, ...`` and ``ps = p0, p1, ...`` are new symbols.
    """
    n = len(qs_t)
    qs, ps, vs = sp.symbols(f"q0:{n}"), sp.symbols(f"p0:{n}"), sp.symbols(f"_v0:{n}")
    replace = {sp.diff(q, t): v for q, v in zip(qs_t, vs)}
    replace.update(dict(zip(qs_t, qs)))
    Lx = L.xreplace(replace)
    momenta = [sp.Eq(p, sp.diff(Lx, v)) for p, v in zip(ps, vs)]
    sol = sp.solve(momenta, vs, dict=True)
    if not sol:
        raise ValueError("could not invert the momenta for the velocities")
    H = sum(p * v for p, v in zip(ps, vs)) - Lx
    return sp.simplify(H.subs(sol[0])), qs, ps


def _time_symbol(exprs, qs, ps, time):
    if time is not None:
        return time
    free = set().union(*(e.free_symbols for e in exprs)) - set(qs) - set(ps)
    return next((symbol for symbol in free if symbol.name == "t"), sp.Dummy("time"))


def to_numeric_rhs(H, qs, ps, params=None, *, time=None):
    """``rhs(t, y)`` for ``y = [q_1..q_n, p_1..p_n]``, ready for ``integrators.solve``.

    Explicit time may be the symbol named ``t``, or supplied via ``time``."""
    qdot, pdot = hamilton_equations(H, qs, ps)
    exprs = [sp.sympify(e).subs(params or {}) for e in qdot + pdot]
    time = _time_symbol(exprs, qs, ps, time)
    f = sp.lambdify([time, *qs, *ps], exprs, "numpy")

    def rhs(t, y):
        return np.array(f(t, *np.asarray(y, float)), dtype=float)

    return rhs


def to_numeric_energy(H, qs, ps, params=None, *, time=None):
    """Vectorised energy for states with columns ``q..., p...``.

    Call ``energy(y, t)`` with the sample times for an explicitly driven Hamiltonian.
    Autonomous systems also accept ``energy(y)``.
    """
    expr = sp.sympify(H).subs(params or {})
    time = _time_symbol([expr], qs, ps, time)
    driven = time in expr.free_symbols
    f = sp.lambdify([time, *qs, *ps], expr, "numpy")

    def energy(y, t=None):
        if driven and t is None:
            raise ValueError("supply sample times for a time-dependent Hamiltonian")
        y = np.asarray(y, float)
        values = f(t, *np.moveaxis(y, -1, 0))
        return np.broadcast_to(values, y.shape[:-1]) if y.ndim > 1 else values

    return energy
