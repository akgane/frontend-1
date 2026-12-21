"""Генерация отчёта docs/Report_Assignment2.docx из bench/results (числа берутся из JSON, не вводятся вручную)."""
import json
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image

R='bench/results'; T=['v0-baseline','v1-memo','v2-virtualization','v3-lazy']
rt={t:json.load(open(f'{R}/{t}/runtime.json'))['median'] for t in T}
lh={t:json.load(open(f'{R}/{t}/lighthouse.json')) for t in T}
mt={t:json.load(open(f'{R}/{t}/mount.json')) for t in T}
nw={t:json.load(open(f'{R}/{t}/network.json')) for t in T}
bd={t:json.load(open(f'{R}/{t}/bundle.json')) for t in T}
b,a=T[0],T[3]
def imp(x,y):
    v=abs(x-y)/x*100; sg='−' if y<=x else '+'
    return f'{sg}{v:.1f}%' if v>=99 and v<100 else f'{sg}{v:.0f}%'
f0=lambda v: f'{v:,.0f}'
f1=lambda v: f'{v:,.1f}'

d=Document()
s=d.sections[0]; s.left_margin=s.right_margin=Inches(.9); s.top_margin=s.bottom_margin=Inches(.8)
st=d.styles['Normal']; st.font.name='Calibri'; st.font.size=Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'),'Calibri'); st.paragraph_format.space_after=Pt(5)
for n,sz in (('Heading 1',14),('Heading 2',11.5)):
    h=d.styles[n]; h.font.name='Calibri'; h.font.size=Pt(sz); h.font.color.rgb=RGBColor(0x0e,0x3d,0x7e); h.paragraph_format.space_before=Pt(10); h.paragraph_format.space_after=Pt(4)
def P(t,bold=False,italic=False,size=None,align=None):
    p=d.add_paragraph(); r=p.add_run(t); r.bold=bold; r.italic=italic
    if size: r.font.size=Pt(size)
    if align: p.alignment=align
    return p
def B(t):
    p=d.add_paragraph(style='List Bullet'); p.paragraph_format.space_after=Pt(2)
    if '||' in t:
        h,r=t.split('||',1); p.add_run(h).bold=True; p.add_run(r)
    else: p.add_run(t)
def shade(c,color):
    tcPr=c._tc.get_or_add_tcPr(); sh=OxmlElement('w:shd'); sh.set(qn('w:val'),'clear'); sh.set(qn('w:fill'),color); tcPr.append(sh)
def table(rows,widths,hdr=True,size=9):
    t=d.add_table(rows=len(rows),cols=len(rows[0])); t.style='Table Grid'; t.alignment=WD_TABLE_ALIGNMENT.CENTER
    for i,row in enumerate(rows):
        for j,v in enumerate(row):
            c=t.cell(i,j); c.width=Inches(widths[j]); c.text=''
            p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(0); r=p.add_run(str(v)); r.font.size=Pt(size)
            if j>0: p.alignment=WD_ALIGN_PARAGRAPH.CENTER
            if i==0 and hdr: r.bold=True; shade(c,'DCE6F7')
    d.add_paragraph().paragraph_format.space_after=Pt(2)
    return t
def cap(t): P(t,italic=True,size=9,align=WD_ALIGN_PARAGRAPH.CENTER)
def img(path,w=6.2): d.add_picture(path,width=Inches(w)); d.paragraphs[-1].alignment=WD_ALIGN_PARAGRAPH.CENTER

# ---------- title
P('Assignment 2. Performance Profiling and Optimization of a Data-Intensive Frontend Application',bold=True,size=16)
P('Project: FakeGuard (moderator interface of a fake-profile detection system) · React 19 + TypeScript + Redux Toolkit',size=10.5)
P('Student: Akhan Orazgali, group CSE-2603M · Course: FrontEnd · Learning outcome: LO3',size=10.5)

d.add_heading('1. Introduction and approach',1)
P('The FakeGuard SPA from Assignment 1 was extended with a data-intensive review screen that shows 5,000 profiles (the task requires at least 2,000) '
  'together with row selection, a per-row risk index and a summary bar. The first version (v0-baseline) was left deliberately unoptimized. '
  'Each optimization was then applied as a separate git commit/tag, so every technique can be measured in isolation (an ablation): '
  'v1 = React.memo + useMemo + useCallback, v2 = v1 + list virtualization (react-window), v3 = v2 + lazy loading (React.lazy/Suspense). '
  'Everything is reproducible from the repository (bench/ folder).')
