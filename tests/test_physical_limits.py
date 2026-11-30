"""Regression tests for physical limits, numerical conditioning and measured observables."""
import math

import matplotlib.pyplot as plt
import mpmath as mp
import numpy as np
import pytest
import sympy as sp
from scipy import constants

from qplay import (animations, atomic, chaos, circuits, complexplane, demos, dynamics, em,
                   gravity, hamiltonian, integrators, kinetic, linalg, mechanics, nuclear,
                   numerics, quantum, relativity, statmech, symbolic, thermal, waves)


def test_passive_rc_discharge():
    t, state = circuits.rc_trajectory(1e12, 1e-12, q0=1e-14, t_max=10, n=51)
    np.testing.assert_allclose(state[:, 0], 1e-14 * np.exp(-t), rtol=0.01, atol=0)


def test_free_packet_demo_width():
    fig = demos.coherent_state_demo()
    free = fig.axes[1].lines[1]
    last = free.get_ydata()[-1]
    plt.close(fig)
    assert last == pytest.approx(np.sqrt(257 / 2), rel=0.001)


def test_spin_equilibrium_without_interactions():
    _, m, _ = statmech.ising(L=4, T=2, J=0, sweeps=256, seed=1)
    assert np.mean(m**2) == pytest.approx(1/16, abs=0.04)


def test_screen_integrates_between_saved_frames(monkeypatch):
    k = 2 * np.pi * 4 / 80
    period = 4 * np.pi / k**2
    def modes(x, y, **kwargs):
        return np.broadcast_to((1 + np.exp(1j*k*y[:, None])) / (80*np.sqrt(2)),
                               (len(y), len(x)))
    monkeypatch.setattr(quantum, "gaussian_wavepacket_2d", modes)
    monkeypatch.setattr(quantum, "double_slit_potential", lambda *a, **kw: 0)
    monkeypatch.setattr(quantum, "absorbing_layer", lambda *a, **kw: 0)
    run = quantum.double_slit_experiment(n=32, dt=period/32, t_max=period, save_every=32)
    np.testing.assert_allclose(run["screen"], 1, atol=1e-10)


def test_explicit_time_in_lagrangian():
    t = sp.Symbol("t")
    q = sp.Function("q")(t)
    rhs = symbolic.to_numeric_rhs(q.diff(t)**2/2 + t*q, [q], t)
    np.testing.assert_allclose(rhs(2, [0, 3]), [3, 2])


def test_explicit_time_in_hamiltonian():
    q, p, t = sp.symbols("q p t")
    rhs = hamiltonian.to_numeric_rhs(p**2/2 - t*q, [q], [p])
    np.testing.assert_allclose(rhs(2, [0, 3]), [3, 2])


@pytest.mark.parametrize("method", [integrators.euler_trajectory, integrators.rk4_trajectory])
def test_complex_fixed_step(method):
    _, y = method(lambda t, y: 0*y, np.array([1j]), [0, 1])
    assert y[-1, 0] == 1j


def test_contact_distance():
    gas = kinetic.gas_box(n=2, dim=2, radius=0.05, t_max=1, save_every=1, seed=2)
    separation = np.linalg.norm(gas.positions[:, 0] - gas.positions[:, 1], axis=1)
    assert separation.min() >= 0.1 - 1e-12


def test_multiple_wall_reflections():
    gas = kinetic.gas_box(n=1, dim=1, radius=0.1, t_max=3.2, dt=3.2, save_every=1)
    assert gas.wall_impulse[-1] == pytest.approx(8)


def test_coulomb_potential_at_source():
    x = np.array([0.0])
    value = em.point_charge_potential([1], [(0, 0)], x, x)
    assert np.isposinf(value[0])


def test_dirac_bound_state():
    n = 1_000_000
    x = (constants.alpha/n)**2
    expected = -(constants.m_e*constants.c**2/constants.e)*x / (1 + np.sqrt(1-x))
    assert atomic.dirac_energy_eV(n, n-0.5) == pytest.approx(expected, rel=1e-8, abs=0)


def test_bateman_first_daughters():
    daughter = nuclear.bateman(1e20, [1, 0], [1e-17])[0, 1]
    assert daughter == pytest.approx(-1e20*np.expm1(-1e-17))


def test_rare_monte_carlo_decay():
    n = 10**18
    counts = nuclear.simulate_decay(n, 1, [0, 1e-17], trials=1000, seed=1)
    assert (n - counts[:, -1]).mean() == pytest.approx(10, abs=1)


def test_finite_pendulum_period_near_separatrix():
    theta = np.pi - 1e-9
    assert mechanics.pendulum_period(theta, g=1) == pytest.approx(
        4*np.log(4/np.cos(theta/2)), rel=1e-10)


def test_bound_julia_fixed_point():
    counts = chaos.julia(-6, xlim=(3, 4), ylim=(0, 1), width=2, height=2, max_iter=10)
    assert counts[0, 0] == 10


