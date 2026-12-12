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


def _monotone_cubic_root(equation, velocity):
    """Invert a cubic momentum relation when its depressed cubic is monotone."""
    if not equation.is_polynomial(velocity):
        return None
    poly = sp.Poly(equation, velocity)
    if poly.degree() != 3:
        return None
    _, quadratic, linear, constant = poly.monic().all_coeffs()
    shift = quadratic / 3
    linear = sp.simplify(linear - 3 * shift**2)
    if linear.is_positive is not True:
        return None
    constant = constant - shift * (linear + shift**2)
    # Substituting u=2a sinh(z), a=sqrt(linear/3), reduces
    # u³+linear*u+constant=0 to sinh(3z)=-constant/(2a³).
    a = sp.sqrt(linear / 3)
    return -shift - 2 * a * sp.sinh(sp.asinh(constant / (2 * a**3)) / 3)


def legendre_transform(L, qs_t, t):
    """Hamiltonian from a Lagrangian written with coordinates ``q(t)``.

    Returns ``(H, qs, ps)`` with fresh canonical symbols named ``q0, q1, ...`` and
    ``p0, p1, ...``. Raises ``ValueError`` if no unique real velocity branch can be identified.
    """
    n = len(qs_t)
    names = {symbol.name for symbol in L.free_symbols}
    qs, ps = (
        tuple(sp.Dummy(symbol.name) if symbol.name in names else symbol
              for symbol in sp.symbols(f"{prefix}0:{n}"))
        for prefix in ("q", "p")
    )
    vs = tuple(sp.Dummy(f"v{i}", real=True) for i in range(n))
    replace = {sp.diff(q, t): v for q, v in zip(qs_t, vs)}
    replace.update(dict(zip(qs_t, qs)))
    Lx = L.xreplace(replace)
    equations = [sp.diff(Lx, v) - p for p, v in zip(ps, vs)]
    if n == 1 and (root := _monotone_cubic_root(equations[0], vs[0])) is not None:
        velocities = {vs[0]: root}
    else:
        solutions = sp.solve(equations, vs, dict=True)
        if len(solutions) != 1 or any(v not in solutions[0] for v in vs):
            raise ValueError("could not identify a unique real velocity branch for the momenta")
        velocities = solutions[0]
    H = sum(p * v for p, v in zip(ps, vs)) - Lx
    return sp.simplify(H.subs(velocities)), qs, ps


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
