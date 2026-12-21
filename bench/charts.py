"""Графики для отчёта из bench/results/*. Запуск: python3 bench/charts.py"""
import json, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
R='bench/results'; OUT='docs/img'
tags=['v0-baseline','v1-memo','v2-virtualization','v3-lazy']
names=['v0 baseline','v1 memo/useMemo/useCallback','v2 + virtualization','v3 + lazy loading']
cols=['#cce3fd','#84b9f3','#338ced','#0e3d7e']
rt={t:json.load(open(f'{R}/{t}/runtime.json'))['median'] for t in tags}
INK='#2b2b2b'; GRID='#e6e6e6'
plt.rcParams.update({'font.size':10,'axes.edgecolor':GRID,'axes.labelcolor':INK,'text.color':INK,'xtick.color':INK,'ytick.color':INK})
def style(ax):
    for s in ['top','right']: ax.spines[s].set_visible(False)
    ax.yaxis.grid(True,color=GRID,lw=.8); ax.set_axisbelow(True)

# 1. worst-case input latency per interaction (log)
sc=[('typing','Type 8 chars\nin search'),('select','Select 10 rows\n(checkboxes)'),('decision','Mark one\nprofile'),('filter','Toggle filter\n(on + off)')]
fig,ax=plt.subplots(figsize=(8,4.2)); w=.2
for i,t in enumerate(tags):
    v=[max(rt[t][s]['maxEventMs'],1) for s,_ in sc]
    b=ax.bar(np.arange(4)+(i-1.5)*w,v,w-.02,color=cols[i],label=names[i])
    if i in (0,3):
        for x,y in zip(np.arange(4)+(i-1.5)*w,v): ax.text(x,y*1.12,f'{y:,.0f}',ha='center',fontsize=7.5)
ax.set_yscale('log'); ax.set_xticks(range(4)); ax.set_xticklabels([n for _,n in sc])
ax.set_ylabel('Worst event latency, ms (log scale)'); ax.set_title('Interaction latency per optimization step (CPU x4, median of 5)',loc='left',fontsize=10.5)
style(ax); ax.legend(frameon=False,fontsize=8,loc='upper center',ncol=2); ax.set_ylim(10,200000)
fig.tight_layout(); fig.savefig(f'{OUT}/fig_latency.png',dpi=170); plt.close()

# 2. row component renders per scenario (baseline vs v1 vs final)
fig,ax=plt.subplots(figsize=(8,3.8)); w=.25
for i,(t,c,n) in enumerate([(tags[0],cols[0],names[0]),(tags[1],cols[2],names[1]),(tags[3],cols[3],names[3])]):
    v=[max(rt[t][s]['renders'].get('ProfileRow',0),0.5) for s,_ in sc]
    ax.bar(np.arange(4)+(i-1)*w,v,w-.02,color=c,label=n)
    for x,y,orig in zip(np.arange(4)+(i-1)*w,v,[rt[t][s]['renders'].get('ProfileRow',0) for s,_ in sc]): ax.text(x,y*1.12,f'{orig:,.0f}',ha='center',fontsize=7.5)
ax.set_yscale('log'); ax.set_xticks(range(4)); ax.set_xticklabels([n for _,n in sc]); ax.set_ylim(.4,2e5)
ax.set_ylabel('ProfileRow renders (log scale)'); ax.set_title('Row re-renders per interaction (5000 profiles)',loc='left',fontsize=10.5)
style(ax); ax.legend(frameon=False,fontsize=8,loc='upper right')
fig.tight_layout(); fig.savefig(f'{OUT}/fig_renders.png',dpi=170); plt.close()

# 3. bundle: initial vs lazy
b0=json.load(open(f'{R}/v0-baseline/bundle.json')); b3=json.load(open(f'{R}/v3-lazy/bundle.json'))
fig,ax=plt.subplots(figsize=(8,2.6))
def stack(y,b):
    left=0
    for c in sorted([c for c in b['chunks'] if c['kind']=='js'],key=lambda c:(not c['initial'],-c['rawKB'])):
        lab='initial' if c['initial'] else 'lazy'
        col='#0e3d7e' if c['initial'] else '#84b9f3'
        ax.barh(y,c['rawKB'],left=left,color=col,edgecolor='white',height=.5)
        if c['rawKB']>60: ax.text(left+c['rawKB']/2,y,f"{c['file'].split('-')[0]}\n{c['rawKB']:.0f} KB",ha='center',va='center',fontsize=7.5,color='white' if c['initial'] else INK)
        left+=c['rawKB']
stack(1,b0); stack(0,b3)
ax.set_yticks([0,1]); ax.set_yticklabels(['v3 lazy\n(initial 401 KB)','v0 baseline\n(initial 814 KB)']); ax.set_xlabel('JavaScript, KB (minified, before gzip)')
ax.set_title('Bundle composition: dark = loaded at start, light = on demand',loc='left',fontsize=10.5)
for s in ['top','right']: ax.spines[s].set_visible(False)
fig.tight_layout(); fig.savefig(f'{OUT}/fig_bundle.png',dpi=170); plt.close()
print('ok')