def test_zero_temperature_metropolis_ties():
    spins, _, _ = statmech.ising(L=4, T=0, J=0, sweeps=1, seed=1)
    np.testing.assert_array_equal(spins, -1)


def test_slow_saddle():
    assert dynamics.classify_fixed_point(np.diag([1e-4, -1e-4])) == "saddle"


def test_translated_fixed_points():
    a = 1e6
    pts = dynamics.fixed_points(lambda s: [(s[0]-a)*(s[0]-a-1), s[1]], [(a, 0), (a+1, 0)])
    assert {tuple(p) for p in pts} == {(a, 0), (a+1, 0)}


def test_lens_inside_one_ulp_of_focus():
    f = 0.1
    u = math.nextafter(f, math.inf)
    assert waves.image_distance(f, u) == pytest.approx(f*u/(u-f), rel=1e-12)


def test_lorentz_factor_close_to_c():
    c = constants.c
    v = math.nextafter(c, 0)
    assert relativity.gamma(v) == pytest.approx(c/np.sqrt((c-v)*(c+v)), rel=1e-12)


def test_opposed_relativistic_velocities():
    c = constants.c
    u = math.nextafter(c, 0)
    v = -math.nextafter(u, 0)
    expected = (u+v)*c**2/(c*(c-u) + u*(c+v))
    assert relativity.add_velocities(u, v) == pytest.approx(expected, rel=1e-12)


def test_high_n_oscillator_turning_point():
    n = 800
    x = math.sqrt(2*n + 1)
    with mp.workdps(80):
        expected = mp.hermite(n, x)*mp.exp(-mp.mpf(x)**2/2)/mp.sqrt(2**n*mp.factorial(n)*mp.sqrt(mp.pi))
    assert quantum.harmonic_state(n, x) == pytest.approx(float(expected), rel=1e-9)


def test_high_n_hydrogen_origin():
    assert quantum.hydrogen_radial(200, 0, 0) == pytest.approx(2/200**1.5)


def test_large_m_spherical_harmonic():
    l = 100
    expected = (2*l+1)/(4*np.pi) * (math.comb(2*l,l)/4**l)
    assert abs(quantum.spherical_harmonic(l, l, np.pi/2, 0))**2 == pytest.approx(expected)


def test_coherent_peak_for_large_displacement():
    a = 1e8
    assert abs(quantum.coherent_state(np.sqrt(2)*a, a)) == pytest.approx(np.pi**(-0.25))


def test_tise_constant_callable():
    e, _ = quantum.solve_tise(lambda x: 0.0, np.arange(1., 5.), n_states=1)
    assert e[0] == pytest.approx(1-np.cos(np.pi/5))


def test_long_flight():
    t, _ = mechanics.projectile_trajectory(10, 90, g=0.001, n=2)
    assert t[-1] == pytest.approx(20000)


def test_zero_duration_trajectory():
    _, y = integrators.solve(lambda t, y: -y, [3.], (0, 0), n=3)
    np.testing.assert_equal(y, np.full((3, 1), 3.))


def test_static_gas():
    g = kinetic.gas_box(n=2, dim=2, speed=0, t_max=1, save_every=1)
    assert np.all(g.velocities[-1] == 0) and g.wall_impulse[-1] == 0


def test_zero_wave_speed():
    _, u = waves.wave_1d([0,0,0], [0,1,2], c=0, v0=[0,2,0], t_max=3)
    np.testing.assert_allclose(u[-1], [0,6,0])


def test_impedance_at_dc():
    assert circuits.impedance(0, 3, 1, 1).real == 3


def test_rlc_switch_on_envelope():
    fig = demos.rlc_resonance_demo()
    envelope = fig.axes[1].lines[1]
    t = envelope.get_xdata()[1] / 1000
    bound = envelope.get_ydata()[1] / 1000
    plt.close(fig)
    a, w0 = 200., 1/np.sqrt(0.05*2e-6)
    wd = np.sqrt(w0*w0-a*a)
    current = (np.cos(w0*t)-np.exp(-a*t)*(np.cos(wd*t)-a/wd*np.sin(wd*t)))/20
    assert bound >= abs(current)


def test_animation_real_part_scale():
    fig, update, _ = animations.wavepacket_anim(1)
    update(0)
    x, shown = fig.axes[0].lines[1].get_data()
    plt.close(fig)
    expected = (18*np.pi)**(-0.25)*np.exp(-(x+20)**2/36)*np.cos(1.5*x)
    np.testing.assert_allclose(shown, expected, atol=1e-12)


def test_double_pendulum_aligned_masses():
    with np.errstate(invalid="raise"):
        _, y = mechanics.double_pendulum([0,0,0,0], m1=1e-17, m2=1, t_max=1, n=2)
    np.testing.assert_array_equal(y, 0)


def test_field_on_integer_grid():
    x = np.array([256], dtype=np.int16)
    ex, _ = em.point_charge_field([1], [(0,0)], x, np.zeros_like(x))
    assert ex[0] == pytest.approx(1/256**2)


def test_nearly_null_interval():
    ct = 1e8
    x = math.nextafter(ct, math.inf)
    assert relativity.interval([ct, x, 0, 0]) == pytest.approx((x-ct)*(x+ct))


