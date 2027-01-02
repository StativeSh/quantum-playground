"""Behavioural tests for the interactive explorer (site_src/explorer/) in a real browser.

They move sliders, read the numbers the page shows, and check them against the Python package
or an analytic result; they also let the animations run and check what they converge to.
Needs Playwright with Chromium (`pip install -e ".[browser]"`, then
`python -m playwright install chromium`). Skipped when that is missing, unless the environment
variable QPLAY_REQUIRE_BROWSER is set (CI sets it, so a broken browser fails the build).
"""
import math
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import numpy as np
import pytest

from qplay import mechanics, quantum, statmech

pytestmark = pytest.mark.slow
REQUIRE = bool(os.environ.get("QPLAY_REQUIRE_BROWSER"))
PAGE = None  # assigned the loopback server URL for the duration of this module

if REQUIRE:
    from playwright.sync_api import sync_playwright
else:
    sync_playwright = pytest.importorskip("playwright.sync_api").sync_playwright


@pytest.fixture(scope="module", autouse=True)
def explorer_server():
    global PAGE
    directory = Path(__file__).resolve().parents[1] / "site_src" / "explorer"
    handler = partial(SimpleHTTPRequestHandler, directory=directory)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        PAGE = f"http://127.0.0.1:{server.server_port}/"
        thread = Thread(target=server.serve_forever)
        thread.start()
        try:
            yield
        finally:
            server.shutdown()
            thread.join()
            PAGE = None


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        try:
            b = p.chromium.launch(executable_path=os.getenv("QPLAY_CHROMIUM"))
        except Exception as err:                       # browser binary missing
            if REQUIRE:
                raise
            pytest.skip(f"Chromium not available: {err}")
        yield b
        b.close()


def open_page(browser, width=1200, height=900, **context_options):
    context = browser.new_context(viewport={"width": width, "height": height}, **context_options)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.route(re.compile(r"^https?://"), lambda route: (
        route.continue_() if route.request.url.startswith(PAGE) else route.abort()))
    page.goto(PAGE)
    page.all_errors = errors
    return page


@pytest.fixture
def page(browser):
    page = open_page(browser)
    yield page
    assert [e for e in page.all_errors if "Failed to load resource" not in e] == []
    page.context.close()


def set_slider(page, element_id, value):
    page.evaluate("([id, v]) => { const el = document.getElementById(id); el.value = v;"
                  " el.dispatchEvent(new Event('input')); }", [element_id, str(value)])
    actual = float(page.eval_on_selector(f"#{element_id}", "el => el.value"))
    assert actual == pytest.approx(value), f"{element_id} snapped to {actual}; pick a value on its step"


def text(page, element_id):
    return page.text_content(f"#{element_id}").strip()


def number(page, element_id):
    match = re.search(r"[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?", text(page, element_id))
    assert match, f"no number in #{element_id}: {text(page, element_id)!r}"
    return float(match.group())


def wait_until(page, js_condition, timeout=20_000):
    page.wait_for_function(js_condition, timeout=timeout)


def canvas_ink(page, element_id):
    """Fraction of the canvas's pixels that are not transparent (0 for a blank canvas)."""
    return page.evaluate("""id => { const c = document.getElementById(id);
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return n / (c.width * c.height); }""", element_id)


# ---- loading and layout ---------------------------------------------------------------

def test_page_loads_with_every_experiment_drawn(page):
    for h in ("pend-h", "tun-h", "slit-h", "orb-h", "lor-h", "ising-h"):
        assert page.is_visible(f"#{h}")
    for cv in ("pend-curve", "tun-psi", "tun-curve", "slit-curve", "orb-curve", "lor-curve", "ising-curve"):
        assert canvas_ink(page, cv) > 0.005, f"{cv} looks blank"


def test_phone_layout_has_no_horizontal_scroll_and_no_errors(browser):
    page = open_page(browser, width=390, height=800, color_scheme="dark")
    try:
        assert page.evaluate("document.documentElement.scrollWidth") <= 390
        assert [e for e in page.all_errors if "Failed to load resource" not in e] == []
    finally:
        page.context.close()


def test_reduced_motion_starts_paused(browser):
    page = open_page(browser, reduced_motion="reduce")
    try:
        for btn in ("pend-play", "orb-play", "lor-play", "ising-play"):
            assert text(page, btn) == "Play"
            assert page.get_attribute(f"#{btn}", "aria-pressed") == "false"
        page.wait_for_timeout(800)
        assert number(page, "lor-t") == 0.0
        page.click("#lor-play")                      # and the button starts it
        wait_until(page, "+document.getElementById('lor-t').textContent > 0.2")
    finally:
        page.context.close()


# ---- pendulum ---------------------------------------------------------------------------

@pytest.mark.parametrize("degrees,length", [(5, 1.0), (10, 1.0), (60, 1.0), (10, 1.5), (90, 1.0), (170, 0.5)])
def test_pendulum_period_matches_python(page, degrees, length):
    set_slider(page, "pend-amp", degrees)
    set_slider(page, "pend-len", length)
    T = mechanics.pendulum_period(math.radians(degrees), 9.81, length)
    T0 = 2 * math.pi * math.sqrt(length / 9.81)
    assert number(page, "pend-T") == pytest.approx(T, abs=6e-4)
    assert number(page, "pend-T0") == pytest.approx(T0, abs=6e-4)
    assert number(page, "pend-ratio") == pytest.approx(T / T0, abs=6e-4)


def test_pendulum_animation_runs_and_pauses(page):
    t_text = lambda: page.evaluate("document.getElementById('pend-play').textContent")
    assert t_text() == "Pause"
    page.click("#pend-play")
    assert t_text() == "Play" and page.get_attribute("#pend-play", "aria-pressed") == "false"


# ---- tunnelling -------------------------------------------------------------------------

@pytest.mark.parametrize("E,V0,a", [(1.2, 2.0, 1.0), (0.3, 4.0, 2.0), (3.0, 2.0, 1.5), (5.0, 1.0, 0.5)])
def test_tunnelling_transmission_matches_exact_formula(page, E, V0, a):
    set_slider(page, "tun-E", E)
    set_slider(page, "tun-V", V0)
    set_slider(page, "tun-a", a)
    T = quantum.barrier_transmission(E, V0, a)
    shown = number(page, "tun-T")
    if T < 1e-3:
        assert shown == pytest.approx(T, rel=0.01)            # shown in scientific notation
    else:
        assert shown == pytest.approx(T, abs=6e-4)
        assert number(page, "tun-R") == pytest.approx(1 - T, abs=6e-4)
    assert number(page, "tun-lam") == pytest.approx(2 * math.pi / math.sqrt(2 * E), abs=6e-3)
    assert ("tunnelling" in text(page, "tun-regime")) == (E < V0)


# ---- double slit ------------------------------------------------------------------------

def test_double_slit_saved_measurement(page):
    assert page.is_disabled("#slit-save")
    page.click("#slit-mark")
    page.click("#slit-mark")
    first = number(page, "slit-measured")
    assert first == pytest.approx(2.128, rel=0.02)
    page.click("#slit-save")
    reference = text(page, "slit-reference")

    set_slider(page, "slit-d", 0.50)
    assert text(page, "slit-reference") == reference
    assert page.is_disabled("#slit-save")
    assert text(page, "slit-comparison") == ""
    page.click("#slit-mark")
    page.click("#slit-mark")
    ratio = number(page, "slit-measured") / first
    assert ratio == pytest.approx(0.5, abs=0.01)
    assert number(page, "slit-comparison") == pytest.approx(ratio, abs=0.001)
    assert "prediction 0.500" in text(page, "slit-comparison")
    page.click("#slit-save")
    assert text(page, "slit-reference") != reference
    assert number(page, "slit-comparison") == 1


# (532, 0.40, 0.08) has d/w = 5 exactly: the 5th-order fringe sits on the envelope zero and must not count.
@pytest.mark.parametrize("lam_nm,d_mm,w_mm,L", [(600, 0.30, 0.05, 2.0), (450, 0.80, 0.03, 1.0), (700, 0.12, 0.08, 3.0), (532, 0.40, 0.08, 1.0)])
def test_double_slit_readouts(page, lam_nm, d_mm, w_mm, L):
    set_slider(page, "slit-lam", lam_nm)
    set_slider(page, "slit-d", d_mm)
    set_slider(page, "slit-w", w_mm)
    set_slider(page, "slit-L", L)
    lam, d, w = lam_nm * 1e-9, d_mm * 1e-3, w_mm * 1e-3
    assert number(page, "slit-dy") == pytest.approx(lam * L / d * 1e3, abs=6e-3)
    assert number(page, "slit-env") == pytest.approx(lam * L / w * 1e3, abs=0.06)
    # bright fringes strictly inside the central envelope: |m| lambda/d < lambda/w
    expected = sum(1 for m in range(-1000, 1001) if abs(m) / d < (1 - 1e-12) / w)
    assert number(page, "slit-n") == expected


# ---- Kepler orbits ----------------------------------------------------------------------

@pytest.mark.parametrize("v", [0.8, 1.0, 1.2])
@pytest.mark.usefixtures("visible_orbit")
def test_orbit_elements_and_measured_period(page, v):
    set_slider(page, "orb-v", v)
    a = 1 / (2 - v**2)                        # from the energy v^2/2 - 1 = -1/(2a), GM = r0 = 1
    T = 2 * math.pi * a**1.5
    assert number(page, "orb-e") == pytest.approx(abs(v**2 - 1), abs=6e-4)
    assert number(page, "orb-a") == pytest.approx(a, abs=6e-4)
    assert number(page, "orb-T") == pytest.approx(T, abs=6e-3)
    wait_until(page, "!/waiting/.test(document.getElementById('orb-Tm').textContent)", timeout=30_000)
    assert number(page, "orb-Tm") == pytest.approx(T, rel=0.005)     # simulated in the browser


@pytest.mark.usefixtures("visible_orbit")
def test_orbit_escape_at_and_above_root_two(page):
    set_slider(page, "orb-v", 1.45)
    assert "escapes" in text(page, "orb-a")
    assert number(page, "orb-e") == pytest.approx(1.45**2 - 1, abs=6e-4)
    page.wait_for_timeout(1500)
    assert "waiting" in text(page, "orb-Tm")                          # it never comes back


# ---- Lorenz -----------------------------------------------------------------------------

def test_lorenz_chaos_threshold_readout(page):
    for rho, sigma, beta in [(28, 10, 2.67), (20, 14, 1.5)]:
        set_slider(page, "lor-rho", rho)
        set_slider(page, "lor-sigma", sigma)
        set_slider(page, "lor-beta", beta)
        rho_h = sigma * (sigma + beta + 3) / (sigma - beta - 1)
        assert number(page, "lor-rhoH") == pytest.approx(rho_h, abs=6e-3)
        assert ("chaotic" in text(page, "lor-regime")) == (rho > rho_h)


@pytest.mark.usefixtures("visible_lorenz")
def test_lorenz_separation_grows_when_chaotic_and_shrinks_when_stable(page):
    set_slider(page, "lor-rho", 28)
    wait_until(page, "+document.getElementById('lor-t').textContent >= 8", timeout=40_000)
    chaotic = number(page, "lor-sep")
    set_slider(page, "lor-rho", 15)                                   # below rho_H: a stable fixed point
    assert "fixed point" in text(page, "lor-regime")
    wait_until(page, "+document.getElementById('lor-t').textContent >= 8", timeout=40_000)
    stable = number(page, "lor-sep")
    assert chaotic > 1e-6           # grew by > 100x from 1e-8 (Lyapunov exponent ~0.9)
    assert stable < 1e-8            # shrank


# ---- Ising ------------------------------------------------------------------------------

def test_ising_readouts(page):
    set_slider(page, "ising-T", 2.0)
    assert number(page, "ising-ratio") == pytest.approx(2.0 / statmech.T_CRITICAL, abs=6e-4)
    assert number(page, "ising-exact") == pytest.approx(statmech.onsager_magnetization(2.0), abs=6e-4)
    set_slider(page, "ising-T", 3.0)
    assert number(page, "ising-exact") == 0.0


def test_ising_magnetisation_approaches_onsager(page):
    set_slider(page, "ising-T", 1.8)
    page.click("#ising-cold")
    page.wait_for_timeout(4000)
    exact = float(statmech.onsager_magnetization(1.8))
    assert number(page, "ising-m") == pytest.approx(exact, abs=0.03)

    set_slider(page, "ising-T", 3.5)
    page.click("#ising-hot")
    page.wait_for_timeout(4000)
    assert number(page, "ising-m") < 0.1
    lattice = page.evaluate("""() => { const c = document.getElementById('ising-lattice');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let up = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === d[0] && d[i+1] === d[1] && d[i+2] === d[2]) up++;
        return up / (c.width * c.height); }""")
    assert 0.3 < lattice < 0.7                                    # a disordered mix of both colours


