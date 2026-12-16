"""Seeded MedMCQA validation sample. Invalid generations count as errors."""
import json,re,sys
from datasets import load_dataset
from med import generate,MODEL,load

ds=load_dataset('openlifescienceai/medmcqa',split='validation').shuffle(seed=42)
n=int(sys.argv[1]) if len(sys.argv)>1 else 100
assert 0<n<=len(ds)
correct=invalid=0
records=[]
for row in ds.select(range(n)):
    options='\n'.join(k.upper()+'. '+row['op'+k] for k in 'abcd')
    answer=generate('Return one answer letter only, A through D.\n'+row['question']+'\n'+options,8)
    pred='ABCD'.index(answer) if re.fullmatch('[ABCD]',answer) else -1
    assert row['cop'] in range(4)
    invalid+=int(pred<0)
    correct+=int(pred==row['cop'])
    records.append([row['id'],pred,row['cop']])
print(json.dumps(dict(model=MODEL,revision=load()[0].config._commit_hash,split='validation',seed=42,
    fingerprint=ds._fingerprint,n=n,accuracy=correct/n,invalid=invalid,records=records)))
