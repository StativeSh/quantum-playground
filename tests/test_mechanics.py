import numpy as np
import pytest

from qplay import integrators, mechanics


def test_pendulum_conserves_energy():
    g, L = 9.81, 1.0
    _, state = mechanics.pendulum_trajectory(theta0=2.0, g=g, length=L, t_max=20)
    th, w = state.T
    assert np.ptp(0.5 * w**2 - (g / L) * np.cos(th)) < 1e-8


def test_pendulum_small_angle_period():
    assert mechanics.pendulum_period(1e-3) == pytest.approx(2 * np.pi * np.sqrt(1 / 9.81), rel=1e-6)


def test_pendulum_returns_after_exact_period():
    T = mechanics.pendulum_period(2.0)
    _, state = mechanics.pendulum_trajectory(theta0=2.0, t_max=T, n=10)
    th, w = state.T
    assert th[-1] == pytest.approx(2.0, abs=1e-6)
    assert w[-1] == pytest.approx(0.0, abs=1e-6)


def test_harmonic_oscillator_analytic():
    t, state = mechanics.oscillator_trajectory(x0=1, omega=2, t_max=5)
    x = state[:, 0]
    assert np.allclose(x, np.cos(2 * t), atol=1e-8)


def test_damped_oscillator_decays_as_exp():
    gamma, omega = 0.3, 3.0
    t, state = mechanics.oscillator_trajectory(x0=1, v0=-gamma, omega=omega, gamma=gamma, t_max=6)
    x = state[:, 0]
    wd = np.sqrt(omega**2 - gamma**2)
    assert np.allclose(x, np.exp(-gamma * t) * np.cos(wd * t), atol=1e-8)


def test_projectile_range_in_vacuum():
    v, angle, g = 20.0, 40.0, 9.81
    _, state = mechanics.projectile_trajectory(v, angle, g=g)
    x, y = state[:, 0], state[:, 1]
    assert x[-1] == pytest.approx(v**2 * np.sin(np.radians(2 * angle)) / g, rel=1e-6)
    assert y[-1] == pytest.approx(0.0, abs=1e-6)


def test_drag_shortens_range():
    _, vacuum = mechanics.projectile_trajectory(30, 45)
    _, drag = mechanics.projectile_trajectory(30, 45, drag=0.02)
    assert drag[-1, 0] < vacuum[-1, 0]


def test_double_pendulum_conserves_energy():
    _, y = mechanics.double_pendulum([1.5, 1.0, 0.0, 0.0], t_max=10)
    e = mechanics.double_pendulum_energy(y)
    assert np.ptp(e) < 1e-6
    # At release the mass matrix times angular acceleration equals gravity torque.
    a, b = 1.5, 1.
    mass = [[2., np.cos(a-b)], [np.cos(a-b), 1.]]
    acceleration = np.linalg.solve(mass, -9.81*np.array([2*np.sin(a), np.sin(b)]))
    _, early = mechanics.double_pendulum([a, b, 0, 0], t_max=1e-5, n=2)
    np.testing.assert_allclose(early[-1, 2:]/1e-5, acceleration, atol=1e-7)


@pytest.mark.parametrize("m1, m2, l1, l2", [(1.0, 1.0, 1.0, 1.0), (2.0, 0.5, 1.5, 0.7)])
@pytest.mark.parametrize("sign", [-1, 1])
def test_double_pendulum_small_angle_normal_modes(m1, m2, l1, l2, sign):
    r"""Started from rest in a normal mode, the linearised solution is $\theta_0\cos\omega t$.

    $\omega^2$ solves $m_1 l_1 l_2\omega^4 - (m_1+m_2)g(l_1+l_2)\omega^2 + (m_1+m_2)g^2 = 0$, and
    the mode shape is $\theta_2/\theta_1 = (m_1+m_2)(g-\omega^2 l_1)/(\omega^2 m_2 l_2)$.
    """
    g, eps = 9.81, 1e-4
    a, b, c = m1 * l1 * l2, -(m1 + m2) * g * (l1 + l2), (m1 + m2) * g**2
    w2 = (-b + sign * np.sqrt(b**2 - 4 * a * c)) / (2 * a)
    ratio = (m1 + m2) * (g - w2 * l1) / (w2 * m2 * l2)
    t, y = mechanics.double_pendulum([eps, eps * ratio, 0.0, 0.0], m1, m2, l1, l2, g,
                                     t_max=5 * 2 * np.pi / np.sqrt(w2), n=500)
    expected = np.cos(np.sqrt(w2) * t)
    assert np.allclose(y[:, 0] / eps, expected, atol=1e-5)
    assert np.allclose(y[:, 1] / (eps * ratio), expected, atol=1e-5)


def test_circular_orbit_closes():
    t, state = mechanics.nbody_trajectory([1.0, 1e-9], [[0, 0], [1, 0]], [[0, 0], [0, 1]], 2 * np.pi, n=50)
    assert np.allclose(state[-1, 2:4], [1, 0], atol=1e-5)          # planet x, y after one period


def test_figure_eight_is_periodic_and_conserves_energy():
    fe = mechanics.FIGURE_EIGHT
    _, state = mechanics.nbody_trajectory(fe["masses"], fe["pos0"], fe["vel0"], fe["period"], n=200)
    pos, vel = (half.reshape(-1, 3, 2) for half in np.hsplit(state, 2))
    assert np.allclose(pos[-1], pos[0], atol=1e-3)
    assert np.ptp(mechanics.nbody_energy(fe["masses"], pos, vel)) < 1e-6


def test_integrator_orders():
    f = lambda t, y: -y  # noqa: E731
    t = np.linspace(0, 1, 101)
    exact = np.exp(-1.0)
    err_euler = abs(integrators.euler_trajectory(f, [1.0], t)[1][-1, 0] - exact)
    err_rk4 = abs(integrators.rk4_trajectory(f, [1.0], t)[1][-1, 0] - exact)
    for method, fine, expected_order in ((integrators.euler_trajectory, err_euler, 1),
                                         (integrators.rk4_trajectory, err_rk4, 4)):
        coarse = abs(method(f, [1.0], t[::2])[1][-1, 0] - exact)
        assert np.log2(coarse/fine) == pytest.approx(expected_order, abs=0.05)


def test_verlet_energy_bounded_over_long_run():
    t = np.linspace(0, 200, 20001)
    _, state = integrators.verlet_trajectory(lambda x: -x, [1.0], [0.0], t)
    x, v = state.T
    energy = 0.5 * v**2 + 0.5 * x**2
    assert np.ptp(energy) < 1e-3
    np.testing.assert_allclose(x, np.cos(t), atol=0.001)
    np.testing.assert_allclose(v, -np.sin(t), atol=0.001)


def test_solve_complex_rotation():
    t, y = integrators.solve(lambda t, y: 1j * y, [1 + 1j], (0, 2))
    np.testing.assert_allclose(y[:, 0], (1 + 1j) * np.exp(1j * t), rtol=1e-9)