def test_ising_stripe_can_escape_in_explorer(browser):
    page = open_page(browser, reduced_motion="reduce")
    try:
        initial = page.evaluate("""() => {
            const lattice = document.getElementById('ising-lattice');
            const hot = document.getElementById('ising-hot');
            const originalRandom = Math.random;
            let i = 0;
            Math.random = () => Math.floor(i++ / lattice.width) % 2 ? 0.75 : 0.25;
            hot.click();
            Math.random = originalRandom;
            return lattice.toDataURL();
        }""")
        page.click("#ising-play")
        wait_until(page, "document.getElementById('ising-m').textContent !== '–'")
        # Alternating rows give zero flip energies and should be able to leave
        # the two-state orbit of a checkerboard update that accepts every tie.
        wait_until(page, f"document.getElementById('ising-lattice').toDataURL() !== {initial!r}",
                   timeout=1500)
    finally:
        page.context.close()


def test_python_and_page_use_the_same_critical_temperature():
    assert statmech.T_CRITICAL == pytest.approx(2 / np.log(1 + np.sqrt(2)))


@pytest.mark.parametrize("angle", [0, 90, 210])
def test_rotating_coil(page, angle):
    from qplay import em
    set_slider(page, "coil-angle", angle)
    expected = em.coil_emf(100, 0.2, 0.01, 10, math.radians(angle)/10)
    assert number(page, "coil-emf") == pytest.approx(expected, abs=.001)
    assert number(page, "coil-flux") == pytest.approx(.2*math.cos(math.radians(angle)), abs=.001)


@pytest.mark.parametrize("density", [400, 800, 1500])
def test_grating_orders(page, density):
    from qplay import waves
    set_slider(page, "grating-density", density)
    angles = [waves.grating_angle(m, 500e-9, 1e-3/density) for m in range(-10, 11)]
    assert number(page, "grating-count") == sum(a is not None for a in angles)
    assert number(page, "grating-angle") == pytest.approx(math.degrees(angles[11]), abs=.006)


def test_every_experiment_at_phone_width(browser):
    page = open_page(browser, width=375, height=800, reduced_motion="reduce", color_scheme="dark")
    try:
        sections = page.locator(".experiment").all()
        links = page.locator(".experiment-index a")
        anchors = links.evaluate_all("links => links.map(a => a.hash.slice(1))")
        assert sections and set(anchors) == {section.get_attribute("id") for section in sections}
        for section in sections:
            anchor = section.get_attribute("id")
            page.locator(f'.experiment-index a[href="#{anchor}"]').first.click()
            assert page.url.endswith(f"#{anchor}")
            assert section.get_by_role("heading").is_visible()
            assert page.evaluate("document.documentElement.scrollWidth") <= 375
            canvases = section.locator("canvas").all()
            assert canvases
            for canvas in canvases:
                assert canvas_ink(page, canvas.get_attribute("id")) > 0
            for button in section.locator("button[aria-pressed]").all():
                assert button.get_attribute("aria-pressed") == "false"
                assert button.inner_text() == "Play"
        assert page.all_errors == []
    finally:
        page.context.close()


def test_frame_time_with_all_simulations_visible(page):
    # Show all experiments so IntersectionObserver enables every playing simulation.
    height = page.evaluate("document.documentElement.scrollHeight")
    page.set_viewport_size({"width": 1200, "height": height})
    buttons = page.locator(".experiment button[aria-pressed]").all()
    assert buttons and all(b.get_attribute("aria-pressed") == "true" for b in buttons)
    intervals = page.evaluate("""() => new Promise(resolve => {
        const samples = [];
        let previous;
        function frame(now) {
            if (previous !== undefined) samples.push(now - previous);
            previous = now;
            if (samples.length === 40) resolve(samples);
            else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    })""")
    assert np.percentile(intervals, 90) < 100  # allow occasional slow frames on CI
    assert number(page, "lor-t") > 0


def test_offscreen_simulation_suspends_and_resumes(page):
    clock = page.locator("#lor-t")
    wait_until(page, "document.getElementById('lor-t').textContent === '0.0'")
    clock.scroll_into_view_if_needed()
    wait_until(page, "+document.getElementById('lor-t').textContent > 0.2")
    page.locator("h1").scroll_into_view_if_needed()
    page.wait_for_timeout(150)  # allow the intersection callback to run
    paused = clock.inner_text()
    page.wait_for_timeout(350)
    assert clock.inner_text() == paused
    clock.scroll_into_view_if_needed()
    page.wait_for_function("t => +document.getElementById('lor-t').textContent > t", arg=float(paused))


def test_fit_line_and_seeded_sampling(page):
    result = page.evaluate("""async () => {
        const {fitLine, seededRandom} = await import("./core.js");
        const a = seededRandom(42), b = seededRandom(42), c = seededRandom(43);
        const sample = generator => Array.from({length: 16}, generator);
        return [fitLine([-1, 0, 1], [1, 0, 5]), sample(a), sample(b), sample(c)];
    }""")
    fit, first, repeat, different = result
    # y = 2x + 2 with residuals [1, -2, 1]; one residual degree of freedom.
    assert fit == pytest.approx(dict(gradient=2, intercept=2, gradientSE=math.sqrt(3), interceptSE=math.sqrt(2)))
    assert first == repeat and first != different
    assert all(0 <= value < 1 for value in first)


def test_shared_experiment_widgets(page):
    page.evaluate("""async () => {
        const {slider, readout, measureTable, guided, plot} = await import("./core.js");
        const control = slider({id: "distance", label: "Distance", min: 0, max: 5,
                                step: 0.5, value: 1, unit: "m", format: v => v.toFixed(1)});
        const value = readout({id: "area", label: "Area", format: v => v + " m²"});
        control.input.addEventListener("input", () => value.set(control.input.valueAsNumber ** 2));
        const table = measureTable({columns: ["x", "y"]});
        table.addRow([1, 2]);
        const box = guided({question: "Predict the area", steps: ["Square the distance"]});
        const canvas = document.createElement("canvas");
        canvas.id = "widget-plot";
        document.body.append(control.element, value.element, table.element, box, canvas);
        plot(canvas, {xLabel: "x", yLabel: "y", series: [{points: [[0, 0], [1, 2]]}]});
    }""")
    set_slider(page, "distance", 2.5)
    assert page.locator("output[for=distance]").inner_text() == "2.5 m"
    assert text(page, "area") == "6.25 m²"
    assert page.get_by_role("cell").all_text_contents() == ["1", "2"]
    step = page.get_by_text("Square the distance")
    assert not step.is_visible()
    page.get_by_text("Predict the area").click()
    assert step.is_visible()
    assert canvas_ink(page, "widget-plot") > 0


@pytest.fixture
def visible_orbit(page):
    page.locator("#kepler").scroll_into_view_if_needed()


@pytest.fixture
def visible_lorenz(page):
    page.locator("#lorenz").scroll_into_view_if_needed()


def test_offscreen_input_updates_without_scrolling(page):
    before = page.evaluate("window.scrollY")
    set_slider(page, "lor-rho", 15)
    assert "fixed point" in text(page, "lor-regime")
    assert page.evaluate("window.scrollY") == before
    page.wait_for_timeout(200)
    assert number(page, "lor-t") == 0


# ---- projectile launcher ---------------------------------------------------------------

@pytest.mark.parametrize("speed,angle,height", [(15, 30, 0), (30, 45, 0), (20, 65, 4)])
def test_projectile_vacuum(page, speed, angle, height):
    set_slider(page, "projectile-speed", speed)
    set_slider(page, "projectile-angle", angle)
    set_slider(page, "projectile-height", height)
    times, state = mechanics.projectile_trajectory(speed, angle, h0=height)
    assert number(page, "projectile-range") == pytest.approx(state[-1, 0], abs=0.006)
    assert number(page, "projectile-flight") == pytest.approx(times[-1], abs=0.006)


@pytest.mark.parametrize("speed,angle,height", [(10, 15, 5), (30, 45, 0), (40, 80, 10)])
def test_projectile_with_drag(page, speed, angle, height):
    page.check("#projectile-drag")
    set_slider(page, "projectile-speed", speed)
    set_slider(page, "projectile-angle", angle)
    set_slider(page, "projectile-height", height)
    times, state = mechanics.projectile_trajectory(speed, angle, drag=0.02, h0=height, n=1001)
    assert number(page, "projectile-range") == pytest.approx(state[-1, 0], abs=0.006)
    assert number(page, "projectile-flight") == pytest.approx(times[-1], abs=0.006)
    assert number(page, "projectile-peak") == pytest.approx(state[:, 1].max(), abs=0.006)


@pytest.mark.parametrize("frequency,work", [(500, 2.28), (900, 2.28), (1500, 5.6)])
def test_photoelectric_threshold_and_energy(page, frequency, work):
    from scipy.constants import elementary_charge, h
    page.select_option("#photoelectric-metal", str(work))
    set_slider(page, "photoelectric-frequency", frequency)
    energy_ev = max(0, h * frequency * 1e12 / elementary_charge - work)
    assert number(page, "photoelectric-threshold") == pytest.approx(work * elementary_charge / h / 1e12, abs=0.006)
    assert number(page, "photoelectric-energy") == pytest.approx(energy_ev, abs=0.0006)
    assert number(page, "photoelectric-cutoff") == pytest.approx(energy_ev, abs=0.0006)


@pytest.mark.parametrize("frequency,intensity,voltage", [(400, 5, 0), (800, 2, 0), (800, 4, 0.5), (800, 4, 2)])
def test_photoelectric_collector_current(page, frequency, intensity, voltage):
    from scipy.constants import elementary_charge, h
    set_slider(page, "photoelectric-frequency", frequency)
    set_slider(page, "photoelectric-intensity", intensity)
    set_slider(page, "photoelectric-voltage", voltage)
    photon = h * frequency * 1e12
    available = photon - 2.1 * elementary_charge  # caesium
    fraction = max(0, 1 - elementary_charge * voltage / available) if available > 0 else 0
    expected = intensity * 1e-4 / photon * elementary_charge * fraction
    assert number(page, "photoelectric-current") == pytest.approx(expected * 1e6, abs=0.0006)


def prepare_decay(page, initial, probability):
    button = page.locator("#decay-play")
    if button.get_attribute("aria-pressed") == "true":
        button.click()
    set_slider(page, "decay-initial", initial)
    set_slider(page, "decay-probability", probability)


@pytest.mark.parametrize("initial,probability,steps", [(200, 0.1, 5), (600, 0.25, 3), (1000, 0.5, 2)])
def test_decay_sample_and_expected_count(page, initial, probability, steps):
    from qplay import nuclear
    prepare_decay(page, initial, probability)
    for _ in range(steps):
        page.click("#decay-step")
    expected = nuclear.remaining(initial, -math.log1p(-probability), steps)
    sigma = math.sqrt(expected * (1 - expected / initial))  # binomial survivors
    assert number(page, "decay-expected") == pytest.approx(expected, abs=0.006)
    assert number(page, "decay-count") == pytest.approx(expected, abs=4*sigma)
    assert number(page, "decay-time") == steps


@pytest.mark.parametrize("initial,probability", [(500, 0.15), (800, 0.3), (1000, 0.5)])
def test_decay_measured_half_life(page, initial, probability):
    from qplay import nuclear
    prepare_decay(page, initial, probability)
    decay_const = -math.log1p(-probability)
    half = nuclear.half_life(decay_const)
    for _ in range(math.ceil(half) + 3):
        page.click("#decay-step")
    assert number(page, "decay-half") == pytest.approx(half, abs=0.0006)
    # Propagate the binomial count uncertainty at N0/2 through dN/dt = -lambda*N.
    assert number(page, "decay-observed") == pytest.approx(half, abs=4 / (decay_const * math.sqrt(initial)) + 0.1)


@pytest.mark.parametrize("r_kohm,c_uf,supply,t", [(2, 50, 4, 0), (5, 100, 6, 0.5), (10, 200, 12, 3)])
def test_rc_charge(page, r_kohm, c_uf, supply, t):
    from qplay import circuits
    set_slider(page, "rc-resistance", r_kohm)
    set_slider(page, "rc-capacitance", c_uf)
    set_slider(page, "rc-supply", supply)
    set_slider(page, "rc-time", t)
    r, c = r_kohm * 1000, c_uf * 1e-6
    voltage = circuits.rc_charge(t, supply, r, c)
    assert number(page, "rc-voltage") == pytest.approx(voltage, abs=0.0006)
    assert number(page, "rc-current") == pytest.approx((supply-voltage)/r_kohm, abs=0.0006)
    assert number(page, "rc-tau") == pytest.approx(r*c, abs=0.0006)