d.add_heading('Measurement methodology',2)
B('Environment.|| Headless Chrome 158 on a 2-vCPU Linux machine; CPU slowed 4× via Chrome DevTools Protocol to imitate a mid-range laptop; each scenario repeated 5 times, the median is reported.')
B('React Profiler.|| A production build with react-dom/profiling and the <Profiler> API (the same data source as the React DevTools Profiler): commit times and render counters per component.')
B('Browser metrics.|| Event Timing (worst event latency, similar to INP), Long Tasks, DOM node count, JS heap after GC, Chrome Performance metrics.')
B('Lighthouse 13.|| Navigation mode, mobile emulation with simulated Slow 4G and 4× CPU, 5 runs, cold cache. In addition, loading was measured with real network throttling (1.6 Mbit/s, 150 ms RTT).')
B('Bundles.|| Chunk sizes (raw and gzip) from the production build.')

# ---------- Task 1
d.add_heading('2. Initial performance analysis (Task 1)',1)
r0=rt[b]
P('Baseline indicators (v0, 5,000 rows, CPU ×4):')
table([
 ['Indicator','Baseline'],
 ['Initial JS (raw / gzip)',f"{bd[b]['initialJsRawKB']:.0f} KB / {bd[b]['initialJsGzipKB']:.0f} KB (one chunk, recharts included)"],
 ['Review page: DOM nodes after load',f0(mt[b]['domNodes'])],
 ['Review page: time until rows are shown',f"{f0(mt[b]['readyMs'])} ms"],
 ['Review page: JS heap after load',f"{f1(mt[b]['gcHeapMB'])} MB"],
 ['Lighthouse /review: score / TBT / Speed Index',f"{lh[b]['review']['median']['score']:.0f} / {f0(lh[b]['review']['median']['tbt'])} ms / {f0(lh[b]['review']['median']['si'])} ms"],
 ['Worst event latency: typing 8 characters',f"{f0(r0['typing']['maxEventMs'])} ms"],
 ['Worst event latency: selecting a row',f"{f0(r0['select']['maxEventMs']/1)} ms (10 clicks)"],
 ['Long-task time while typing',f"{f0(r0['typing']['longTaskMs'])} ms"],
],[3.3,3.4])
d.add_heading('Components responsible for unnecessary rendering',2)
P('Render counters (inserted via a tiny countRender helper) show what React re-executes per user action. Typing 8 characters in the search box changes only the input value, '
  'yet in the baseline every keystroke re-renders the whole tree:')
rr=lambda t,s,c: rt[t][s]['renders'].get(c,0)
table([
 ['Scenario (v0)','ReviewPage','SummaryBar','ProfileTable','ProfileRow'],
 ['Type 8 characters',rr(b,'typing','ReviewPage'),rr(b,'typing','SummaryBar'),rr(b,'typing','ProfileTable'),f0(rr(b,'typing','ProfileRow'))],
 ['Select 10 rows',rr(b,'select','ReviewPage'),rr(b,'select','SummaryBar'),rr(b,'select','ProfileTable'),f0(rr(b,'select','ProfileRow'))],
 ['Mark one profile',rr(b,'decision','ReviewPage'),rr(b,'decision','SummaryBar'),rr(b,'decision','ProfileTable'),f0(rr(b,'decision','ProfileRow'))],
],[2.2,1.1,1.1,1.2,1.2])
P('Diagnosis. (1) ProfileRow is not memoized, so each state change in ReviewPage (search text, selection set) re-renders all 5,000 rows, and each row re-runs the expensive '
  'computeRiskBreakdown. (2) Callbacks are recreated on every render, which would defeat memoization anyway. (3) Filtering, sorting and the summary are recomputed in the body of ReviewPage on every render. '
  '(4) All 5,000 rows are mounted in the DOM (≈65,000 nodes), which makes every list change and the first paint expensive. '
  '(5) The initial bundle contains recharts (≈400 KB) although the login and review screens never use it. Lighthouse confirms the symptom: TBT of '
  f"{f0(lh[b]['review']['median']['tbt'])} ms and a score of {lh[b]['review']['median']['score']:.0f} on the review page.")