def test_near_pole_harmonic():
    theta = 1e-9
    assert quantum.spherical_harmonic(1, 1, theta, 0) == pytest.approx(
        -np.sqrt(3/(8*np.pi))*np.sin(theta), rel=1e-8, abs=0)


def test_thick_finite_barrier():
    s = np.exp(-2*356.)
    assert quantum.barrier_transmission(0.5, 1, 356) == pytest.approx(4*s/(1+s)**2, rel=1e-9, abs=0)


def test_underresolved_gaussian_normalisation():
    psi = quantum.gaussian_wavepacket([0,1], x0=0.5, sigma=0.005)
    np.testing.assert_allclose(psi, [2**-0.5]*2)


def test_negative_speed_density():
    assert kinetic.maxwell_boltzmann_speed(-1, 1, dim=2) == 0


def test_maxwell_high_dimension():
    d = 400
    mean = float(mp.sqrt(2) * mp.gamma((d + 1)/2) / mp.gamma(d/2))
    assert kinetic.mean_speed(1, dim=d) == pytest.approx(mean)


def test_gravitational_field_finite():
    g = gravity.field([1e-110], [1e-200], [[0.]])
    assert g[0] == pytest.approx(-constants.G*1e20)


def test_newton_cooling_short_time():
    assert thermal.cooling(1e-17, 0, 300, 1) == pytest.approx(-300*np.expm1(-1e-17), rel=1e-9, abs=0)


def test_logistic_superstable_exponent():
    assert np.isneginf(chaos.lyapunov_logistic(2, x0=0.5, n=2))


def test_winding_underresolved():
    assert complexplane.winding_number(lambda z: z**5, n=8) == 5


def test_constant_winding():
    assert complexplane.winding_number(lambda z: 1) == 0


def test_gram_schmidt_large_vector():
    basis = linalg.gram_schmidt([[1e200, 0]])
    np.testing.assert_allclose(basis @ basis.T, [[1]])


def test_bisect_finite_midpoint():
    root = 1.4e308
    assert numerics.bisect(lambda x: x-root, 1.2e308, 1.6e308) == pytest.approx(root, rel=1e-15)


def test_constant_simpson():
    assert numerics.simpson(lambda x: 3., 0, 2, n=2) == 6


def test_nonquantized_angular_momentum():
    with pytest.raises(ValueError):
        atomic.angular_momentum(0.25)


def test_zero_mode_infinite_well():
    with pytest.raises(ValueError):
        quantum.infinite_well_energy(0)


def test_heat_positive_on_coarse_time_grid():
    _, u = waves.heat_1d([0,1,0], [0,1,2], alpha=1, t_max=10, nt=1)
    assert u[-1, 1] == pytest.approx(np.exp(-20), abs=0, rel=1e-12)


def test_series_circuit_without_inductance():
    with np.errstate(invalid="raise", divide="raise"):
        _, y = circuits.rlc_trajectory(1, 0, 1, V=1, q0=0, i0=1, t_max=1, n=2)
    np.testing.assert_allclose(y[-1], [1-np.exp(-1), np.exp(-1)])


def test_bulk_motion_temperature():
    assert kinetic.kinetic_temperature([[3,4], [3,4]]) == 0


def test_h_alpha_for_protium():
    r_h = constants.Rydberg/(1 + constants.m_e/constants.m_p)
    expected_nm = 1e9/(r_h*(1/4-1/9))
    assert quantum.hydrogen_wavelength_nm(3, 2) == pytest.approx(expected_nm, abs=0.02)


def test_coulomb_field_at_source():
    x = np.array([0.])
    field = em.point_charge_field([1], [(0, 0)], x, x)
    assert np.all(np.isnan(field))


def test_driven_hamiltonian_energy_history():
    q, p, tau = sp.symbols("q p tau")
    energy = hamiltonian.to_numeric_energy(p**2/2 - tau*q, [q], [p], time=tau)
    with pytest.raises(ValueError, match="sample times"):
        energy([1, 3])
    np.testing.assert_allclose(energy([[1, 3], [2, 3]], np.array([0, 1])), [4.5, 2.5])


def test_thermal_ensemble_broadcasting():
    temperatures = np.array([1., 2.])
    density = kinetic.maxwell_boltzmann_speed(1., temperatures, dim=2)
    np.testing.assert_allclose(density, np.exp(-0.5/temperatures) / temperatures)

    velocities = np.array([[[1, 0], [-1, 0]], [[4, 3], [2, 3]]])
    np.testing.assert_allclose(kinetic.kinetic_temperature(velocities, bulk_velocity=[[0, 0], [3, 3]]),
                               [0.5, 0.5])


def test_rare_survivors_after_long_decay():
    n = 10**18
    counts = nuclear.simulate_decay(n, 1, [0, 40], trials=1000, seed=3)
    expected = n * np.exp(-40)
    assert counts[:, -1].mean() == pytest.approx(expected, abs=0.5)