@pytest.mark.parametrize("r_kohm,c_uf,supply,t", [(1, 20, 3, 0), (4, 50, 8, 0.2), (20, 200, 12, 5)])
def test_rc_discharge(page, r_kohm, c_uf, supply, t):
    from qplay import circuits
    page.select_option("#rc-mode", "discharge")
    set_slider(page, "rc-resistance", r_kohm)
    set_slider(page, "rc-capacitance", c_uf)
    set_slider(page, "rc-supply", supply)
    set_slider(page, "rc-time", t)
    voltage = circuits.rc_discharge(t, supply, r_kohm*1000, c_uf*1e-6)
    assert number(page, "rc-voltage") == pytest.approx(voltage, abs=0.0006)
    assert number(page, "rc-current") == pytest.approx(-voltage/r_kohm, abs=0.0006)
    assert number(page, "rc-energy") == pytest.approx(0.5*c_uf*1e-3*supply**2, abs=0.0006)


def configure_carts(page, m1, m2, u1, u2, restitution):
    for key, value in [("mass1", m1), ("mass2", m2), ("u1", u1), ("u2", u2), ("restitution", restitution)]:
        set_slider(page, f"collisions-{key}", value)
    return mechanics.collision(m1, m2, u1, u2, normal=(1,), restitution=restitution)


@pytest.mark.parametrize("m1,m2,u1,u2,e", [(1, 1, 2, 0, 1), (2, 3, 1, -2, 0), (1, 3, -2, 2, 0.5)])
def test_cart_velocities(page, m1, m2, u1, u2, e):
    v1, v2 = configure_carts(page, m1, m2, u1, u2, e)
    assert number(page, "collisions-v1") == pytest.approx(v1.item(), abs=0.0006)
    assert number(page, "collisions-v2") == pytest.approx(v2.item(), abs=0.0006)


@pytest.mark.parametrize("m1,m2,u1,u2,e", [(1, 2, 3, -1, 1), (2, 0.5, 1, -2, 0.4), (3, 2, 2, 0, 0)])
def test_cart_momentum_and_energy(page, m1, m2, u1, u2, e):
    v1, v2 = configure_carts(page, m1, m2, u1, u2, e)
    momentum = m1*u1 + m2*u2
    for key in ("p-before", "p-after"):
        assert number(page, f"collisions-{key}") == pytest.approx(momentum, abs=0.0006)
    assert number(page, "collisions-k-before") == pytest.approx((m1*u1**2 + m2*u2**2)/2, abs=0.0006)
    final = (m1*v1.item()**2 + m2*v2.item()**2)/2
    assert number(page, "collisions-k-after") == pytest.approx(final, abs=0.0006)


@pytest.mark.parametrize("probe,start,mass,power", [(1, 240, 1, 100), (50, 263, 0.5, 500), (99, 270, 2, 1000)])
def test_heating_temperature_across_phases(page, probe, start, mass, power):
    from qplay import thermal
    set_slider(page, "heating-probe", probe)
    set_slider(page, "heating-start", start)
    set_slider(page, "heating-mass", mass)
    set_slider(page, "heating-power", power)
    total_heat = mass * (2100*(273.15-start) + 334000 + 4200*20)
    supplied = total_heat * probe / 100
    assert number(page, "heating-time") == pytest.approx(supplied/power, abs=0.0006)
    assert number(page, "heating-heat") == pytest.approx(supplied/1000, abs=0.0006)
    assert number(page, "heating-temperature") == pytest.approx(
        thermal.heating_curve(supplied, mass, start, 273.15, 2100, 334000, 4200), abs=0.006)


@pytest.mark.parametrize("material,mass,power,melting,latent", [
    ("water", 0.5, 250, 273.15, 334000), ("water", 1, 500, 273.15, 334000),
    ("gallium", 0.8, 400, 302.91, 80100)])
def test_heating_melting_plateau(page, material, mass, power, melting, latent):
    page.select_option("#heating-material", material)
    set_slider(page, "heating-mass", mass)
    set_slider(page, "heating-power", power)
    assert number(page, "heating-duration") == pytest.approx(mass*latent/power, abs=0.006)
    for probe in (35, 65):
        set_slider(page, "heating-probe", probe)
        assert number(page, "heating-temperature") == pytest.approx(melting, abs=0.006)


@pytest.mark.parametrize("tension,length,density", [(4, 1, 10), (16, 0.8, 5), (64, 2, 20)])
def test_string_fundamental(page, tension, length, density):
    set_slider(page, "strings-tension", tension)
    set_slider(page, "strings-length", length)
    set_slider(page, "strings-density", density)
    expected = math.sqrt(tension/(density*1e-3))/(2*length)
    assert number(page, "strings-fundamental") == pytest.approx(expected, abs=0.0006)


@pytest.mark.parametrize("frequency,n", [(20, 1), (60, 3), (100, 5), (73, None)])
def test_string_modes_and_nodes(page, frequency, n):
    set_slider(page, "strings-tension", 16)
    set_slider(page, "strings-density", 10)
    set_slider(page, "strings-length", 1)
    set_slider(page, "strings-drive", frequency)
    if n is None:
        assert text(page, "strings-mode") == "Between modes"
    else:
        assert number(page, "strings-mode") == n
        assert number(page, "strings-nodes") == n+1


@pytest.mark.parametrize("q,x,y,px,py", [(2, -0.5, 0, 0, 0), (-3, 0.2, 0.5, -0.5, 0.1),
                                        (4, -0.2, -0.7, 0.5, 0.6)])
def test_electric_field_vector(page, q, x, y, px, py):
    from scipy.constants import epsilon_0
    from qplay import em
    for key, val in [("count", 1), ("q0", q), ("x0", x), ("y0", y), ("px", px), ("py", py)]:
        set_slider(page, "efield-"+key, val)
    field = em.point_charge_field([q*1e-9], [(x, y)], px, py, k=1/(4*math.pi*epsilon_0))
    for key, value in zip(("ex", "ey"), field):
        assert number(page, "efield-"+key) == pytest.approx(value, abs=0.0006)


@pytest.mark.parametrize("n,x,y", [(2, 0, 0), (3, 0.3, -0.2), (4, 0.2, 0.4)])
def test_electric_potential_superposition(page, n, x, y):
    from scipy.constants import epsilon_0
    from qplay import em
    set_slider(page, "efield-count", n)
    set_slider(page, "efield-px", x)
    set_slider(page, "efield-py", y)
    positions = [(-0.5, 0), (0.5, 0), (0, 0.5), (0, -0.5)]
    v = em.point_charge_potential([1e-9, -1e-9, 1e-9, -1e-9][:n], positions[:n], x, y,
                                  k=1/(4*math.pi*epsilon_0))
    assert number(page, "efield-v") == pytest.approx(v, abs=0.0006)


@pytest.mark.parametrize("device", ["mouse", "touch"])
def test_drag_charge(page, device):
    canvas = page.locator("#efield-plot")
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    y = box["y"] + box["height"]/2
    x, end = (box["x"] + box["width"]*f for f in (0.25, 0.35))
    if device == "mouse":
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(end, y)
        page.mouse.up()
    else:
        session = page.context.new_cdp_session(page)
        for action, points in [("touchStart", [{"x": x, "y": y}]), ("touchMove", [{"x": end, "y": y}]),
                               ("touchEnd", [])]:
            session.send("Input.dispatchTouchEvent", {"type": action, "touchPoints": points})
        session.detach()
    assert float(page.locator("#efield-x0").input_value()) == pytest.approx(-0.3)


@pytest.mark.parametrize("electric,magnetic,speed", [(10, 0.5, 20), (6, 0.2, 30), (5, 0.5, 8)])
def test_crossed_field_selector(page, electric, magnetic, speed):
    set_slider(page, "spectrometer-electric", electric)
    set_slider(page, "spectrometer-magnetic", magnetic)
    set_slider(page, "spectrometer-speed", speed)
    assert number(page, "spectrometer-selected") == pytest.approx(electric/magnetic)
    assert ("Blocked" in text(page, "spectrometer-landing")) == (not math.isclose(speed, electric/magnetic))


@pytest.mark.parametrize("mass,charge,b", [(12, 1, 0.5), (20, 2, 0.2), (24, 1, 1)])
def test_spectrometer_trajectory(page, mass, charge, b):
    from scipy.constants import atomic_mass, elementary_charge
    from qplay import em
    v = 10000/b
    for key, value in [("mass", mass), ("charge", charge), ("magnetic", b), ("speed", v/1000)]:
        set_slider(page, "spectrometer-"+key, value)
    m, q = mass*atomic_mass, charge*elementary_charge
    _, path = em.particle_trajectory(q, m, [0, 0, 0], [0, 0, b], [0, 0, 0], [v, 0, 0], math.pi*m/(q*b))
    assert number(page, "spectrometer-radius") == pytest.approx(1000*m*v/(q*b), abs=0.0006)
    assert number(page, "spectrometer-landing") == pytest.approx(1000*path[-1, 1], abs=0.0006)


@pytest.mark.parametrize("beta", [0, 0.6, 0.866, 0.99])
def test_light_clock_ticks(page, beta):
    from qplay import relativity
    set_slider(page, "lightclock-beta", beta)
    assert number(page, "lightclock-gamma") == pytest.approx(relativity.gamma(beta, c=1), abs=0.00006)
    assert number(page, "lightclock-time") == pytest.approx(relativity.time_dilation(1, beta, c=1), abs=0.00006)


@pytest.mark.parametrize("beta", [0.7, 0.95, 0.999])
def test_muon_survival(page, beta):
    from scipy.constants import c
    from qplay import relativity
    set_slider(page, "lightclock-beta", beta)
    lifetime = relativity.time_dilation(2.197e-6, beta*c)
    assert number(page, "lightclock-fraction") == pytest.approx(math.exp(-10000/(beta*c*lifetime)), abs=6e-7)


@pytest.mark.parametrize("a,z", [(16, 8), (55, 25), (56, 27), (208, 82)])
def test_binding_curve(page, a, z):
    from qplay import nuclear
    set_slider(page, "binding-a", a)
    set_slider(page, "binding-z", z)
    chain = nuclear.binding_energy_per_nucleon(a, np.arange(1, a))
    assert number(page, "binding-energy") == pytest.approx(chain[z-1], abs=0.00006)


