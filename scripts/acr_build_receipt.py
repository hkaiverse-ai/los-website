"""Wait for authoritative ACR build metadata after streamed logs finish."""
import argparse,json,re,subprocess,time
SUB='7d6b911f-a222-42ae-89e5-f95bd67389a1'
REGISTRY='leanovaprodacr261209'
REPOSITORY='leanova-website'

def wait_receipt(run_id,tag,fetch,sleep=time.sleep,attempts=30):
    if not re.fullmatch(r'[A-Za-z0-9._-]+',run_id) or not re.fullmatch(r'[a-f0-9]{40}-[1-9][0-9]*-[1-9][0-9]*',tag):
        raise ValueError('Unexpected exact-source build identity')
    for attempt in range(attempts):
        doc=fetch()
        if doc.get('status')=='Succeeded':
            rows=[row for row in doc.get('outputImages',[]) if row.get('repository')==REPOSITORY and row.get('tag')==tag]
            if len(rows)!=1 or not re.fullmatch(r'sha256:[a-f0-9]{64}',rows[0].get('digest','')):
                raise RuntimeError('Successful build metadata did not contain the exact requested output digest')
            return doc,rows[0]['digest']
        if doc.get('status') not in ('Queued','Started','Running'):
            raise RuntimeError('Build metadata reports an unsuccessful or unknown terminal state')
        if attempt+1<attempts:sleep(5)
    raise TimeoutError('Build metadata did not reach verified success within the bounded wait')

def safe_receipt(doc,run_id,tag,digest):
    # Provider run documents can contain registry credentials or opaque tokens.
    # Persist only public build identity, timestamps and the validated output.
    receipt={'runId':run_id,'name':run_id,'status':'Succeeded',
             'outputImages':[{'registry':REGISTRY+'.azurecr.io','repository':REPOSITORY,'tag':tag,'digest':digest}]}
    for key in ('createTime','startTime','finishTime'):
        if key in doc:receipt[key]=doc[key]
    return receipt

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run-id',required=True);parser.add_argument('--tag',required=True);parser.add_argument('--receipt',required=True)
    args=parser.parse_args()
    def fetch():
        result=subprocess.run(['az','acr','task','show-run','--subscription',SUB,'--registry',REGISTRY,'--run-id',args.run_id,'--output','json','--only-show-errors'],check=True,capture_output=True,text=True,timeout=60)
        return json.loads(result.stdout)
    doc,digest=wait_receipt(args.run_id,args.tag,fetch)
    from pathlib import Path
    Path(args.receipt).write_text(json.dumps(safe_receipt(doc,args.run_id,args.tag,digest))+'\n')
    print(digest)
if __name__=='__main__':main()