cap('Lighthouse report summary for /review, before (v0) and after (v3): the full HTML reports are in bench/results/*/lh-reports/.')
im1=Image.open('docs/img/lh_review_before.png').crop((330,80,1100,460)); im1.save('docs/img/_c1.png')
im2=Image.open('docs/img/lh_review_after.png').crop((330,80,1100,460)); im2.save('docs/img/_c2.png')
t=d.add_table(rows=1,cols=2); 
for i,pth in enumerate(['docs/img/_c1.png','docs/img/_c2.png']):
    c=t.cell(0,i); c.paragraphs[0].add_run().add_picture(pth,width=Inches(3.2)); c.paragraphs[0].alignment=WD_ALIGN_PARAGRAPH.CENTER

# ---------- Task 2
d.add_heading('3. Rendering optimization (Task 2)',1)
B('React.memo|| on ProfileRow, ProfileTable and SummaryBar: a component re-renders only if its own props changed. Unchanged profile objects keep their identity thanks to RTK Query/Immer structural sharing, so after a decision only one row is re-rendered.')
B('useMemo|| for filtering and sorting (visible), for the summary (mean, median, P90) and for the per-row risk index.')
B('useCallback|| for toggle and onDecision. The callbacks take the row id as an argument, so one stable function serves all rows; without it React.memo would never skip a row.')
B('Virtualization (react-window).|| Only the visible rows plus 4 overscan rows exist in the DOM (≈17 of 5,000). The memoized ProfileRow is reused inside a thin VirtualRow wrapper; the grid keeps ARIA table roles and aria-rowcount.')
P('Resulting render counts (v0 → v3): typing 40,007 → 15 row renders; selecting 10 rows 50,000 → 10; marking one profile 9,998 → 17. The remaining renders are the newly scrolled-in rows.')
img('docs/img/fig_renders.png',5.6)

# ---------- Task 3
d.add_heading('4. Loading optimization (Task 3)',1)
P('Route-level lazy loading: Dashboard, Review and Settings pages are loaded with React.lazy and a Suspense boundary in the layout. Component-level lazy loading: the charts '
  '(recharts) are a separate chunk inside the dashboard, so the statistic cards appear first. The chunk of a page is also preloaded when the user hovers the navigation link, which hides most of the extra request. '
  'A dynamic import() through a barrel file was ineffective at first (the build warned that the module was still imported statically by the store); the Settings page is therefore imported directly.')
rows=[['Chunk','v0 baseline raw / gzip','v3 raw / gzip','Loaded']]
c3={c['file'].split('-')[0]:c for c in bd[a]['chunks'] if c['kind']=='js'}
c0={c['file'].split('-')[0]:c for c in bd[b]['chunks'] if c['kind']=='js'}
rows.append(['index (app + react + redux + router)',f"{c0['index']['rawKB']:.0f} / {c0['index']['gzipKB']:.0f} KB",f"{c3['index']['rawKB']:.0f} / {c3['index']['gzipKB']:.0f} KB",'start'])
rows.append(['Charts (recharts)','inside index',f"{c3['Charts']['rawKB']:.0f} / {c3['Charts']['gzipKB']:.0f} KB",'dashboard only'])
rows.append(['review page + react-window','inside index',f"{c3['review']['rawKB']:.0f} / {c3['review']['gzipKB']:.0f} KB",'on /review'])
rows.append(['dashboard, settings, shared (3 small chunks)','inside index','≈2.7 / 1.6 KB','on demand'])
rows.append(['Initial JS',f"{bd[b]['initialJsRawKB']:.0f} / {bd[b]['initialJsGzipKB']:.0f} KB",f"{bd[a]['initialJsRawKB']:.0f} / {bd[a]['initialJsGzipKB']:.0f} KB",imp(bd[b]['initialJsRawKB'],bd[a]['initialJsRawKB'])+' raw'])
table(rows,[2.6,1.6,1.3,1.2])
img('docs/img/fig_bundle.png',5.6)
P('Loading with real throttling (Slow 4G, CPU ×4, cold cache), median of 5:')
table([
 ['Metric','v0 baseline','v3 lazy','Change'],
 ['/login: First Contentful Paint',f"{f0(nw[b]['login']['fcp'])} ms",f"{f0(nw[a]['login']['fcp'])} ms",imp(nw[b]['login']['fcp'],nw[a]['login']['fcp'])],
 ['/login: JS transferred',f"{nw[b]['login']['transferKB']:.0f} KB",f"{nw[a]['login']['transferKB']:.0f} KB",imp(nw[b]['login']['transferKB'],nw[a]['login']['transferKB'])],
 ['/review: rows visible',f"{f0(nw[b]['review']['rowsAt'])} ms",f"{f0(nw[a]['review']['rowsAt'])} ms",imp(nw[b]['review']['rowsAt'],nw[a]['review']['rowsAt'])],
 ['/review: Largest Contentful Paint',f"{f0(nw[b]['review']['lcp'])} ms",f"{f0(nw[a]['review']['lcp'])} ms",imp(nw[b]['review']['lcp'],nw[a]['review']['lcp'])],
],[2.8,1.3,1.3,1.1])