@pytest.mark.parametrize("a,z,reaction", [(16, 8, "fusion"), (56, 26, "fission"), (209, 83, "fission")])
def test_binding_reaction_balance(page, a, z, reaction):
    from qplay import nuclear
    set_slider(page, "binding-a", a)
    set_slider(page, "binding-z", z)
    page.select_option("#binding-reaction", reaction)
    def total(mass, protons):
        return mass*nuclear.binding_energy_per_nucleon(mass, protons)
    if reaction == "fusion":
        expected = total(2*a, 2*z)-2*total(a, z)
    else:
        expected = total(a//2, z//2)+total(a-a//2, z-z//2)-total(a, z)
    assert number(page, "binding-release") == pytest.approx(expected, abs=0.0006)


@pytest.mark.parametrize("mass,radius", [(1, 2), (5.9, 6.4), (10, 10)])
def test_planet_surface_speeds(page, mass, radius):
    from qplay import gravity
    set_slider(page, "launch-mass", mass)
    set_slider(page, "launch-radius", radius)
    escape = gravity.escape_speed(mass*1e24, radius*1e6)/1000
    assert number(page, "launch-escape") == pytest.approx(escape, abs=0.00006)
    assert number(page, "launch-circular") == pytest.approx(escape/math.sqrt(2), abs=0.00006)


@pytest.mark.parametrize("speed,angle,fate", [(0.9, 0, "Falls back"), (1, 0, "Orbits"),
                                             (1.2, 45, "Falls back"), (1.42, 90, "Escapes")])
def test_planet_launch_outcome(page, speed, angle, fate):
    from qplay import gravity
    set_slider(page, "launch-speed", speed)
    set_slider(page, "launch-angle", angle)
    vc = gravity.escape_speed(5.9e24, 6.4e6)/math.sqrt(2)
    assert number(page, "launch-velocity") == pytest.approx(speed*vc/1000, abs=0.00006)
    assert text(page, "launch-fate") == fate


def configure_gas(page, n, kelvin, width):
    if page.locator("#gas-play").get_attribute("aria-pressed") == "true":
        page.click("#gas-play")
    for key, value in [("n", n), ("temperature", kelvin), ("width", width)]:
        set_slider(page, "gas-"+key, value)


@pytest.mark.parametrize("n,kelvin,width", [(100, 200, 30), (200, 300, 60), (300, 500, 90)])
def test_gas_wall_impulses(page, n, kelvin, width):
    from scipy.constants import Boltzmann
    configure_gas(page, n, kelvin, width)
    page.click("#gas-sample")
    pressure_kpa = n*Boltzmann*kelvin/(width*60**2*1e-27)/1000
    assert number(page, "gas-ideal") == pytest.approx(pressure_kpa, abs=0.0006)
    # Finite Maxwell sample and finite wall-hit count over 100 ps.
    assert number(page, "gas-pressure") == pytest.approx(pressure_kpa, rel=0.18)
    assert number(page, "gas-time") == pytest.approx(100)


@pytest.mark.parametrize("n,kelvin", [(100, 100), (200, 300), (300, 600)])
def test_gas_maxwell_rms(page, n, kelvin):
    from scipy.constants import atomic_mass, Boltzmann
    from qplay import kinetic
    configure_gas(page, n, kelvin, 60)
    expected = kinetic.rms_speed(Boltzmann*kelvin, 4.002602*atomic_mass)
    most_probable = math.sqrt(2*Boltzmann*kelvin/(4.002602*atomic_mass))
    peak = kinetic.maxwell_boltzmann_speed(most_probable, Boltzmann*kelvin, 4.002602*atomic_mass)
    assert number(page, "gas-density") == pytest.approx(peak, abs=6e-8)
    # Three standard deviations of the rms of 3N Gaussian components.
    tolerance = 3 / math.sqrt(6*n)
    for _ in range(2):
        assert number(page, "gas-rms") == pytest.approx(expected, rel=tolerance)
        page.click("#gas-sample")


def open_mode(page, mode):
    page.locator(f"#{mode} > summary").click()
    page.locator(f"#{mode}-plot").wait_for()


@pytest.mark.parametrize("omega,gamma,drive,t", [(1, 0.1, 0, 1), (2, 0.2, 2, 3), (3, 0.5, 4, 6)])
def test_driven_spring_state(page, omega, gamma, drive, t):
    open_mode(page, "spring")
    for key, value in [("omega", omega), ("gamma", gamma), ("drive", drive), ("time", t)]:
        set_slider(page, "spring-"+key, value)
    _, state = mechanics.oscillator_trajectory(omega=omega, gamma=gamma, drive=1, drive_omega=drive, t_max=t)
    x, v = state[-1]
    assert number(page, "spring-x") == pytest.approx(x, abs=0.00006)
    assert number(page, "spring-v") == pytest.approx(v, abs=0.00006)


@pytest.mark.parametrize("force,gamma,t", [(0, 0.2, 2), (1, 0.1, 0.5), (2, 0.5, 5)])
def test_driven_spring_energy(page, force, gamma, t):
    open_mode(page, "spring")
    for key, value in [("force", force), ("gamma", gamma), ("time", t)]:
        set_slider(page, "spring-"+key, value)
    _, state = mechanics.oscillator_trajectory(omega=2, gamma=gamma, drive=force, drive_omega=2, t_max=t)
    x, v = state[-1]
    assert number(page, "spring-q") == pytest.approx(1/gamma, abs=0.0006)
    assert number(page, "spring-ke") == pytest.approx(v*v/2, abs=0.00006)
    assert number(page, "spring-pe") == pytest.approx(2*x*x, abs=0.00006)


@pytest.mark.parametrize("m,b,length,r,t", [(0.2, 0.5, 0.5, 1, 1), (0.5, 1, 1, 2, 3), (1, 0.2, 0.4, 3, 0)])
def test_braked_rod_velocity(page, m, b, length, r, t):
    open_mode(page, "rod")
    for key, v in [("mass", m), ("field", b), ("length", length), ("resistance", r), ("time", t)]:
        set_slider(page, "rod-"+key, v)
    tau = m*r/(b*length)**2
    assert number(page, "rod-tau") == pytest.approx(tau, abs=0.00006)
    assert number(page, "rod-speed") == pytest.approx(4*math.exp(-t/tau), abs=0.00006)


@pytest.mark.parametrize("initial,t", [(2, 0.5), (4, 2), (8, 10)])
def test_braked_rod_joule_heat(page, initial, t):
    open_mode(page, "rod")
    set_slider(page, "rod-initial", initial)
    set_slider(page, "rod-time", t)
    tau = 0.2/(0.5*0.5)**2
    expected = 0.1*initial**2*(1-math.exp(-2*t/tau))
    for key in ("rod-heat", "rod-lost"):
        assert number(page, key) == pytest.approx(expected, abs=0.00006)


@pytest.mark.parametrize("density", [300, 600, 1100])
def test_white_grating_orders(page, density):
    from qplay import waves
    open_mode(page, "white")
    set_slider(page, "white-density", density)
    for color, nm in [("blue", 450), ("red", 650)]:
        angle = waves.grating_angle(1, nm*1e-9, 1e-3/density)
        assert number(page, "white-"+color) == pytest.approx(math.degrees(angle), abs=0.0006)


@pytest.mark.parametrize("slits,density", [(2, 400), (10, 600), (30, 800)])
def test_grating_peak_width(page, slits, density):
    open_mode(page, "white")
    set_slider(page, "white-slits", slits)
    set_slider(page, "white-density", density)
    width = 2*math.degrees(math.asin(550e-9/(slits*1e-3/density)))
    assert number(page, "white-width") == pytest.approx(width, abs=0.0006)


@pytest.mark.parametrize("speed", [0.7, 0.9, 1.1])
def test_kepler_measurement_axes(page, speed):
    open_mode(page, "kepler-law")
    set_slider(page, "orb-v", speed)
    a = 1/(2-speed**2)
    wait_until(page, "!/Awaiting/.test(document.getElementById('kepler-law-t2').textContent)")
    assert number(page, "kepler-law-a3") == pytest.approx(a**3, abs=0.000006)
    assert number(page, "kepler-law-t2") == pytest.approx(4*math.pi**2*a**3, rel=0.001)


@pytest.mark.parametrize("pair", [(0.6, 0.8), (0.8, 1)])
def test_kepler_repeated_measurements(page, pair):
    open_mode(page, "kepler-law")
    for speed in pair:
        set_slider(page, "orb-v", speed)
        wait_until(page, "!/Awaiting/.test(document.getElementById('kepler-law-t2').textContent)")
        assert number(page, "kepler-law-ratio") == pytest.approx(4*math.pi**2, rel=0.001)
    assert page.locator("#kepler-law tbody tr").count() >= 2


@pytest.mark.parametrize("lam,d,length", [(450, 0.2, 1), (532, 0.4, 2), (650, 0.6, 3)])
def test_photon_fringe_minimum(page, lam, d, length):
    open_mode(page, "photons")
    set_slider(page, "slit-lam", lam)
    set_slider(page, "slit-d", d)
    set_slider(page, "slit-L", length)
    theta = math.asin(lam*1e-9/(2*d*1e-3))
    assert number(page, "photons-width") == pytest.approx(1000*length*math.tan(theta), abs=0.00006)


@pytest.mark.parametrize("d,width", [(0.2, 0.04), (0.4, 0.08), (0.6, 0.03)])
def test_photon_central_counts(page, d, width):
    from scipy.integrate import quad
    open_mode(page, "photons")
    set_slider(page, "slit-d", d)
    set_slider(page, "slit-w", width)
    set_slider(page, "photons-batch", 2000)
    page.get_by_role("button", name="Add photons").click()
    lam = 532e-9
    span = min(0.08, 2.2*lam/(width*1e-3))
    cutoff = math.tan(math.asin(lam/(2*d*1e-3)))
    def intensity(y):
        sin = y/math.hypot(1, y)
        return np.sinc(width*1e-3*sin/lam)**2 * math.cos(math.pi*d*1e-3*sin/lam)**2
    prob = quad(intensity, 0, cutoff)[0]/quad(intensity, 0, span, limit=200)[0]
    assert number(page, "photons-count") == 2000
    assert number(page, "photons-central") == pytest.approx(prob, abs=4*math.sqrt(prob*(1-prob)/2000))


def test_optional_modes_on_phone(browser):
    page = open_page(browser, width=375, height=800, reduced_motion="reduce")
    try:
        for panel in page.locator(".extension").all():
            mode = panel.get_attribute("id")
            open_mode(page, mode)
            assert canvas_ink(page, mode+"-plot") > 0
            assert page.evaluate("document.documentElement.scrollWidth") == 375
        assert page.all_errors == []
    finally:
        page.context.close()


# Settings are in the units labelled on each instrument. The first six cover
# the middle of its range; the next six add leverage at both ends.
PRACTICALS = {
    "freefall": ([0.65, 0.75, 0.85, 0.95, 1.05, 1.15, 0.1, 1.95, 0.25, 1.75, 0.35, 2], {"g": 9.81}),
    "spring": ([0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.05, 1, 0.1, 0.9, 0.15, 0.95], {"k": 16}),
    "melde": ([14, 16, 18, 20, 22, 24, 2, 40, 4, 36, 6, 38], {"mu": 0.002}),
    "resistivity": ([0.65, 0.75, 0.85, 0.95, 1.05, 1.15, 0.1, 1.95, 0.25, 1.75, 0.35, 2], {"rho": 1.1e-6}),
    "emf": ([0.5, 0.6, 0.7, 0.8, 0.9, 1, 0.05, 1.5, 0.1, 1.4, 0.2, 1.45], {"emf": 3.2, "r": 0.8}),
    "capacitor": ([1.2, 1.4, 1.6, 1.8, 2, 2.2, 0, 4, 0.2, 3.6, 0.4, 3.8], {"c": 220}),
    "boyle": ([54, 56, 58, 60, 62, 64, 20, 100, 22, 90, 24, 80], {"pv": 5}),
    "searchcoil": ([55, 60, 65, 70, 75, 80, 0, 180, 10, 165, 20, 150], {"flux": 0.012}),
}


def practical_fit(page, name, key):
    content = text(page, f"rp-{name}-{key}")
    match = re.match(r"([-+\d.eE]+) ± ([-+\d.eE]+)", content)
    assert match, content
    estimate, error = map(float, match.groups())
    percent = float(re.search(r"\(([-+\d.eE]+)%\)", content).group(1))
    assert percent > 0
    return estimate, error


@pytest.mark.parametrize("name", PRACTICALS)
def test_practical_constant_within_reported_errors(page, name):
    settings, truth = PRACTICALS[name]
    panel = page.locator("#rp-"+name)
    for value in settings[:6]:
        set_slider(page, f"rp-{name}-setting", value)
        panel.get_by_role("button", name="Record", exact=True).click()
    assert panel.locator("tbody tr").count() == 6
    for key, expected in truth.items():
        estimate, error = practical_fit(page, name, key)
        assert error > 0
        assert estimate == pytest.approx(expected, abs=3*error)


@pytest.mark.parametrize("name", PRACTICALS)
def test_practical_uncertainty_with_wider_data(page, name):
    settings, truth = PRACTICALS[name]
    panel = page.locator("#rp-"+name)
    first = {}
    for i, value in enumerate(settings, 1):
        set_slider(page, f"rp-{name}-setting", value)
        panel.get_by_role("button", name="Record", exact=True).click()
        if i == 6:
            first = {key: practical_fit(page, name, key)[1] for key in truth}
    assert panel.locator("tbody tr").count() == 12
    for key, expected in truth.items():
        estimate, error = practical_fit(page, name, key)
        assert 0 < error < first[key]
        assert estimate == pytest.approx(expected, abs=3*error)
    panel.get_by_role("button", name="Clear").click()
    assert panel.locator("tbody tr").count() == 0
    assert "Record" in text(page, f"rp-{name}-{next(iter(truth))}")


@pytest.fixture
def paused_page(browser):
    p = open_page(browser, reduced_motion="reduce")
    yield p
    try:
        assert p.all_errors == []
    finally:
        p.context.close()


def square_wave_series(n, phase):
    from qplay import waves
    indices = np.arange(1, 2*n)
    coefficients = np.where(indices % 2, 4/(np.pi*indices), 0)
    return waves.fourier_sum(0, np.zeros_like(coefficients), coefficients, phase, 1)


@pytest.mark.parametrize("terms,phase", [(1, 0.125), (5, -0.2), (19, 0.035)])
def test_fourier_probe(page, terms, phase):
    set_slider(page, "fourier-terms", terms)
    set_slider(page, "fourier-probe", phase)
    assert number(page, "fourier-value") == pytest.approx(square_wave_series(terms, phase), abs=6e-7)


@pytest.mark.parametrize("terms,period", [(2, 1), (8, 3), (40, 6)])
def test_fourier_gibbs_peak(page, terms, period):
    set_slider(page, "fourier-terms", terms)
    set_slider(page, "fourier-period", period)
    peak = 1/(4*terms)
    assert number(page, "fourier-peak") == pytest.approx(peak*period, abs=6e-6)
    assert number(page, "fourier-overshoot") == pytest.approx(50*(square_wave_series(terms, peak)-1), abs=6e-5)


def qubit_components(tilt, omega, t):
    angle = math.radians(tilt)/2
    psi = quantum.evolve(omega*np.diag([1, -1])/2, [math.cos(angle), math.sin(angle)], t)
    return quantum.bloch_vector(psi)


@pytest.mark.parametrize("tilt,t", [(0, 1.2), (60, 0), (130, 2.4)])
def test_bloch_precession(paused_page, tilt, t):
    set_slider(paused_page, "bloch-tilt", tilt)
    set_slider(paused_page, "bloch-time", t)
    for key, expected in zip("xyz", qubit_components(tilt, 1, t)):
        assert number(paused_page, "bloch-"+key) == pytest.approx(expected, abs=6e-6)


@pytest.mark.parametrize("omega,t", [(-2, 1), (0, 3), (3.25, 0.8)])
def test_bloch_field_reversal(paused_page, omega, t):
    set_slider(paused_page, "bloch-omega", omega)
    set_slider(paused_page, "bloch-time", t)
    expected = qubit_components(60, omega, t)
    assert number(paused_page, "bloch-y") == pytest.approx(expected[1], abs=6e-6)
    assert number(paused_page, "bloch-z") == pytest.approx(expected[2], abs=6e-6)


@pytest.mark.parametrize("n,l,m,x,z", [(1, 0, 0, 0, 0), (2, 1, 0, 0, 2), (3, 2, -1, 2, 1), (4, 2, 2, 4, -2)])
def test_hydrogen_density_slice(page, n, l, m, x, z):
    for key, val in [("n", n), ("l", l), ("m", m), ("x", x), ("z", z)]:
        set_slider(page, "hydrogen-"+key, val)
    _, _, rho = quantum.hydrogen_density_xz(n, l, m, extent=16, points=129)
    assert number(page, "hydrogen-density") == pytest.approx(rho[int((z+16)*4), int((x+16)*4)], abs=6e-10)


@pytest.mark.parametrize("n,l,m", [(2, 0, 0), (3, 1, 1), (4, 3, -3)])
def test_hydrogen_nodes_and_equator(page, n, l, m):
    for key, val in [("n", n), ("l", l), ("m", m), ("x", 2), ("z", 0)]:
        set_slider(page, "hydrogen-"+key, val)
    _, _, rho = quantum.hydrogen_density_xz(n, l, m, extent=2, points=3)
    assert number(page, "hydrogen-density") == pytest.approx(rho[1, 2], abs=6e-10)
    assert number(page, "hydrogen-nodes") == n-l-1
    assert number(page, "hydrogen-angular") == l


@pytest.mark.parametrize("k,b", [(-1, 0.25), (1, 0), (1, 0.5), (0.25, 2), (2, -0.5)])
def test_phase_portrait_fixed_point(page, k, b):
    from qplay import dynamics
    set_slider(page, "phase-portrait-k", k)
    set_slider(page, "phase-portrait-b", b)
    jac = dynamics.jacobian(lambda s: [s[1], -k*s[0]-b*s[1]], [0, 0])
    assert text(page, "phase-portrait-kind") == dynamics.classify_fixed_point(jac)
    assert number(page, "phase-portrait-trace") == pytest.approx(np.trace(jac), abs=1e-6)
    assert number(page, "phase-portrait-det") == pytest.approx(np.linalg.det(jac), abs=1e-6)


@pytest.mark.parametrize("x,v,k,b", [(0.1, 1, 1, 0.5), (-1.5, 0.2, -2, 1), (1.2, -1, 3, -0.25)])
def test_phase_portrait_initial_flow(page, x, v, k, b):
    from qplay import dynamics
    for key, val in [("x", x), ("v", v), ("k", k), ("b", b)]:
        set_slider(page, "phase-portrait-"+key, val)
    jac = dynamics.jacobian(lambda s: [s[1], -k*s[0]-b*s[1]], [0, 0])
    assert number(page, "phase-portrait-accel") == pytest.approx((jac @ [x, v])[1], abs=6e-5)


@pytest.mark.parametrize("r,x0,n", [(2.75, 0.25, 8), (3.2, 0.6, 20), (3.875, 0.25, 30)])
def test_logistic_population(page, r, x0, n):
    from qplay import chaos
    for key, val in [("r", r), ("initial", x0), ("n", n)]:
        set_slider(page, "logistic-"+key, val)
    assert number(page, "logistic-value") == pytest.approx(chaos.logistic_map(r, x0, n+1)[-1], abs=6e-8)


@pytest.mark.parametrize("r,x0", [(2.75, 0.25), (3.2, 0.6), (3.5, 0.4)])
def test_logistic_bifurcation_slice(page, r, x0):
    from qplay import chaos
    set_slider(page, "logistic-r", r)
    set_slider(page, "logistic-initial", x0)
    _, attractor = chaos.bifurcation([r], n_transient=500, n_keep=64, x0=x0)
    assert number(page, "logistic-min") == pytest.approx(attractor.min(), abs=6e-7)
    assert number(page, "logistic-max") == pytest.approx(attractor.max(), abs=6e-7)


@pytest.mark.parametrize("upper,lower,t", [(20, 30, 0.5), (100, 90, 1.2), (-80, 70, 2)])
def test_double_pendulum_angles(paused_page, upper, lower, t):
    for key, val in [("upper", upper), ("lower", lower), ("time", t)]:
        set_slider(paused_page, "double-pendulum-"+key, val)
    _, states = mechanics.double_pendulum([math.radians(upper), math.radians(lower), 0, 0], t_max=t, n=2)
    for key, expected in zip(("theta1", "theta2"), states[-1, :2]):
        assert number(paused_page, "double-pendulum-"+key) == pytest.approx(expected, abs=3e-6)


@pytest.mark.parametrize("delta,t", [(0, 1), (0.5, 0.8), (3, 1.5)])
def test_double_pendulum_separation(paused_page, delta, t):
    set_slider(paused_page, "double-pendulum-offset", delta)
    set_slider(paused_page, "double-pendulum-time", t)
    tips = []
    for angle in (90, 90+delta):
        _, states = mechanics.double_pendulum([math.radians(100), math.radians(angle), 0, 0], t_max=t, n=2)
        _, _, x, y = mechanics.double_pendulum_xy(states)
        tips.append((x[-1], y[-1]))
    assert number(paused_page, "double-pendulum-gap") == pytest.approx(math.dist(*tips), abs=3e-6)


@pytest.mark.parametrize("real,imag,omega,t,x", [(1, 0, 1, 0, 1), (-1, 0.5, 2, 1, 0), (0.4, -1, 0.5, 2, -2)])
def test_coherent_density(paused_page, real, imag, omega, t, x):
    for key, val in [("real", real), ("imag", imag), ("omega", omega), ("time", t), ("probe", x)]:
        set_slider(paused_page, "coherent-state-"+key, val)
    alpha = complex(real, imag)*np.exp(-1j*omega*t)
    expected = abs(quantum.coherent_state(x, alpha, omega=omega))**2
    assert number(paused_page, "coherent-state-density") == pytest.approx(expected, abs=6e-8)


@pytest.mark.parametrize("omega,t", [(0.5, 0), (1, 1.5), (2.5, 3)])
def test_coherent_packet_moments(paused_page, omega, t):
    set_slider(paused_page, "coherent-state-omega", omega)
    set_slider(paused_page, "coherent-state-time", t)
    alpha = np.exp(-1j*omega*t)
    x = np.linspace(-15, 15, 10001)
    psi = quantum.coherent_state(x, alpha, omega=omega)
    rho = abs(psi)**2
    mean = np.trapezoid(x*rho, x)
    variance = np.trapezoid((x-mean)**2*rho, x)
    assert number(paused_page, "coherent-state-center") == pytest.approx(mean, abs=6e-7)
    assert number(paused_page, "coherent-state-width") == pytest.approx(math.sqrt(variance), abs=6e-7)
    assert number(paused_page, "coherent-state-momentum") == pytest.approx(math.sqrt(2*omega)*alpha.imag, abs=6e-7)


@pytest.mark.parametrize("dt,steps,omega", [(0.04, 20, 1), (0.1, 80, 1.5), (0.2, 150, 0.5)])
def test_euler_and_rk4_drift(page, dt, steps, omega):
    from qplay import integrators
    for key, val in [("dt", dt), ("steps", steps), ("omega", omega)]:
        set_slider(page, "integrator-drift-"+key, val)
    times = np.arange(steps+1)*dt
    for key, method in [("euler", integrators.euler_trajectory), ("rk4", integrators.rk4_trajectory)]:
        _, states = method(lambda t, s: [s[1], -omega**2*s[0]], [1, 0], times)
        x, v = states[-1]
        assert number(page, "integrator-drift-"+key) == pytest.approx(x*x+(v/omega)**2-1, rel=6e-6, abs=3e-13)


@pytest.mark.parametrize("dt,steps,omega", [(0.06, 30, 2), (0.14, 100, 1), (0.24, 200, 1.5)])
def test_verlet_drift(page, dt, steps, omega):
    from qplay import integrators
    for key, val in [("dt", dt), ("steps", steps), ("omega", omega)]:
        set_slider(page, "integrator-drift-"+key, val)
    _, states = integrators.verlet_trajectory(lambda x: -omega**2*x, [1], [0], np.arange(steps+1)*dt)
    x, v = states[-1]
    assert number(page, "integrator-drift-verlet") == pytest.approx(x*x+(v/omega)**2-1, rel=6e-6, abs=3e-13)
    assert number(page, "integrator-drift-time") == pytest.approx(dt*steps)


def test_lab_guides(browser):
    """Every listed setup is reachable and produces finite readings."""
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(PAGE + "lab/")
    page.click("#choose")
    assert page.locator(".entry").count() == 46
    failures = page.evaluate("""() => {
      const failures = [];
      for (let i=0; i<46; i++) {
        if (i) document.querySelector('#choose').click();
        document.querySelectorAll('.entry')[i].click();
        document.querySelector('#example').click();
        const text = document.querySelector('#values').innerText;
        if (document.querySelector('#record').disabled || /NaN|Infinity/.test(text))
          failures.push(document.querySelector('#title').innerText);
        document.querySelector('#record').click();
      }
      return failures;
    }""")
    assert not failures
    assert not errors
    page.close()


def test_lab_workbench(browser):
    page = browser.new_page(viewport={"width": 1360, "height": 850})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(PAGE + "lab/")
    page.set_default_timeout(4000)
    assert "5.602" in page.locator("#values").inner_text()
    page.click("#record")
    page.click('[data-id="3"]')
    for value in [20, 25]:
        field = page.locator('#inspector input[type="number"]').first
        field.fill(str(value))
        field.press("Enter")
        page.click("#record")
    page.click("#book")
    assert "5.602" in page.locator("#fitText").inner_text()
    page.fill("#notes", "Constant slope")
    with page.expect_download() as event:
        page.click("#csv")
    assert event.value.suggested_filename == "observations.csv"
    page.click("#close")
    page.click("#save")
    page.click("#free")
    assert page.locator("[data-id]").count() == 8
    page.click("#reset")
    page.click('[data-part="dc"]')
    page.click('[data-part="r"]')
    for port in ["0a", "1a", "0b", "1b"]:
        page.click(f'[data-pin="{port}"]')
    assert page.locator("[data-wire]").count() == 2
    assert not page.locator("#record").is_disabled()
    page.click("#undo")
    assert "Open circuit" in page.locator("#tip").inner_text()
    assert page.inner_text("#faultTitle") == "Open circuit"
    page.click("#redo")
    assert page.is_hidden("#wireCheck")
    page.click("#saved")
    page.locator("#content button").first.click()
    assert page.locator("[data-id]").count() == 8
    page.click("#book")
    assert page.locator("#notes").input_value() == "Constant slope"
    page.click("#close")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors
    page.close()


def test_lab_physics(browser):
    page = browser.new_page()
    page.goto(PAGE + "lab/")
    results = page.evaluate("""async () => {
      const {layout,lessons} = await import("./lessons.js");
      const {simulate,check} = await import("./physics.js");
      const bench = i=>layout(lessons[i]);
      const sample = bench(0);
      const rho = simulate(sample).out;
      sample.parts[1].p[0]=1;
      const open = simulate(sample);
      sample.parts[1].p[0]=0;
      const reverse=(s,i)=>s.wires=s.wires.map(w=>w.map(p=>p===i+"a"?i+"b":p===i+"b"?i+"a":p));
      reverse(sample,2);
      const reversed = simulate(sample);
      sample.wires.push(["0a","0b"]);
      const short = simulate(sample);
      const diode = bench(16);
      const forward = simulate(diode).out[4];
      reverse(diode,4);
      const bridge=bench(2);
      const balance=simulate(bridge);
      bridge.parts[4].p[0]=25;
      const optical=bench(10);
      const focus=simulate(optical);
      optical.parts[2].x+=30;
      const transformer=bench(33);
      const secondary=simulate(transformer).out[2]["V (V)"];
      transformer.parts[1].p[1]=1000;
      return {
        R:rho[5]["V (V)"]/rho[2]["I (A)"],
        open:open.out[2]["I (A)"], reversed:reversed.warnings, short:short.warnings,
        forward:forward["I (A)"], reverse:simulate(diode).out[4]["I (A)"],
        null:balance.out[3]["Deflection (div)"], off:check(bridge,lessons[2],simulate(bridge)),
        v:focus.out[1]["v (cm)"], error:simulate(optical).out[2]["Focus error (cm)"],
        secondary, stepup:simulate(transformer).out[2]["V (V)"],
        Z:simulate(bench(17)).out[1]["Z (Ω)"],
        resonance:simulate(bench(7)).out[2]["AC resonance (Hz)"],
        width:simulate(bench(27)).out[1]["Central width (mm)"]
      };
    }""")
    assert results["R"] == pytest.approx(1.1 / (math.pi * 0.25**2))
    assert abs(results["open"]) < 1e-7
    assert "reversed" in str(results["reversed"])
    assert "Short circuit" in str(results["short"])
    assert results["forward"] > 0.003
    assert -1e-6 < results["reverse"] < 0
    assert abs(results["null"]) < 0.01 and results["off"]
    assert results["v"] == pytest.approx(40)
    assert results["error"] == pytest.approx(5)
    assert results["secondary"] == pytest.approx(3)
    assert results["stepup"] == pytest.approx(12)
    assert results["Z"] == pytest.approx(math.hypot(10, math.pi))
    assert results["resonance"] == pytest.approx(50)
    assert results["width"] == pytest.approx(5.2)
    page.close()


def test_lab_all_guides_and_assessment(browser):
    """Run complete multi-trial protocols, including both full-score papers."""
    page = browser.new_page()
    page.goto(PAGE + "lab/")
    script = Path(__file__).with_name("lab_trials.js").read_text(encoding="utf-8")
    result = page.evaluate(script)
    assert result["errors"] == []
    assert result["count"] == 118
    page.close()


def lab_page(browser, context=None):
    if context is None:
        page = browser.new_page(viewport={"width": 1440, "height": 900})
    else:
        page = context.new_page()
    page.all_errors = []
    page.on("pageerror", lambda err: page.all_errors.append(str(err)))
    page.goto(PAGE + "lab/")
    page.wait_for_selector("#bench [data-id]")
    return page


def choose_practical(page, index):
    page.click("#choose")
    page.click(f'.entry[data-lesson="{index}"]')
    page.click("#example")


def test_lab_workspace(browser):
    page = lab_page(browser)
    assert page.locator("#items button").count() == 8
    width = page.locator("#stage").bounding_box()["width"]
    page.click("#drawer")
    page.click("#panelToggle")
    assert page.locator("#stage").bounding_box()["width"] > width + 400
    page.keyboard.press("/")
    assert page.evaluate("document.activeElement.id") == "search"
    page.click("#all")
    assert page.locator("#items button").count() > 100
    page.fill("#search", "prism")
    assert page.is_visible('#items [data-part="prism"]')
    page.click("#record")
    page.click("#undo")
    assert page.input_value("#search") == "prism"
    page.click("#panelToggle")
    page.click("#sequence button:last-child")
    assert "Analyse results" in page.inner_text("#previewStep")
    page.click("#previewStep button")
    assert "Take readings" in page.inner_text("#currentStep")
    page.click("#guideFigure")
    assert page.is_visible("#content .schematic svg")
    assert "Connections" in page.inner_text("#content")
    page.click("#close")
    page.click("#favorites")
    assert page.locator(".entry").count() == 9
    page.click('[data-lesson="11"]')
    assert page.input_value("#search") == ""
    assert page.is_visible("#guideFigure .raySample svg")
    page.click("#record")
    assert "lens separation" in page.inner_text("#currentStep")
    page.click("#record")
    assert "No new trial" in page.inner_text("#notice")
    assert "1 / 2" in page.inner_text("#trialMeter")
    assert page.inner_text("#rowCount") == "2"
    page.click("#guideFigure")
    assert page.is_visible("#lightControls")
    assert not page.all_errors
    page.close()


def test_lab_instrument_motion(browser):
    page = lab_page(browser)
    page.emulate_media(reduced_motion="no-preference")
    # Test the damped movement at deterministic times, including overshoot.
    samples = page.evaluate("""async () => {
        const {advanceMeter}=await import("./motion.js");
        let m={position:0,velocity:0,target:30};
        return [.05,.21,1].map(dt=>{advanceMeter(m,dt);return m.position});
    }""")
    assert 0 < samples[0] < 30 < samples[1]
    assert samples[-1] == 30
    needle = page.locator('#bench [data-id="2"] .meterNeedle')
    original = needle.get_attribute("transform")
    page.locator('#bench [data-control="power"]').click()
    page.wait_for_function("""() => document.querySelector('#bench [data-id="2"] .meterNeedle')
        .getAttribute("transform").endsWith("rotate(-48)")""")
    assert needle.get_attribute("transform") != original
    page.click("#undo")

    def point(x, y):
        return page.locator("#bench").evaluate("""(b,p)=>{
            const q=new DOMPoint(...p).matrixTransform(b.getScreenCTM());
            return [q.x,q.y];
        }""", [x, y])

    # Turn the supply clockwise through a quarter revolution at its rim.
    page.mouse.move(*point(181, 116))
    page.mouse.down()
    for xy in [(188, 119), (191, 126)]:
        page.mouse.move(*point(*xy))
    page.mouse.up()
    voltage = float(page.input_value('#inspector [data-setting="0"]'))
    assert 15 < voltage < 17
    page.click("#undo")
    assert "6.0 V" in page.text_content('#bench [data-id="0"]')

    lead = page.locator('#bench [data-wire="0"] path').first
    rest = lead.get_attribute("d")
    count = page.locator("#bench [data-wire]").count()
    x, y = lead.evaluate("""p=>{
        const q=p.getPointAtLength(p.getTotalLength()/2).matrixTransform(p.getScreenCTM());
        return [q.x,q.y];
    }""")
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 45, steps=3)
    page.wait_for_function("""d=>document.querySelector('#bench [data-wire="0"] path')
        .getAttribute('d')!==d""", arg=rest, timeout=5000)
    assert lead.get_attribute("d") != rest
    page.mouse.up()
    assert page.locator("#bench [data-wire]").count() == count
    page.wait_for_function("""d=>document.querySelector('#bench [data-wire="0"] path')
        .getAttribute('d')===d""", arg=rest, timeout=5000)
    page.mouse.click(x, y)
    assert page.locator("#bench [data-wire]").count() == count - 1

    choose_practical(page, 1)
    # Bring the loose jockey tip onto the 70 cm mark.
    page.mouse.move(*point(594, 430))
    page.mouse.down()
    page.mouse.move(*point(428, 437), steps=4)
    page.mouse.up()
    contact = page.evaluate("""() => JSON.parse(localStorage.getItem('qplay.lab.draft'))
        .state.parts.find(a=>a.type==='bridge').p[0]""")
    assert contact == pytest.approx(70, abs=1.5)
    assert page.is_disabled("#record")
    page.click("#undo")
    assert page.is_enabled("#record")
    assert not page.all_errors
    page.close()


