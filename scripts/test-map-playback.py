"""Offline map regression suite. Run against Vite with Python Playwright and Chromium."""

import os
import time
from datetime import UTC, datetime, timedelta
from io import BytesIO
from urllib.parse import parse_qs, urlparse

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

NOW = datetime(2026, 12, 25, 15, 0, tzinfo=UTC)
URL = os.getenv("WEATHER_URL", "http://127.0.0.1:5181/")
SEED = """() => {
  const iso = hours => new Date(Date.UTC(2026,11,25,hours)).toISOString();
  const current = {time:iso(15), weatherCode:0,isDay:true,temperature:28,humidity:62,
    feelsLike:21,pressure:1021,windDirection:265,windSpeed:7,windGusts:15,visibility:37000,
    dewPoint:16,precipitation:0,cloudCover:3};
  const data = {current,todayHigh:36,todayLow:20,timezone:'UTC',
    hourly:Array.from({length:62},(_,i)=>({...current,time:iso(i),apparentTemperature:26,
      precipProbability:0,uvIndex:0})),
    daily:Array.from({length:10},(_,i)=>({date:iso(i*24),sunrise:iso(i*24+7),sunset:iso(i*24+18),
      weatherCode:0,tempMin:20,tempMax:36,windMax:6+i,windGustsMax:10+i,uvIndexMax:3,precipProbabilityMax:i*5}))};
  const state = {cities:[{id:'a',latitude:42.5,longitude:-70.5,name:'Test',isCurrent:true}],
    selectedId:'a',weatherByCity:{a:{status:'ready',data,lastUpdated:Date.parse(iso(15))}},
    airQualityByCity:{},
    settings:{showRadar:true,radarLayer:'satellite',autoRefreshMinutes:0,reducedMotion:false}};
  localStorage.setItem('linux-weather-state-v1',JSON.stringify({version:4,state}));
}"""


def image(width, height, minutes):
    buf = BytesIO()
    cloud = Image.new("L", (width, height), 120)
    x = width // 2 - minutes // 5
    y = height // 2
    ImageDraw.Draw(cloud).ellipse((x - 26, y - 26, x + 26, y + 26), fill=225)
    cloud.save(buf, format="PNG")
    return buf.getvalue()


