"""Build one PDF report for both Smart Confluence v03.22 vs ONE backtests (2026-12-24):
  Part A = his indicator ported to OUR Node engine (docs/backtests/2026-12-24-smart-confluence-v0322-our-engine-vs-one.md)
  Part B = his own Python engine on our data   (docs/backtests/2026-12-24-smart-confluence-v0322-vs-one.md)
Markdown -> HTML (small built-in converter: headings, lists, tables, code, bold, inline code) -> headless Chrome PDF.
Usage: python -X utf8 make_pdf_report.py [out.pdf]
"""
import html
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
DOCS = os.path.join(ROOT, "docs", "backtests")
PART_A = os.path.join(DOCS, "2026-12-24-smart-confluence-v0322-our-engine-vs-one.md")
PART_B = os.path.join(DOCS, "2026-12-24-smart-confluence-v0322-vs-one.md")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(DOCS, "2026-12-24-smart-confluence-v0322-vs-one-report.pdf")
CHROME = [p for p in (r"C:\Program Files\Google\Chrome\Application\chrome.exe",
                      r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe") if os.path.exists(p)][0]


def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<i>\1</i>", s)
    s = s.replace("🟢", '<span class="g">🟢</span>').replace("🔴", '<span class="r">🔴</span>')
    return s


def md_to_html(md, prefix):
    md = re.sub(r"<!--.*?-->\n?", "", md, flags=re.S)
    lines = md.replace("\r\n", "\n").split("\n")
    out, i, n = [], 0, len(lines)
    while i < n:
        ln = lines[i]
        if not ln.strip():
            i += 1
            continue
        if ln.startswith("```"):
            j = i + 1
            while j < n and not lines[j].startswith("```"):
                j += 1
            out.append("<pre>" + html.escape("\n".join(lines[i + 1:j])) + "</pre>")
            i = j + 1
            continue
        m = re.match(r"(#{1,4}) (.*)", ln)
        if m:
            lvl = len(m.group(1)) + 1          # the part title is h1; the doc's own # becomes h2
            txt = m.group(2)
            if lvl == 2:
                txt = prefix + " · " + txt
            cls = ' class="period"' if re.match(r"(ALL|pre-2020|2020\+)", m.group(2)) else ""
            out.append(f"<h{lvl}{cls}>{inline(txt)}</h{lvl}>")
            i += 1
            continue
        if ln.startswith("|"):
            rows = []
            while i < n and lines[i].startswith("|"):
                rows.append(lines[i])
                i += 1
            cells = [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows]
            head, body = cells[0], [r for r in cells[2:]]
            t = ["<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"]
            for r in body:
                first = r[0]
                cls = ' class="sec"' if first.startswith("**") and all(not c for c in r[1:]) else (
                    ' class="tot"' if first.startswith("**All") or first.startswith("**Net") else (
                        ' class="base"' if first.startswith("**ONE") else ""))
                t.append(f"<tr{cls}>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            out.append("".join(t) + "</tbody></table>")
            continue
        if re.match(r"\s*(- |\d+\. )", ln):
            ordered = bool(re.match(r"\s*\d+\. ", ln))
            items, cur = [], None
            while i < n and lines[i].strip() and (re.match(r"\s*(- |\d+\. )", lines[i]) or lines[i].startswith("  ")):
                m2 = re.match(r"(\s*)(- |\d+\. )(.*)", lines[i])
                if m2:
                    depth = len(m2.group(1)) // 2
                    cur = [depth, m2.group(3)]
                    items.append(cur)
                else:
                    cur[1] += " " + lines[i].strip()
                i += 1
            tag = "ol" if ordered else "ul"
            buf, stack = [], []
            for depth, txt in items:
                while len(stack) < depth + 1:
                    buf.append(f"<{tag if not stack else 'ul'}>")
                    stack.append(tag if not stack else "ul")
                while len(stack) > depth + 1:
                    buf.append(f"</{stack.pop()}>")
                buf.append(f"<li>{inline(txt)}</li>")
            while stack:
                buf.append(f"</{stack.pop()}>")
            out.append("".join(buf))
            continue
        para = []
        while i < n and lines[i].strip() and not re.match(r"(#|\||```|\s*- |\s*\d+\. )", lines[i]):
            para.append(lines[i].strip())
            i += 1
        out.append(f"<p>{inline(' '.join(para))}</p>")
    return "\n".join(out)


SUMMARY = """
<h2>Executive summary</h2>
<p>Two backtests of the friend's latest indicator, <b>Smart Confluence v03.22</b> (AhmedElmasry700/smart-indicator, released
2026-12-22, commit 63e10ea), against our live <b>One Position model (ONE)</b>. Both use OUR data: 101 EGX stocks from
TradingView, dividend-adjusted, up to 2026-12-23. All numbers are on past data both models were built on (in-sample).</p>
<table class="sum"><thead><tr><th></th><th>Part A: OUR engine (the requested test)</th><th>Part B: HIS engine on our data</th></tr></thead><tbody>
<tr><td><b>What runs</b></td><td>His Pine indicator ported 1:1 into our Node backtester, same costs and rules as ONE</td>
<td>His own Python study engine, unmodified, fed our bars instead of his</td></tr>
<tr><td><b>Checked against TradingView</b></td><td>402 of 404 trades identical on 12 stocks (entry and exit day)</td><td>Not applicable (his engine differs from the Pine: own market index, own lock fill)</td></tr>
<tr><td><b>Market index</b></td><td>EGX70EWI (what the indicator reads on TradingView; from 2017)</td><td>His own equal-weight index of 97 stocks (from 2004)</td></tr>
<tr><td><b>Lock exit fill</b></td><td>As the Pine: lock price × 0.997, even on a gap-down open (SC); realistic fill at the open (SC-G, SC-1G)</td><td>His "realistic" lock fill</td></tr>
</tbody></table>

<h3>Headline, all years (from 2002-06), trades across unadjusted restructurings removed</h3>
<table><thead><tr><th>Model</th><th>Won / Lost</th><th>Win rate</th><th>Profit factor</th><th>Total loss</th><th>Net profit</th><th>Net w/o top 5%</th><th>Losing streak</th><th>Max DD</th><th>10-slot CAGR / DD</th></tr></thead><tbody>
<tr class="base"><td><b>ONE (ours)</b></td><td>1,581 / 799</td><td>66.4%</td><td>2.70</td><td>−10,566%</td><td>+17,989%</td><td>8,686%</td><td>15</td><td>−347.7%</td><td>34.5% / −23.7%</td></tr>
<tr class="sec"><td colspan="10">Part A: his indicator on OUR engine</td></tr>
<tr><td>SC (Pine fill)</td><td>2,571 / 1,175</td><td>68.6%</td><td>12.28</td><td>−8,966%</td><td>+101,106%</td><td>355%</td><td>13</td><td>−588.2%</td><td>80.6% / −16.2%</td></tr>
<tr><td>SC-G (gap-aware fill)</td><td>2,112 / 1,500</td><td>58.5%</td><td>10.92</td><td>−9,771%</td><td>+96,973%</td><td>−1,348%</td><td>13</td><td>−795.3%</td><td>76.1% / −23.8%</td></tr>
<tr><td>SC-1G (first buy only, gap fill)</td><td>2,214 / 1,398</td><td>61.3%</td><td>6.12</td><td>−8,951%</td><td>+45,866%</td><td>4,038%</td><td>9</td><td>−429.4%</td><td>44.4% / −18.3%</td></tr>
<tr><td>SC-R (his exits, random entries)</td><td>3,278 / 1,765</td><td>65.0%</td><td>5.98</td><td>−14,890%</td><td>+74,393%</td><td>−7,961%</td><td>10</td><td>−861.1%</td><td>45.8% / −40.7%</td></tr>
<tr class="sec"><td colspan="10">Part B: his own Python engine on our data</td></tr>
<tr><td>SC v03.22</td><td>1,378 / 1,065</td><td>56.4%</td><td>18.30</td><td>−6,698%</td><td>+115,876%</td><td>5,171%</td><td>11</td><td>−543.1%</td><td>56.9% / −16.3%</td></tr>
<tr><td>SC v03.22, no ladder adds</td><td>1,499 / 979</td><td>60.5%</td><td>9.79</td><td>−5,747%</td><td>+50,504%</td><td>9,625%</td><td>10</td><td>−255.3%</td><td>32.9% / −12.1%</td></tr>
<tr><td>SC exits, random entries</td><td>2,375 / 2,396</td><td>50.1%</td><td>7.90</td><td>−15,933%</td><td>+108,668%</td><td>—</td><td>16</td><td>−1,400.6%</td><td>57.9% / −44.5%</td></tr>
</tbody></table>

<h3>Verdict (both tests agree)</h3>
<ul>
<li><b>Win rate:</b> with a fill a trader can actually get, SC wins 56–61%, below ONE's 66.4% and the 65% target. The 68.6% in Part A comes from the Pine's lock fill at a price the stock never traded at on gap-down days.</li>
<li><b>Win size fails:</b> median win +2.5% against median loss −5.1%; about a third of trades win only 0–2%. ONE's median win is +11.4%.</li>
<li><b>Net profit is add-ons plus a few long holds:</b> the top 5% of trades make nearly all of SC's net; removing the Profit Ladder halves it; his exits on random entries still make most of it.</li>
<li><b>Where SC is better: smaller losses.</b> Average loser −7.6% vs −13.3%, about 11% of trades lose more than 10% vs 25% for ONE, shorter losing streaks, smaller drawdown in the 10-position account.</li>
<li><b>Single position, realistic fill (SC-1G):</b> grows faster from 2020 on (the EGP-devaluation run), but before 2020 its typical trade loses money (−315% net without the top 5% vs ONE +4,441%).</li>
<li><b>Open lead:</b> his market pause and 3-losses-in-a-row stock pause, tested as an entry gate on ONE. Not tested yet.</li>
</ul>

<h3>Abbreviations</h3>
<p><b>SC</b> Smart Confluence · <b>SC-G</b> gap-aware lock fill · <b>SC-1G</b> first buy only + gap fill · <b>SC-R</b> random entries with SC exits ·
<b>PF</b> profit factor · <b>DD</b> drawdown · <b>WR</b> win rate · 👑 best net without the top 5% of trades among rows with WR ≥ 58% ·
▲/▼ change vs ONE, 🟢 better / 🔴 worse. Results are summed % per trade, not compounded; 0.30% round-trip cost.</p>
"""

CSS = """
@page { size: A4 landscape; margin: 12mm 10mm 14mm 10mm; }
body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9pt; color: #1b1f24; line-height: 1.35; }
.cover { padding-top: 55mm; page-break-after: always; }
.cover h1 { font-size: 26pt; margin: 0 0 6mm; color: #0b3d91; border: 0; page-break-before: avoid; }
.cover .sub { font-size: 13pt; color: #444; margin-bottom: 10mm; }
.cover .meta { font-size: 10pt; color: #555; }
h1 { font-size: 17pt; color: #0b3d91; border-bottom: 2px solid #0b3d91; padding-bottom: 2mm; page-break-before: always; }
h2 { font-size: 13pt; color: #0b3d91; margin: 5mm 0 2mm; }
h2.period { page-break-before: always; }
h3 { font-size: 10.5pt; margin: 4mm 0 1.5mm; }
p, li { margin: 1mm 0; }
code { font-family: Consolas, monospace; font-size: 8pt; background: #f1f3f5; padding: 0 2px; border-radius: 2px; }
pre { font-family: Consolas, monospace; font-size: 7.6pt; background: #f6f8fa; border: 1px solid #dde1e5; padding: 2mm; white-space: pre-wrap; page-break-inside: avoid; }
table { border-collapse: collapse; width: 100%; margin: 2mm 0 3mm; font-size: 7.6pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #0b3d91; color: #fff; padding: 1.2mm 1.4mm; text-align: left; font-weight: 600; }
td { border-bottom: 1px solid #e1e4e8; padding: 1mm 1.4mm; vertical-align: top; }
tr.base td { background: #eef4ff; }
tr.sec td { background: #f3f4f6; font-weight: 600; }
tr.tot td { background: #fafbfc; font-weight: 600; }
table.sum td:first-child { width: 22%; }
.g, .r { font-size: 7pt; }
"""


def main():
    a = open(PART_A, encoding="utf-8").read()
    b = open(PART_B, encoding="utf-8").read()
    doc = f"""<!doctype html><html><head><meta charset="utf-8"><title>Smart Confluence v03.22 vs ONE</title><style>{CSS}</style></head><body>
<div class="cover"><h1>Smart Confluence v03.22 vs ONE</h1>
<div class="sub">Backtest report on our EGX data: Part A on our own backtest engine, Part B on his engine</div>
<div class="meta">101 EGX stocks, TradingView data, dividend-adjusted, 2001 to 2026-12-23<br>
Friend's indicator: AhmedElmasry700/smart-indicator v03.22 (commit 63e10ea, 2026-12-22)<br>
Our model: One Position model (ONE), live configuration<br>
Report date: 2026-12-24 · information only, all results in-sample · branch research/smart-confluence-v0322</div></div>
<div>{SUMMARY}</div>
<h1>Part A: his indicator on our backtest engine</h1>
{md_to_html(a, "Part A")}
<h1>Part B: his own engine on our data</h1>
{md_to_html(b, "Part B")}
</body></html>"""
    html_path = os.path.splitext(OUT)[0] + ".html"
    tmp_html = os.path.join(os.environ.get("TMPDIR") or HERE, "sc_report.html")
    open(tmp_html, "w", encoding="utf-8").write(doc)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={OUT}",
                    "file:///" + tmp_html.replace("\\", "/")], check=True, capture_output=True, timeout=180)
    print(OUT, os.path.getsize(OUT), "bytes; html", tmp_html, "(not kept:", html_path, ")")


if __name__ == "__main__":
    main()