def test_lab_starred_and_resume(browser):
    page = lab_page(browser)
    page.click("#record")
    page.evaluate("localStorage.setItem('qplay.lab.language', 'hi')")
    page.reload()
    page.wait_for_selector("#bench [data-id]")
    assert page.locator("#language").count() == 0
    assert page.locator("html").get_attribute("lang") == "en"
    assert "Resistivity of two wires" in page.inner_text("#title")
    assert page.inner_text("#rowCount") == "1"
    page.goto(PAGE + "lab/#starred")
    page.wait_for_selector(".entry")
    expected = [0, 1, 3, 2, 9, 11, 12, 16, 4]
    assert page.locator(".entry").evaluate_all("a => a.map(b => +b.dataset.lesson)") == expected
    page.click("[data-star='3']")
    page.reload()
    page.wait_for_selector(".entry")
    assert page.locator(".entry").count() == 8
    page.click("#restoreIndex")
    page.click("[data-lesson='1']")
    assert "resistivity" in page.inner_text("#title")
    page.click("#record")
    page.click("#book")
    assert "1.1" in page.inner_text("#fitText")
    page.fill("#notes", "Found the null at 50 cm.")
    page.click("#close")
    choose_practical(page, 16)
    assert page.locator("#rowCount").is_hidden()
    page.click("#reverseBias")
    assert "µA" in page.inner_text("#values")
    assert "Microammeter" in page.text_content("#bench")
    page.click("#record")
    page.click("#choose")
    page.click("#starred")
    page.click("[data-lesson='1']")
    assert page.inner_text("#rowCount") == "1"
    page.click("#book")
    assert page.input_value("#notes") == "Found the null at 50 cm."
    with page.expect_download() as output:
        page.click("#pdf")
    assert output.value.path().read_bytes().startswith(b"%PDF-1.4")
    assert not page.all_errors
    page.close()