def run(browser):
    page = browser.new_page(viewport={"width": 1200, "height": 800})
    page.clock.set_fixed_time(NOW)
    if os.getenv("WEATHER_SOFTWARE"):
        page.add_init_script("""{
          const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type==="webgl2"?null:get.call(this,type,...args);
          };
        }""")
    page.add_init_script("(" + SEED + ")()")
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    fail = False
    radar_requests = set()

    def respond(route):
        url = urlparse(route.request.url)
        if url.netloc == urlparse(URL).netloc:
            return route.continue_()
        if url.hostname == "air-quality-api.open-meteo.com":
            return route.fulfill(json={"current": {"us_aqi": 39, "us_aqi_pm2_5": 39}})
        if url.hostname == "api.rainviewer.com":
            past = [
                {"time": int(NOW.timestamp()) - m * 60, "path": "/radar/" + str(m)}
                for m in range(120, -1, -10)
            ]
            return route.fulfill(
                json={
                    "host": "https://tilecache.rainviewer.com",
                    "radar": {"past": past},
                }
            )
        if url.hostname == "tilecache.rainviewer.com":
            minute = int(url.path.split("/")[2])
            if minute not in radar_requests:
                radar_requests.add(minute)
                if minute == 70:
                    time.sleep(1.2)
            tile = Image.new("RGBA", (256, 256))
            ImageDraw.Draw(tile).ellipse(
                (5 + minute, 10, 160 + minute, 205), fill=(80, 150, 255, 210)
            )
            data = BytesIO()
            tile.save(data, format="PNG")
            return route.fulfill(
                content_type="image/png",
                body=data.getvalue(),
                headers={"Access-Control-Allow-Origin": "*"},
            )
        if url.hostname == "nowcoast.noaa.gov":
            query = parse_qs(url.query)
            if query["request"] == ["GetCapabilities"]:
                scans = ",".join(
                    (NOW - timedelta(minutes=m)).isoformat() for m in range(100, -1, -5)
                )
                return route.fulfill(
                    body="<Layer><Name>goes_longwave_imagery</Name>"
                    '<Dimension name="time">' + scans + "</Dimension></Layer>"
                )
            minutes = (NOW - datetime.fromisoformat(query["time"][0])).seconds // 60
            requests.append(minutes)
            if fail:
                return route.fulfill(status=429)
            time.sleep(0.12)
            return route.fulfill(
                content_type="image/png",
                body=image(int(query["width"][0]), int(query["height"][0]), minutes),
            )
        if url.hostname and url.hostname.endswith("tile.openstreetmap.org"):
            return route.fulfill(content_type="image/png", body=image(256, 256, 0))
        return route.abort()

    page.route("**/*", respond)
    page.set_default_timeout(5000)
    page.goto(URL)
    slider = page.locator(".radar-scrub")
    scan = page.locator(".satellite-scan").last
    source = page.locator(".radar-time small")

    def ready(label):
        page.wait_for_function(
            "label=>document.querySelector('.radar-time small')?.textContent===label",
            arg=label,
        )
        scan.wait_for(state="attached")

    ready("GOES IR")
    assert page.locator(".hourly .forecast-trend").count() == 0
    assert (
        "39" in page.get_by_role("button", name="Open Air Quality details").inner_text()
    )
    assert page.locator(".radar-map .map-reading").evaluate("""el=>{
        const r=document.createRange();r.selectNodeContents(el);
        const a=r.getBoundingClientRect(),b=el.getBoundingClientRect();
        return Math.abs(a.x+a.width/2-b.x-b.width/2)<1 && Math.abs(a.y+a.height/2-b.y-b.height/2)<1;
    }""")
    modes = page.locator(".hourly-mode-toggle button")
    modes.nth(1).click()
    assert page.locator(".chance-track").count() == 10
    assert (
        page.locator(".chance-track .range-fill").last.evaluate("e=>e.style.width")
        == "45%"
    )
    modes.nth(2).click()
    assert page.locator(".wind-value").last.inner_text() == "15"
    assert page.locator(".gust-value").last.inner_text() == "19"
    modes.first.click()
    for attempt in ["cold", "warm"]:
        start = time.monotonic()
        count = len(requests)
        slider.press("Home")
        page.wait_for_function(
            "stamp=>document.querySelector('.satellite-scan:last-child')?.dataset.scan===stamp",
            arg=str(int((NOW.timestamp() - 5400) * 1000)),
        )
        print(attempt, "history", round(1000 * (time.monotonic() - start)), "ms")
        if attempt == "warm":
            assert len(requests) == count
        slider.press("End")
        ready("Projected clouds")
    assert page.locator(".region-colors").count() == 0
    page.locator(".expand").click()
    page.wait_for_timeout(800)
    ready("Projected clouds")
    for path in ["in"] * 4 + ["out"] * 7:
        page.locator(".leaflet-control-zoom-" + path).click()
        page.wait_for_timeout(500)
        ready("Projected clouds")
        assert scan.evaluate("""el=>{
          const r=el.getBoundingClientRect(),m=el.closest('.radar-map').getBoundingClientRect();
          return r.left<=m.left+1 && r.top<=m.top+1 && r.right>=m.right-1 && r.bottom>=m.bottom-1
            && el.getContext('2d').getImageData(el.width/2,el.height/2,1,1).data[3]>0;
        }"""), "Satellite image is misaligned"
    slider.press("Home")
    ready("GOES IR")
    page.evaluate("""()=>{
      window.gaps=[];
      window.monitor=setInterval(()=>{
        if(!document.querySelector('.satellite-scan') || document.querySelector('.radar-loading'))
          window.gaps.push([document.querySelector('.radar-scrub').value,
            document.querySelector('.radar-time small').textContent,!!document.querySelector('.satellite-scan')]);
      },16)
    }""")
    page.locator(".radar-btn").click()
    page.wait_for_function(
        "()=>document.querySelector('.radar-scrub').value==='60'", timeout=25000
    )
    page.locator(".radar-btn").click()
    gaps = page.evaluate("()=>{clearInterval(monitor);return gaps}")
    assert not gaps, (len(gaps), gaps[:4], gaps[-4:])
    ready("Projected clouds")
    fail = True
    page.locator(".expand").click()
    page.locator(".leaflet-control-zoom-in").click()
    page.wait_for_function(
        "()=>document.querySelector('.radar-time small').textContent==='Cloud model'"
    )
    assert source.inner_text() == "Cloud model"
    page.locator(".layers-button").click()
    page.locator(".layer-menu button").filter(has_text="Wind").click()
    count = len(requests)
    page.locator(".leaflet-control-zoom-in").click()
    page.wait_for_timeout(650)
    assert len(requests) == count and scan.count() == 0
    page.locator(".layers-button").click()
    page.locator(".layer-menu button").filter(has_text="Precipitation").click()
    page.locator(".expand").click()
    page.wait_for_selector(".radar-scan")
    slider.press("Home")
    page.wait_for_function(
        "stamp=>document.querySelector('.radar-scan:last-child')?.dataset.scan===stamp",
        arg=str(int((NOW.timestamp() - 5400) * 1000)),
    )
    page.evaluate("""()=>{
      window.motion=new Set();window.missing=0; window.blended=0; window.seen=new Set();
      window.monitor=setInterval(()=>{
        const scans=[...document.querySelectorAll('.radar-scan')].filter(el=>getComputedStyle(el).visibility!=='hidden');
        const alpha=scans.map(el=>Number(getComputedStyle(el).opacity));
        if(alpha.reduce((a,b)=>a+b,0)<.95 || document.querySelector('.radar-loading'))window.missing++;
        if(alpha.some(a=>a>.05 && a<.95))window.blended++;
        for(const el of scans){window.seen.add(el.dataset.scan);if(el.dataset.interpolated)motion.add(el.dataset.scan)}
      },16)
    }""")
    page.locator(".radar-btn").click()
    page.wait_for_function(
        "()=>seen.size>=16 && document.querySelector('.radar-scrub').value==='-90'",
        timeout=30000,
    )
    page.locator(".radar-btn").click()
    missing, blended = page.evaluate(
        "()=>{clearInterval(monitor);return [missing,blended]}"
    )
    print("Radar playback", missing, "gaps,", blended, "blended samples")
    print("Motion transitions", page.evaluate("motion.size"))
    assert page.evaluate("motion.size") >= 5
    assert missing == 0 and blended > 100
    assert not errors, errors
    print("PASS: playback, projected clouds, zoom, throttling, layer teardown")


if __name__ == "__main__":
    with sync_playwright() as pl:
        run(pl.chromium.launch(channel=os.getenv("CHROME_CHANNEL")))