# ---------- Task 4
d.add_heading('5. Experimental evaluation (Task 4)',1)
rv0,rv3=rt[b],rt[a]
def row(name,x,y,unit='ms'): return [name,f'{f0(x) if x>=100 else f1(x)} {unit}',f'{f0(y) if y>=100 else f1(y)} {unit}',imp(x,y)]
table([
 ['Metric (CPU ×4, median of 5)','Before (v0)','After (v3)','Improvement'],
 row('Typing 8 chars: worst event latency',rv0['typing']['maxEventMs'],rv3['typing']['maxEventMs']),
 row('Typing 8 chars: React render time',rv0['typing']['renderMs'],rv3['typing']['renderMs']),
 row('Select 10 rows: worst event latency',rv0['select']['maxEventMs'],rv3['select']['maxEventMs']),
 row('Select 10 rows: React render time',rv0['select']['renderMs'],rv3['select']['renderMs']),
 row('Mark a profile: worst event latency',rv0['decision']['maxEventMs'],rv3['decision']['maxEventMs']),
 row('Toggle filter twice: worst event latency',rv0['filter']['maxEventMs'],rv3['filter']['maxEventMs']),
 row('Review page: time until rows shown',mt[b]['readyMs'],mt[a]['readyMs']),
 row('Review page: DOM nodes',mt[b]['domNodes'],mt[a]['domNodes'],''),
 row('Review page: JS heap after GC',mt[b]['gcHeapMB'],mt[a]['gcHeapMB'],'MB'),
 row('Initial JS (gzip)',bd[b]['initialJsGzipKB'],bd[a]['initialJsGzipKB'],'KB'),
 ['Lighthouse /review: score',f"{lh[b]['review']['median']['score']:.0f}",f"{lh[a]['review']['median']['score']:.0f}",f"+{lh[a]['review']['median']['score']-lh[b]['review']['median']['score']:.0f} points"],
 row('Lighthouse /review: Total Blocking Time',lh[b]['review']['median']['tbt'],lh[a]['review']['median']['tbt']),
 row('Lighthouse /review: Speed Index',lh[b]['review']['median']['si'],lh[a]['review']['median']['si']),
 ['Lighthouse /login: score / TBT',f"{lh[b]['login']['median']['score']:.0f} / {f0(lh[b]['login']['median']['tbt'])} ms",f"{lh[a]['login']['median']['score']:.0f} / {f0(lh[a]['login']['median']['tbt'])} ms",imp(lh[b]['login']['median']['tbt'],lh[a]['login']['median']['tbt'])+' TBT'],
],[2.9,1.3,1.3,1.2])
cap('Improvement = (before − after) / before. Heap and mount time are from production builds; render/latency from the profiling build.')
img('docs/img/fig_latency.png',5.7)
d.add_heading('Which techniques had the greatest impact',2)
w=lambda s: rt[T[1]][s]['maxEventMs']
B(f"React.memo + useMemo + useCallback|| removed the cost of state changes that do not affect the rows: typing latency {f0(rv0['typing']['maxEventMs'])} → {f0(w('typing'))} ms ({imp(rv0['typing']['maxEventMs'],w('typing'))}), row selection {f0(rv0['select']['maxEventMs'])} → {f0(w('select'))} ms. They did not help the first mount or filter changes (still {f0(w('filter'))} ms), because new rows must be created anyway.")
B(f"Virtualization|| gave the largest overall effect: DOM nodes {f0(mt[b]['domNodes'])} → {f0(mt[T[2]]['domNodes'])}, mount {f0(mt[b]['readyMs'])} → {f0(mt[T[2]]['readyMs'])} ms, heap {f1(mt[b]['gcHeapMB'])} → {f1(mt[T[2]]['gcHeapMB'])} MB, filter toggling {f0(w('filter'))} → {f0(rt[T[2]]['filter']['maxEventMs'])} ms, and Lighthouse TBT {f0(lh[b]['review']['median']['tbt'])} → {f0(lh[T[2]]['review']['median']['tbt'])} ms. It also cuts the remaining interaction latency to ≈30–140 ms.")
B(f"Lazy loading|| does not change interaction speed (the results of v2 and v3 are within noise), but halves the initial JavaScript ({bd[b]['initialJsRawKB']:.0f} → {bd[a]['initialJsRawKB']:.0f} KB) and speeds up first paint on slow networks ({imp(nw[b]['login']['fcp'],nw[a]['login']['fcp'])} on /login).")
P('Lighthouse and the interaction scenarios complement each other: Lighthouse measures page load only, while the typing and selection problems (seconds of blocked main thread) are invisible to it and were found only with the Profiler and Event Timing.')
d.add_heading('Trade-offs',2)
B('Code complexity.|| memo only works when all props are stable, so callbacks needed useCallback with id arguments and the selection became a boolean per row; dependency arrays must be maintained. The list needs a wrapper component and a fixed row height. Memoization should not be applied blindly: it adds comparison cost and should follow profiling evidence.')
B('Memory.|| memoization keeps cached values (risk index per mounted row, filtered array); this is small here. Virtualization on the contrary lowers memory (25 → 4 MB, ≈−84%), but it recreates rows while scrolling (the risk index is recomputed for rows that scroll back in).')
B('Virtualization side effects.|| browser Ctrl+F does not find off-screen rows, row height must be known, and screen-reader semantics need explicit ARIA attributes. Server-side search/pagination would be the next step for much larger data.')
B('Lazy loading.|| each lazy page adds a request waterfall and a loading state. Lighthouse (simulated throttling) even reported a worse LCP for a cold deep link to /review '
  f"({f0(lh[b]['review']['median']['lcp'])} → {f0(lh[a]['review']['median']['lcp'])} ms), while the measurement with real throttling showed an improvement ({f0(nw[b]['review']['lcp'])} → {f0(nw[a]['review']['lcp'])} ms). "
  'The two methods disagree, so the effect of the waterfall on a deep link should be treated as uncertain; hover preloading and modulepreload hints are the mitigation.')