def test_lab_neural_coach(browser):
    page = lab_page(browser)
    page.click("#free")
    page.click('[data-panel="tutor"]')
    page.wait_for_selector("#coachFamily:not(:empty)")
    assert "V–I" in page.inner_text("#coachFamily")
    for attempt in range(2):
        for pin in ["0a", "0b"]:
            page.click(f'[data-pin="{pin}"]')
        page.click("#coachLink")
        page.wait_for_selector("#coachLead")
        assert "DC supply" in page.inner_text("#coachLead")
        assert page.is_disabled("#record")
        if attempt == 0:
            page.click("#undo")
            page.click("#redo")
            page.click("#wireRepair")
    assert "2 flagged attempts" in page.inner_text("#coachPractice")
    page.locator("#coachPractice button", has_text="A wire across").click()
    assert "Correct." in page.inner_text("#coachPractice")
    page.click("#wireRepair")
    assert page.is_enabled("#record")
    page.reload()
    page.click('[data-panel="tutor"]')
    assert "2 flagged attempts" in page.inner_text("#coachPractice")
    page.click("#circuitCoach summary")
    page.click("#coachReset")
    assert "flagged attempts" not in page.inner_text("#coachPractice")
    # Series and parallel bridge kits are identical. Their graphs differ.
    result = page.evaluate("""async () => {
        const {analyseCircuit}=await import("./circuit-model.js");
        const {lessons, layout}=await import("./lessons.js");
        const {families}=await import("./circuit-features.js");
        const bad=[];
        for(const id of families){
            const state=layout(lessons[id]);
            state.wires.reverse().forEach(w=>w.reverse());
            state.parts.reverse();
            const answer=analyseCircuit({state});
            if(answer.lesson?.id!==id || answer.lead)bad.push(id);
        }
        const state=layout(lessons[0]);
        state.parts.push({...state.parts[0],id:500});
        return [bad,analyseCircuit({state}).title];
    }""")
    assert result == [[], None]
    assert not page.all_errors
    page.close()


def test_lab_coach_unavailable(browser):
    page = lab_page(browser)
    page.route("**/vendor/tfjs.js", lambda route: route.abort())
    page.click('[data-panel="tutor"]')
    page.wait_for_function("document.querySelector('#coachAdvice').textContent.includes('unavailable')")
    assert page.is_enabled("#record")
    for pin in ["0a", "0b"]:
        page.click(f'[data-pin="{pin}"]')
    assert page.inner_text("#faultTitle") == "Short circuit"
    assert page.is_disabled("#record")
    page.click("#wireRepair")
    assert page.is_enabled("#record")
    assert not page.all_errors
    page.close()


def test_lab_wiring_feedback(browser):
    page = lab_page(browser)
    assert page.is_hidden("#wireCheck")
    page.click("#choose")
    page.click('[data-lesson="22"]')
    # The repair practical starts with a reversed ammeter and an open key.
    assert page.inner_text("#faultTitle") == "Reversed polarity"
    assert page.locator('[data-fault="true"]').count() == 2
    assert page.is_disabled("#record")
    page.click('[data-panel="tutor"]')
    page.locator("#suggestions button", has_text="Check setup").click()
    assert "Reversed polarity" in page.inner_text("#conversation")
    page.click("#wireRepair")
    assert page.is_hidden("#wireCheck")
    assert page.is_disabled("#record")  # still open
    page.click("#undo")
    assert page.is_visible("#wireCheck")
    page.click("#redo")
    page.click("#free")
    for pin in ["0a", "0b"]:
        page.click(f'[data-pin="{pin}"]')
    assert page.inner_text("#faultTitle") == "Short circuit"
    assert page.locator('[data-fault="true"]').count() == 1
    page.click("#wireRepair")
    assert page.is_hidden("#wireCheck")
    assert page.locator("[data-wire]").count() == 6
    assert not page.all_errors
    page.close()


