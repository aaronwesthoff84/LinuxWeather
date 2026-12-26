"""Check that every map layer uses the same non-grayscale basemap in Chromium."""
import importlib.util
import os
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

spec = importlib.util.spec_from_file_location("playback", Path(__file__).with_name("test-map-playback.py"))
playback = importlib.util.module_from_spec(spec)
spec.loader.exec_module(playback)
URL = os.getenv("WEATHER_URL", "http://127.0.0.1:5181/")

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("CHROME_CHANNEL"))
    page = browser.new_page(viewport={"width": 1200, "height": 900})
    page.clock.set_fixed_time(playback.NOW)
    page.add_init_script(f"({playback.SEED})()")
    tile = Image.new("RGB", (256, 256), (239, 235, 219))
    draw = ImageDraw.Draw(tile)
    draw.rectangle((0, 0, 85, 255), fill=(159, 203, 157))
    draw.rectangle((171, 0, 255, 255), fill=(170, 211, 223))
    data = BytesIO()
    tile.save(data, format="PNG")
    def route(request):
        if urlparse(request.request.url).hostname == "tile.openstreetmap.org":
            request.fulfill(content_type="image/png", body=data.getvalue())
        elif request.request.url.startswith(URL):
            request.continue_()
        else:
            request.abort()
    page.route("**/*", route)
    page.goto(URL)
    page.wait_for_selector(".radar-map .osm-base .leaflet-tile-loaded")
    page.add_style_tag(content=".osm-base .leaflet-tile-loaded {opacity:1!important} .radar-map .leaflet-overlay-pane,.radar-map .leaflet-marker-pane,.radar-map .leaflet-control-container,.radar-error,.radar-loading,.radar-tile-warning {visibility:hidden!important}")
    if os.getenv("WEATHER_TEST_GRAYSCALE"):
        page.add_style_tag(content=".radar-map .osm-base {filter: grayscale(1) invert(1) brightness(1.45) contrast(.59)!important}")
    filters = []
    for layer in ["Precipitation", "Satellite", "Temperature", "Air Quality", "Wind"]:
        page.locator(".layers-button").click()
        page.locator(".layer-menu button").filter(has_text=layer).click()
        page.wait_for_selector(".radar-map .osm-base .leaflet-tile-loaded")
        page.wait_for_timeout(450)
        filters.append(page.locator(".radar-map .osm-base").first.evaluate("e => getComputedStyle(e).filter"))
        img = Image.open(BytesIO(page.locator(".radar-map").first.screenshot())).convert("RGB")
        if os.getenv("WEATHER_TEST_SCREENSHOT"):
            img.save(os.environ["WEATHER_TEST_SCREENSHOT"])
        pixels = img.get_flattened_data() if hasattr(img, "get_flattened_data") else img.getdata()
        colored = sum(max(px)-min(px)>12 for px in pixels) / (img.width*img.height)
        print(layer, filters[-1], f"{colored:.1%} colored pixels", flush=True)
        assert colored > .35, f"{layer}: basemap lost its colors"
    assert len(set(filters)) == 1, "Different filters across map layers"
    browser.close()