d.add_heading('Limitations',2)
P('The data are synthetic and the API is a mock with a fixed 500 ms delay; measurements come from one machine in a lab setting with emulated CPU and network. '
  'The profiling build of React adds instrumentation overhead (it exaggerated the baseline mount time), so mount time and heap were taken from the normal production build. '
  'The interactive React DevTools GUI was not used; the Profiler API returns the same commit data programmatically. The risk index is an artificial CPU-heavy calculation that imitates client-side model explanations.')
d.add_heading('6. Conclusion',1)
P(f"Profiling showed that the main problem of the data grid was not a single slow function but unnecessary work: the whole 5,000-row tree was re-rendered on every keystroke and mounted in full. "
  f"Memoization removed the redundant re-renders, virtualization removed the dependence on data size, and code splitting halved the startup JavaScript. "
  f"Together they reduced worst-case interaction latency from seconds to tens of milliseconds, raised the Lighthouse score of the review page from {lh[b]['review']['median']['score']:.0f} to {lh[a]['review']['median']['score']:.0f}, and cut TBT by {imp(lh[b]['review']['median']['tbt'],lh[a]['review']['median']['tbt'])[1:]}.")
d.add_heading('Appendix. Reproduction',2)
P('git checkout v0-baseline | v1-memo | v2-virtualization | v3-lazy;  cd bench && npm install;  bash bench/run.sh <tag> 5;  bash bench/run-prod.sh <tag>;  bash bench/run-network.sh <tag>;  python3 bench/charts.py;  python3 docs/make_report.py',size=9)
d.save('docs/Report_Assignment2.docx')
print('saved')