def test_lab_wiring_diagnoses(browser):
    page = lab_page(browser)
    results = page.evaluate("""async () => {
        const {lessons, layout} = await import("./lessons.js");
        const {connections} = await import("./connections.js");
        const {simulate} = await import("./physics.js");
        const {wiringFault} = await import("./wiring-feedback.js");
        function diagnose(id, leads, free=false, off=false) {
            const s = layout(lessons[id]);
            s.parts[0].off = off;
            s.wires = leads.split(" ").map(w => w.match(/../g));
            return wiringFault(s, simulate(s), free ? null : connections(s, lessons[id]));
        }
        return {
            short: diagnose(0, "0a1a 1b2a 2b0b", true, true),
            series: diagnose(0, "0a1a 1b2a 2b3a 3b4a 4b5a 5b0b", true),
            parallel: diagnose(0, "0a1a 1b3a 3b4a 4a2a 4b2b 4b0b"),
            bypass: diagnose(0, "0a1a 1b2a 2b3a 3b4a 4a5a 0b4b 4b5b 4a4b"),
            bridge: diagnose(1, "0a1a 1a4a 1b2a 2a3a 2b4c 4c0b 3b4c"),
            alternate: diagnose(0, "0a1b 1a2a 2b3a 3b5a 5a4a 4b0b 0b5b") ?? null,
        };
    }""")
    for kind in ["short", "series", "parallel", "bypass"]:
        assert results[kind]["kind"] == kind
    assert "low resistance" in results["short"]["reason"]
    assert results["bridge"]["remove"] == ["3b", "4c"]
    assert "(J)" in results["bridge"]["fix"]
    assert results["alternate"] is None
    assert not page.all_errors
    page.close()


def test_lab_pn_trainer(browser):
    page = lab_page(browser)
    page.goto(PAGE + "lab/#pn")
    page.wait_for_selector("#pnControls")
    assert page.locator("#bench .meterNeedle").count() == 2
    assert page.locator("#bench [data-pn^=dial]").count() == 2

    def press(control):
        page.click(f'#bench [data-pn="{control}"]')

    for control in ("amps", "volts", "power"):
        press(control)
        assert page.is_disabled("#record")
        press(control)
        assert page.is_enabled("#record")

    page.click("#pnClear")
    assert page.is_disabled("#record")
    press("1b")
    press("0b")
    assert "yellow" in page.inner_text("#tip")
    assert "DC + ↔ DC −" in page.inner_text("#faultDetail")
    page.click("#wireRepair")
    assert "0 fitted" in page.inner_text("#pnCount")
    page.click("#undo")
    assert page.inner_text("#faultTitle") == "Short circuit"
    page.click("#undo")
    for pin in "1b 2a 3b vPlusTap vMinusTap 0b 5a 4a 5b 4b".split():
        press(pin)
    assert page.is_enabled("#record")
    assert "5 fitted" in page.inner_text("#pnCount")

    for reverse, settings in [(False, [0.4, 0.9, 3]), (True, [4, 12, 30])]:
        if reverse:
            page.click("#pnR")
            assert "Reverse bias" in page.inner_text("#guideFigure")
            assert page.is_hidden("#wireCheck")
            page.click("#pnClear")
            for pin in "1b 2a 3b vMinusTap vPlusTap 0b 5a 4a 5b 4b".split():
                press(pin)
            assert page.inner_text("#faultTitle") == "Reversed polarity"
            page.click("#coachLink")
            assert "Voltage polarity" in page.inner_text("#coachPractice")
            page.click('[data-panel="guide"]')
            page.click("#wireRepair")
            assert page.is_enabled("#record")
            assert "µA" in page.inner_text("#values")
        currents = []
        for value in settings:
            page.eval_on_selector(
                "#pnSet",
                """(e,v)=>{e.value=v; e.dispatchEvent(new Event('input'));
                   e.dispatchEvent(new Event('change'))}""",
                value,
            )
            voltage, current = map(float, page.locator("#values b").all_text_contents()[1:])
            assert (voltage < 0) == reverse
            assert (current < 0) == reverse
            currents.append(abs(current))
            assert page.is_enabled("#record")
            page.click("#record")
        assert currents[0] < currents[1] < currents[2] < (100 if reverse else 10)
    assert "6 / 6" in page.inner_text("#trialMeter")
    page.click("#book")
    for name, unit in [("Reverse", "µA"), ("Forward", "mA"), ("I–V", "mA")]:
        page.locator("#graphPresets button", has_text=name).click()
        assert unit in page.input_value("#y")
    page.click("#close")
    page.reload()
    page.wait_for_selector("#pnControls")
    assert page.input_value("#pnSet") == "30"
    page.click("#options")
    page.check("#pref-realistic")
    page.click("#close")
    page.eval_on_selector(
        "#pnSet",
        """e=>{e.value=4.5; e.dispatchEvent(new Event('input'));
           e.dispatchEvent(new Event('change'))}""",
    )
    page.click('[data-panel="inspector"]')
    page.get_by_text("Calibrate voltmeter", exact=True).click()
    page.get_by_text("Read voltmeter", exact=True).click()
    assert page.locator(".meterPractice .pnTick").count() == 61
    assert "Least count · 0.5" in page.inner_text("#content")
    page.fill("#readScale", "4.5")
    page.click("#testReading")
    assert "Correct" in page.inner_text("#readResult")
    page.click("#close")
    page.click("#pnLoose")
    page.click("#pnReturn")
    assert page.inner_text("#rowCount") == "6"
    assert not page.all_errors
    page.close()


def test_lab_pn_paired_outputs(browser):
    page = lab_page(browser)
    page.goto(PAGE + "lab/#pn")
    page.click("#pnClear")

    def socket(key):
        return page.locator(f'#bench [data-pn="{key}"]')

    def wire(i):
        return socket(f"patch-{i}").locator("path").first.get_attribute("d")

    def connect(*keys):
        for key in keys:
            socket(key).click()

    # The voltage probes occupy both diode terminals. Attempts to stack
    # another plug in either direction must leave both cables untouched.
    connect("5a", "4a", "5b", "4b")
    original = (wire(2), wire(3))
    connect("1b", "4a")
    socket("4b").drag_to(socket("0b"))
    socket("3b").drag_to(socket("5a"))
    socket("5b").press("Enter")
    assert page.inner_text("#pnCount") == "2 fitted"
    assert (wire(2), wire(3)) == original
    connect("1b", "2a", "3b", "vPlusTap")
    assert page.inner_text("#faultTitle") == "One connection left"
    page.locator("#pnList button:not(.connected)").click()
    assert page.is_enabled("#record")
    page.click("#pnClear")
    connect("3b", "4a")
    assert page.inner_text("#faultTitle") == "Leave room for the voltmeter"
    page.click("#wireRepair")
    assert page.inner_text("#pnCount") == "0 fitted"
    connect("sparePlus", "4a", "5b", "4b")
    assert page.is_hidden("#wireCheck")  # V+ is still floating
    page.click("#pnClear")
    connect("5a", "1b")
    first = wire(2)
    connect("sparePlus", "4a")
    assert page.inner_text("#pnCount") == "2 fitted"
    assert first == wire(2) and first.endswith("224 378")
    second = wire(3)
    assert second.startswith("M286 378")
    page.reload()
    page.wait_for_selector("#pnControls")
    assert (wire(2), wire(3)) == (first, second)
    socket("patch-2").press("Enter")
    assert wire(2) == second
    page.click("#undo")
    assert (wire(2), wire(3)) == (first, second)
    connect("4b", "5b", "3b", "0b", "vMinusTap", "2a")
    assert page.is_enabled("#record")
    assert page.locator("#pnList .connected").count() == 5
    assert float(page.locator("#values b").last.inner_text()) > 0
    # The two return sockets also accept separate leads. Exercise both
    # directions of the snap gesture and the reverse-bias layout.
    page.click("#pnR")
    page.click("#pnClear")
    connect("1b", "2a", "3b", "vPlusTap", "5a", "4b")
    socket("0b").drag_to(socket("4a"))
    original = wire(5)
    socket("5b").drag_to(socket("spareMinus"))
    assert original == wire(5)
    assert "514 480" in original and "576 480" in wire(6)
    assert page.is_enabled("#record")
    assert page.locator("#pnList .connected").count() == 5
    assert float(page.locator("#values b").last.inner_text()) < 0
    assert not page.all_errors
    page.close()


def test_lab_drag_patch_and_fine_controls(browser):
    page = lab_page(browser)
    page.emulate_media(reduced_motion="reduce")

    def drag_socket(a, b, snap=True):
        def centre(locator):
            r = page.locator(locator).bounding_box()
            return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2

        x, y = centre(b)
        page.mouse.move(*centre(a))
        page.mouse.down()
        page.mouse.move(x + 6, y + 3 if snap else y + 65, steps=3)
        assert page.locator(".patchDrag").count() == 1
        assert page.locator(".snapTo").count() == int(snap)
        page.mouse.up()
        assert not page.locator(".patchDrag").count()

    page.click("#free")
    page.click("#reset")
    page.click('[data-part="dc"]')
    page.click('[data-part="r"]')
    drag_socket('[data-pin="0a"]', '[data-pin="1a"]', False)
    assert not page.locator("[data-wire]").count()
    for suffix in "ab":
        drag_socket(f'[data-pin="0{suffix}"]', f'[data-pin="1{suffix}"]')
    assert page.locator("[data-wire]").count() == 2
    page.click("#undo")
    assert page.locator("[data-wire]").count() == 1

    choose_practical(page, 16)
    page.click("#pnClear")
    drag_socket('[data-pn="1b"]', '[data-pn="2a"]')
    assert "1 fitted" in page.inner_text("#pnCount")

    choose_practical(page, 1)
    assert page.is_enabled("#record")
    page.click("#fineMore")
    assert page.is_disabled("#record")
    page.click("#fineLess")
    assert page.is_enabled("#record")

    choose_practical(page, 4)
    page.click("#record")
    page.click("#fineKey")
    assert "Increase" in page.inner_text("#tip")
    assert page.locator('#bench [data-id="3"] [data-control^=decade]').count() == 6
    page.click('#bench [data-id="3"] [data-control="decade-1"]')
    assert float(page.input_value("#fineRange")) == 31
    set_slider(page, "fineRange", 49.875)
    assert "Half deflection reached" in page.inner_text("#tip")
    page.click("#record")
    assert "2 / 2" in page.inner_text("#trialMeter")

    choose_practical(page, 10)
    assert page.input_value("#carriage") == "2"
    sharp = page.eval_on_selector("#projectedImage", "c=>c.toDataURL()")
    set_slider(page, "fineRange", 100)
    assert page.is_disabled("#record")
    assert sharp != page.eval_on_selector("#projectedImage", "c=>c.toDataURL()")
    page.select_option("#carriage", "1")
    page.click("#fineMore")
    assert "53.4" in page.inner_text("#fineValue")
    assert not page.all_errors
    page.close()


def test_lab_trainer_geometry_and_screen(browser):
    page = lab_page(browser)
    results = page.evaluate("""async () => {
      const {makeKit,release}=await import("./models.js");
      const {layout,lessons}=await import("./lessons.js");
      const {trainerSetup}=await import("./trainer.js");
      const {patchRoute}=await import("./trainer-3d.js");
      const {nodes}=await import("./circuit.js");
      const {fitLead,physicalLead,occupied,restoreSockets}=await import("./trainer-sockets.js");
      const {cleanSnapshot}=await import("./transfer.js");
      const {simulate}=await import("./physics.js");
      const kit=makeKit(document.createElement("canvas"));
      const panels=[false,true].map(reverse=>{
        const s=trainerSetup({},reverse), board=kit.trainer(s,null);
        if (occupied(s).size!==10) throw Error("Stacked plugs");
        const routes=s.wires.slice(2).map((_, i)=>{
           const [a,b]=physicalLead(s,i+2);
           const path=patchRoute(a,b,board,reverse).route;
           return path[0].x===board.ports[a][0] && path.at(-1).y===board.ports[b][1];
        });
        const controls=board.targets.map(p=>p.id);
        release(board.part);
        const legacy=trainerSetup({rows:[]},reverse,false);
        const [hi,lo]=reverse?["4b","4a"]:["4a","4b"];
        legacy.wires.push(["1b","2a"],["3b",hi],[lo,"0b"],["5a",hi],["5b",lo]);
        if (restoreSockets(legacy) || occupied(legacy).size!==10) throw Error("Lost a saved lead");
        const net=nodes(legacy);
        if(net[hi]!==net["5a"] || net[lo]!==net["5b"] || net[hi]!==net["3b"] || net[lo]!==net["0b"])
          throw Error("Changed saved circuit");
        const paired=trainerSetup({rows:[]},reverse,false);
        fitLead(paired,"5a","1b");
        fitLead(paired,"sparePlus",reverse?"4b":"4a");
        const saved=cleanSnapshot({state:paired,index:16,guided:true}).state;
        const second=kit.trainer(saved,null);
        const paths=[2,3].map(i=>patchRoute(...physicalLead(saved,i),second,reverse).route);
        if(paths[1][0].x-paths[0].at(-1).x!==62)throw Error("Moved first plug");
        release(second.part);
        return [board.needles.size,routes.every(Boolean),
          ["power","volts","amps","dialF","dialR","sparePlus","spareMinus","vPlusTap","vMinusTap"].every(k=>controls.includes(k))];
      });
      kit.dispose();
      const s=layout(lessons[10]);
      const sharp=simulate(s).optics.projection;
      s.parts[2].x+=30;
      const blurred=simulate(s).optics.projection;
      s.parts[0].x=s.parts[1].x-50;
      return {panels,sharp,blurred,virtual:!!simulate(s).optics.projection};
    }""")
    assert results["panels"] == [[2, True, True]] * 2
    assert results["sharp"]["radius"] == pytest.approx(0)
    assert results["sharp"]["height"] < 0
    assert results["blurred"]["radius"] == pytest.approx(35 * 30 / 240)
    assert not results["virtual"]
    assert not page.all_errors
    page.close()


