# Changelog

## 1.1.0

- Added fixed-string harmonics, fringe spacing, photoelectric energies and thresholds, capacitor energy, and reaction energy from total nuclear binding energies.
- Added crossed-field selector speed, gyroradius, rod braking time flux linkage, circular orbit speed and period, de Broglie wavelength, and the Lorenz Hopf threshold.
- Added unweighted straight-line fits with coefficient standard errors and an optional fixed zero intercept.
- Documented the 0.3 compatibility interfaces scheduled for removal in 2.0.0.

Hard-sphere collisions now occur at contact, including repeated wall impacts between samples. The double-slit screen integrates every solver step independently of saved frames. Passive RC trajectories resolve small charges, and the zero-inductance series circuit uses the RC equations.

Hydrogen level energies and vacuum wavelengths now default to the proton reduced mass. Pass `nuclear_mass=np.inf` for the fixed-nucleus convention. The atomic fine-structure functions retain their documented fixed-nucleus model. `kinetic_temperature` subtracts the ensemble bulk velocity by default. Pass `bulk_velocity=0` for velocities already in the gas rest frame.

Point-charge fields and potentials are infinite or undefined at a charge's own position instead of zero, and several functions now reject inputs outside their model (for example an angular momentum $j$ that is not a multiple of 1/2) with a clear error. Because defaults and returned values change, this is a minor release.

## 1.0.1

Lessons 1, 2, 3, 6 and 11, the demos and the figure-eight animation now use the 1.0 trajectory functions, so learners no longer see deprecation warnings. Lessons 1–11 upgrade an older installation, as lessons 12–17 already did. The test suite fails if repository code calls a deprecated name.

`binding_energy_per_nucleon` accepts integer arrays, so a whole binding-energy curve takes one call. The energy drift demo is now `energy-drift`, matching the other demo names; `qplay run energy_drift` still works. The `refraction` error message now states the allowed angle range. Python 3.10 is tested with current dependencies as well as the oldest supported ones.

## 1.0.0 release series

Six new lessons cover momentum, gravity, induction, optics, thermal transfer and binding energy. The explorer adds rotating-coil and diffraction-grating experiments. The energy drift demo compares Euler, RK4 and velocity Verlet on one oscillator.

Public modules declare their supported names in `__all__`. Typed trajectory functions return time and a state matrix. Older unpacking conventions remain available through deprecated wrappers during 1.x.

| Earlier call | Preferred call | State columns |
|---|---|---|
| `integrators.euler` | `integrators.euler_trajectory` | solution components |
| `integrators.rk4` | `integrators.rk4_trajectory` | solution components |
| `integrators.velocity_verlet` | `integrators.verlet_trajectory` | positions then velocities |
| `mechanics.pendulum` | `mechanics.pendulum_trajectory` | angle and angular velocity |
| `mechanics.harmonic_oscillator` | `mechanics.oscillator_trajectory` | displacement and velocity |
| `mechanics.projectile` | `mechanics.projectile_trajectory` | x, y, vx, vy |
| `mechanics.nbody` | `mechanics.nbody_trajectory` | flattened positions followed by flattened velocities in body order |
| `em.charged_particle` | `em.particle_trajectory` | x, y, z, vx, vy, vz |
| `circuits.rc_circuit` | `circuits.rc_trajectory` | charge and current |
| `circuits.rlc_series` | `circuits.rlc_trajectory` | charge and current |

## 0.3.1

Improved the accuracy of decay-chain populations with nearly equal rates, preserved complex initial states in adaptive integration, corrected DC and Nyquist amplitudes, and cross-checked supplied starting vectors in power iteration. Releases now smoke-test the built wheel with a lesson.

## 0.3.0

Published the Python package, CLI, simulation gallery and notebook course.
