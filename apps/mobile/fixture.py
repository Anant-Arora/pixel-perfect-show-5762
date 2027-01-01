"""Regenerate the read-only December example using P03."""
import json
import runpy
from datetime import date

engine = runpy.run_path('../../backend/app/ledger/facts.py')
account = dict(id='sample',label='Everyday',currency='INR',zone='Asia/Kolkata',scale=2,revision=1,opening_day='2026-12-01',opening_minor=2860000)
rows=[]
for d,merchant,category,value in [
(1,'Studio North','Income',64000),(2,'Willow House','Rent',18500),(4,'Metro','Travel',900),(6,'Fresh Basket','Groceries',2370),(8,'Soundwave','Music',199),(9,'Paper Moon','Books',815),(11,'Cafe Iris','Dining',540),(15,'Soundwave','Music',199),(17,'Trainline','Travel',2450),(22,'Soundwave','Music',199),(26,'Fresh Basket','Groceries',1820),(29,'Soundwave','Music',199),(30,'Basil Kitchen','Dining',1040)]:
    rows.append(dict(id=str(d),txn_date=f'2026-12-{d:02}',minor=value*100,direction='credit' if d==1 else 'debit',category=category,merchant=merchant,transaction_type='income' if d==1 else 'expense',upload_id='example',source_row=d,classification={'source':'rule'}))
end=date(2026,12,31)
imports=[dict(id='example',declared=True,receipt=dict(rows_rejected=0),starts='2026-12-01',ends=str(end))]
reports={}
for start in [1,25]:
    r=engine['reconcile'](account,rows,imports,date(2026,12,start),end,4000000)
    r['candidates']=engine['recurring']([x for x in rows if x['txn_date'] >= str(r['starts'])],end)
    reports[str(r['starts'])]=r
with open('src/sample.json','w') as out:
    json.dump(dict(account=account,rows=rows[::-1],reports=reports),out,default=str)