def test_lab_latex(browser):
    page = lab_page(browser)
    choose_practical(page, 3)
    page.wait_for_selector("#guide .displayTex")
    rendered = page.evaluate(r"""async () => {
        const {lessons} = await import("./lessons.js");
        const {theory} = await import("./equations.js");
        const {mathParts} = await import("./math.js");
        const broken = [];
        let count = 0;
        for (const lesson of lessons) {
            const parts = await mathParts(theory(lesson));
            if (parts.some(p => !p.src && p.text.includes("$"))) broken.push(lesson.id);
            count += parts.filter(p => p.src).length;
        }
        return {broken, count};
    }""")
    assert not rendered["broken"]
    assert rendered["count"] > 100
    page.click("#record")
    page.click("#book")
    page.wait_for_selector("#intro .displayTex")
    notes = r"Use $R=\frac{V}{I}$ and $$E=mc^2$$ <b>plain</b> $\unsupported{a}$"
    page.fill("#notes", notes)
    page.wait_for_selector("#mathPreview .displayTex")
    page.wait_for_function("""() => {
        const images = [...document.querySelectorAll("#mathPreview img.labTex")];
        return images.length === 2 && images.every(img => img.naturalWidth > 0);
    }""")
    assert r"<b>plain</b> $\unsupported{a}$" in page.locator("#noteMath").text_content()
    page.click("#close")
    page.click("#book")
    assert page.input_value("#notes") == notes
    with page.expect_download() as pdf:
        page.click("#pdf")
    assert pdf.value.path().read_bytes().startswith(b"%PDF")
    assert not page.all_errors
    page.close()


def test_lab_direct_controls_and_light(browser):
    page = lab_page(browser)
    controls = page.locator("#bench")
    flow = controls.locator("path.current")
    assert flow.count() >= 4
    assert flow.first.evaluate("e=>getComputedStyle(e).animationName") == "flow"
    controls.locator('[data-control="power"]').click()
    assert flow.count() == 0
    assert page.is_disabled("#record")
    page.reload()
    page.wait_for_selector("#bench [data-id]")
    assert flow.count() == 0
    controls.locator('[data-control="power"]').click()

    def drag_control(selector, dx, dy):
        rect = controls.locator(selector).first.bounding_box()
        x = rect["x"] + rect["width"] / 2
        y = rect["y"] + rect["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y + dy, steps=3)
        page.mouse.up()
        return float(page.locator('#inspector [data-setting="0"]').input_value())

    assert drag_control('[data-control="knob"]', 0, -12) > 6
    assert drag_control('[data-control="slide"]', 30, 0) > 15
    controls.locator('[data-control="toggle"]').click()
    assert not flow.count()
    page.click("#undo")
    assert flow.count() > 0
    page.click("#loupe")
    controls.locator("[data-id='2']").hover()
    assert page.is_visible("#magnifyingGlass")
    page.keyboard.press("]")
    assert page.inner_text("#magnifyingGlass b") == "4×"
    page.keyboard.press("m")
    assert not page.is_visible("#magnifyingGlass")
    choose_practical(page, 1)
    controls.locator('[data-control="decade-1"]').click()
    assert page.is_disabled("#record")
    assert "jockey" in page.inner_text("#tip")
    page.click("#undo")
    assert page.is_enabled("#record")
    assert drag_control('[data-control="slide"]', 12, 0) > 50
    choose_practical(page, 19)
    lit = controls.locator(".illumination[data-brightness]")
    initial = lit.evaluate_all("a => a.map(e => +e.dataset.brightness)")
    assert len(initial) == 3 and min(initial) > 0
    controls.locator('[data-control="toggle"]').first.click()
    final = lit.evaluate_all("a => a.map(e => +e.dataset.brightness)")
    assert final[0] == 0 and final[1] > initial[1]
    page.click("#options")
    page.uncheck("#pref-current")
    page.uncheck("#pref-wood")
    assert not flow.count()
    assert "wood" not in (page.get_attribute("#stage", "class") or "")
    assert not page.all_errors
    page.close()


def test_lab_optics_diagrams_and_readings(browser):
    page = lab_page(browser)
    for index in [9, 11]:
        choose_practical(page, index)
        page.click("#opticalDetail")
        assert page.locator("#opticalGraph svg").count() == 1
        page.click("#detailLift")
        assert page.is_disabled("#lightRecord")
        page.click("#findFocus")
        assert "Mark" in page.inner_text("#detailLift")
        page.click("#detailLift")
        page.click("#findFocus")
        assert "marked" in page.inner_text("#lightHelp")
        page.click("#lightRecord")
        page.click("#close")
        assert page.inner_text("#rowCount") == "1"
        if index == 9:
            assert "Coincidence" in page.inner_text("#opticStatus")
        else:
            assert "-60" in page.inner_text("#values")
            # The screen can sit at a virtual image coordinate. It cannot
            # project that image or supply a mark for a second lens.
            page.click("#opticalDetail")
            page.click("#detailLift")
            set_slider(page, "opt-x-0", 43.3)
            set_slider(page, "opt-x-3", 33.2)
            assert "Virtual" in page.inner_text("#lightMessage")
            assert "Mark" not in page.inner_text("#detailLift")
            assert page.is_disabled("#findFocus")
            assert page.is_disabled("#lightRecord")
            page.click("#close")
    choose_practical(page, 12)
    page.click("#opticalDetail")
    set_slider(page, "opt-1-0", 10)
    assert page.is_disabled("#lightRecord")
    assert "internal reflection" in page.inner_text("#lightMessage")
    for angle in [35, 40, 45, 48, 49, 52, 55, 60]:
        set_slider(page, "opt-1-0", angle)
        page.click("#lightRecord")
    page.locator("#lightActions button").last.click()
    assert page.input_value("#x").endswith("i (°)")
    assert page.input_value("#y").endswith("Deviation (°)")
    assert "δmin" in page.inner_text("#fitText")
    assert float(page.input_value("#measured")) == pytest.approx(1.5, abs=0.001)
    page.click("#close")
    choose_practical(page, 27)
    page.click("#opticalDetail")
    assert "5.2 mm" in page.inner_text("#lightMetrics")
    set_slider(page, "opt-1-0", 0.05)
    assert "10.4 mm" in page.inner_text("#lightMetrics")
    assert not page.all_errors
    page.close()


def test_lab_ray_geometry(browser):
    page = lab_page(browser)
    values = page.evaluate("""async () => {
      const {layout,lessons} = await import("./lessons.js");
      const {simulate} = await import("./physics.js");
      const {intensity,minimumDeviation} = await import("./optics.js");
      const bench = i=>layout(lessons[i]);
      const vm = bench(9);
      const r=simulate(vm), needle=vm.parts[0];
      const back=r.lines.filter(l=>l.back);
      vm.parts[2].x+=10;
      const shifted=simulate(vm).optics;
      const lens=bench(10);
      lens.parts[0].x=lens.parts[1].x-60;
      const virtual=simulate(lens);
      lens.parts[0].x-=60;
      const parallel=simulate(lens);
      const concave=simulate(bench(11));
      const prism=bench(12);
      prism.parts[1].p[0]=Math.asin(0.75)*180/Math.PI;
      const p=simulate(prism).optics;
      const slab=simulate(bench(26)).optics;
      return {
        retrace:back.filter(l=>Math.abs(l.X-needle.x)<1e-6&&Math.abs(l.Y-needle.y)<1e-6).length,
        away: shifted.imageX-needle.x,
        virtual:[virtual.optics.virtual, virtual.optics.magnification,virtual.optics.imageDistance],
        parallel:parallel.optics.infinite,
        lens:[concave.optics.virtualObject,concave.optics.imageDistance,concave.optics.magnification],
        prism:[p.i-p.e,p.r+p.r2-p.A,p.deviation*180/Math.PI],
        slab:[slab.deviation,slab.i-slab.e],
        intensity:[intensity(0,5),intensity(2.5,5)],
        noTurn:!minimumDeviation([[30,50],[35,44],[40,40]])
      };
    }""")
    assert values["retrace"] == 2 and abs(values["away"]) > 1
    assert values["virtual"] == pytest.approx([1, 2, -20])
    assert values["parallel"]
    assert values["lens"] == pytest.approx([20, 30, -1.5])
    assert values["prism"] == pytest.approx([0, 0, 2 * math.degrees(math.asin(0.75)) - 60])
    assert values["slab"] == pytest.approx([0, 0])
    assert values["intensity"] == pytest.approx([1, 0])
    assert values["noTurn"]
    assert not page.all_errors
    page.close()


def test_lab_scales_exam_and_saved_work(browser):
    page = lab_page(browser)
    page.click("#options")
    page.check("#pref-realistic")
    page.click("#close")
    page.click('#bench [data-id="6"]')
    page.click("#calibrate")
    page.click("#magnify")
    page.fill("#readScale", "0.5")
    page.click("#testReading")
    assert "Correct" in page.inner_text("#readResult")
    page.click("#close")
    page.click("#record")
    page.click("#exam")
    page.select_option("#duration", "15")
    page.click("#startExam")
    page.wait_for_selector("#timeLeft")
    assert page.locator('[data-panel="tutor"]').is_hidden()
    assert page.locator("#example").count() == 0
    page.click("#viva")
    assert page.locator("fieldset").count() == 5
    page.locator("fieldset input").first.check()
    page.reload()
    page.wait_for_selector("#timeLeft")
    page.click("#viva")
    assert page.locator("fieldset input").first.is_checked()
    page.click("#close")
    page.click("#submitExam")
    page.click("#confirmExam")
    assert "/ 30" in page.inner_text("#marks")
    page.click("#close")
    assert page.inner_text("#rowCount") == "1"
    assert page.locator("[data-panel='tutor']").is_visible()
    page.click("[data-panel='tutor']")
    page.fill("#question", "What if I double the voltage?")
    page.click("#ask button")
    page.wait_for_function("document.querySelector('#conversation').innerText.includes('12')")
    assert "6.0 V" in page.locator('#bench [data-id="0"]').text_content()
    assert not page.all_errors
    page.close()


def test_lab_classroom_transfer(browser):
    teacher = lab_page(browser)
    teacher.click("#classroom")
    teacher.click("#teacherView")
    teacher.click("#newTask")
    teacher.select_option("#taskLesson", "12")
    teacher.fill("#taskNotes", "Plot incidence against deviation.")
    teacher.click("#createTask")
    student = browser.new_page()
    student.goto(teacher.input_value("#taskLink"))
    student.click("#acceptTask")
    assert student.locator("#example").count() == 0
    assert student.is_disabled("#choose")
    for kind in ["ray", "prism", "board", "pins", "pro"]:
        student.click(f'[data-part="{kind}"]')
    student.click("#record")
    student.click("#handIn")
    student.fill("#studentCode", "Student 01")
    with student.expect_download() as work:
        student.click("#downloadWork")
    teacher.set_input_files("#importFile", {
        "name": "work.json", "mimeType": "application/json",
        "buffer": work.value.path().read_bytes(),
    })
    teacher.click("[data-work]")
    teacher.fill("#teacherMark", "7.5")
    teacher.fill("#feedback", "Review your graph.")
    teacher.click("#saveReview")
    with teacher.expect_download() as csv:
        teacher.click("#gradebook")
    gradebook = csv.value.path().read_text(encoding="utf-8")
    assert "Student 01" in gradebook and "7.5" in gradebook and "Review your graph." in gradebook
    assert not teacher.all_errors
    student.close()
    teacher.close()


def test_lab_shared_controls(browser):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = lab_page(browser, context)
    partner = lab_page(browser, context)
    for p in [page, partner]:
        p.click("#classroom")
        p.click("#pairUp")
    page.click("#hostTab")
    partner.click("#joinTab")
    partner.fill("#roomCode", page.input_value("#roomCode"))
    partner.click("#joinRoom")
    page.wait_for_selector("#passControl")
    assert partner.is_disabled("#record")
    page.click("#record")
    partner.wait_for_selector("#rowCount")
    assert partner.inner_text("#rowCount") == "1"
    page.click("#passControl")
    partner.wait_for_selector("#passControl")
    partner.click('#bench [data-control="power"]')
    page.wait_for_function("document.querySelector('#tip').textContent.includes('Turn on')")
    partner.click("#leaveRoom")
    page.wait_for_selector("#keepShared")
    assert not page.all_errors and not partner.all_errors
    context.close()
