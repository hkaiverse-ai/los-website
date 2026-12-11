"""Offline cold-health boundary tests; no Azure, sockets or subprocesses."""
import copy
import io
import socket
import urllib.error
import urllib.response
from email.message import Message
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from test_aca_website_release import m, snapshot, CURRENT, NEW, SUFFIX
from test_aca_website_cold_cleanup import cold
URL='https://leanova.example.azurecontainerapps.io/healthz'
class Reply:
    def __init__(self,status=200,body=b'ok',url=URL):self.status=status;self.body=body;self.url=url
    def __enter__(self):return self
    def __exit__(self,*args):return False
    def geturl(self):return self.url
    def read(self,n):return self.body[:n]
class Clock:
    def __init__(self):self.now=0;self.sleeps=[]
    def sleep(self,n):self.sleeps.append(n);self.now+=n
class HealthTests(unittest.TestCase):
    def setUp(self):
        def forbidden(*a,**k):raise AssertionError('Native boundary forbidden')
        for target,name in [(socket,'socket'),(socket,'create_connection'),(m.subprocess,'run')]:
            p=patch.object(target,name,side_effect=forbidden);p.start();self.addCleanup(p.stop)
    def setup(self,http,rows=None,apps=None,clock=None):
        value,coldrows=cold();running=copy.deepcopy(coldrows);running[0]['properties'].update(runningState='Running',replicas=1)
        patches=[patch.object(m,'app',side_effect=apps)if apps else patch.object(m,'app',return_value=value),patch.object(m,'revisions',side_effect=rows or [coldrows,running]),patch.object(m.urllib.request,'build_opener',return_value=SimpleNamespace(open=http)),patch.object(m,'az',side_effect=AssertionError('ARM operation forbidden'))]
        if clock:patches.append(patch.object(m.time,'monotonic',side_effect=lambda:clock.now))
        for p in patches:p.start();self.addCleanup(p.stop)
        return value,coldrows,running
    def test_two_actual_timeouts_then_healthy_with_one_original_deadline(self):
        clock=Clock();calls=[]
        def get(url,timeout):
            calls.append((url,timeout));clock.now+=30 if len(calls)<3 else 1
            if len(calls)<3:raise TimeoutError('synthetic read timeout')
            return Reply()
        value,rows=cold();running=copy.deepcopy(rows);running[0]['properties'].update(runningState='Running',replicas=1)
        self.setup(get,[rows,rows,rows,running],clock=clock)
        self.assertEqual(m.ready_snapshot(sleep=clock.sleep)['serving'],CURRENT)
        self.assertEqual(calls,[(URL,30),(URL,30),(URL,24)]);self.assertEqual(clock.sleeps,[3,3])
    def test_transient_gateway_statuses_recover_but_never_exceed_three_gets(self):
        for code in [502,503,504]:
            with self.subTest(code=code):
                value,rows=cold();running=copy.deepcopy(rows);running[0]['properties'].update(runningState='Running',replicas=1)
                http=Mock(side_effect=[urllib.error.HTTPError(URL,code,'temporary',{},None),Reply(code),Reply()])
                self.setup(http,[rows,rows,rows,running]);self.assertEqual(m.ready_snapshot(sleep=lambda _:None)['serving'],CURRENT);self.assertEqual(http.call_count,3)
    def test_three_timeouts_hold_before_deploy_without_any_writer_retry(self):
        value,rows=cold();http=Mock(side_effect=TimeoutError('synthetic'));self.setup(http,[rows]*3)
        with self.assertRaisesRegex(m.Held,'Pre-write.*exhausted'):m.deploy(NEW,SUFFIX)
        self.assertEqual(http.call_count,3)
    def test_wrong_status_body_or_reported_redirect_never_retries(self):
        for reply in [Reply(201),Reply(301),Reply(404),Reply(body=b'ok-extra'),Reply(body=b' ok'),Reply(body=b'ok\r\n'),Reply(body=b'ok\n\n'),Reply(body=b'ok \n'),Reply(body=b'ok'+b' '*100),Reply(url='https://other.example/healthz')]:
            with self.subTest(status=reply.status,body=reply.body,url=reply.url):
                http=Mock(return_value=reply);self.setup(http)
                with self.assertRaisesRegex(m.Held,'Pre-write.*readiness'):m.ready_snapshot(sleep=lambda _:None)
                self.assertEqual(http.call_count,1)
    def test_real_urllib_redirect_chain_cannot_follow_a_second_host(self):
        real_builder=m.urllib.request.build_opener;seen=[]
        class SyntheticHTTPS(m.urllib.request.HTTPSHandler):
            def https_open(self,req):
                seen.append((req.full_url,req.get_method()));headers=Message();headers['Location']='https://foreign.example/healthz';r=urllib.response.addinfourl(io.BytesIO(b''),headers,req.full_url,302);r.msg='Found';return r
        def build(*handlers):return real_builder(*handlers,SyntheticHTTPS())
        value,rows=cold()
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'build_opener',side_effect=build):
            with self.assertRaisesRegex(m.Held,'redirect refused'):m.ready_snapshot(sleep=lambda _:None)
        self.assertEqual(seen,[(URL,'GET')])
    def test_original_deadline_exhaustion_prevents_another_get(self):
        clock=Clock();calls=[]
        def get(url,timeout):calls.append(timeout);clock.now=91;raise TimeoutError('synthetic')
        self.setup(get,clock=clock)
        with self.assertRaisesRegex(m.Held,'Pre-write.*exhausted'):m.ready_snapshot(sleep=clock.sleep)
        self.assertEqual(calls,[30]);self.assertEqual(clock.sleeps,[])
    def test_successful_http_after_deadline_is_not_ready(self):
        clock=Clock();calls=[]
        def get(url,timeout):calls.append(timeout);clock.now=4;return Reply()
        self.setup(get,clock=clock)
        with self.assertRaisesRegex(m.Held,'Pre-write.*deadline'):m.ready_snapshot(timeout=3,sleep=clock.sleep)
        self.assertEqual(calls,[3])
    def test_metadata_change_between_attempts_holds_before_another_request(self):
        for changed in ['image','traffic','latest','configuration','template','health']:
            with self.subTest(changed=changed):
                value,rows=cold();other=copy.deepcopy(value);nextrows=copy.deepcopy(rows)
                if changed=='image':nextrows[0]['properties']['template']['containers'][0]['image']=NEW
                if changed=='traffic':other['properties']['configuration']['ingress']['traffic'][0]['weight']=50
                if changed=='latest':other['properties']['latestRevisionName']='other'
                if changed=='configuration':other['properties']['configuration']['activeRevisionsMode']='Multiple'
                if changed=='template':nextrows[0]['properties']['template']['containers'][0]['env']=[{'name':'DIFFERENT','value':'synthetic'}]
                if changed=='health':nextrows[0]['properties']['healthState']='Unhealthy'
                http=Mock(side_effect=TimeoutError('synthetic'));self.setup(http,[rows,nextrows],[value,other])
                with self.assertRaisesRegex(m.Held,'Serving release changed'):m.deploy(NEW,SUFFIX)
                self.assertEqual(http.call_count,1)
    def test_regular_running_snapshot_performs_no_health_wake(self):
        value,rows=snapshot();http=Mock(side_effect=AssertionError('No wake for running'))
        self.setup(http,[rows],apps=[value]);self.assertEqual(m.ready_snapshot()['serving'],CURRENT);http.assert_not_called()
    def test_non_timeout_transport_error_is_a_single_prewrite_hold(self):
        http=Mock(side_effect=urllib.error.URLError('synthetic DNS refusal'));self.setup(http)
        with self.assertRaisesRegex(m.Held,'Pre-write.*transport refused'):m.ready_snapshot(sleep=lambda _:None)
        self.assertEqual(http.call_count,1)


class ProductionHealthContractTests(unittest.TestCase):
    def test_actual_node_public_server_health_body_passes_python_cold_readiness(self):
        # The response body/status come from the real production Node server.
        # Only the fixed native destination is remapped to an owned loopback port.
        import json
        import os
        from pathlib import Path
        import select
        import shutil
        import subprocess
        root=Path(__file__).resolve().parents[1]
        node=shutil.which('node')
        self.assertIsNotNone(node)
        source=(root/'public-server.mjs').as_uri()
        script="import {createPublicServer} from "+json.dumps(source)+";const s=createPublicServer();s.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({port:s.address().port,node:process.version})));process.on('SIGTERM',()=>s.close(()=>process.exit(0)));"
        process=subprocess.Popen([node,'--input-type=module','-e',script],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env={'PATH':os.environ['PATH'],'NODE_ENV':'test'})
        try:
            ready,_,_=select.select([process.stdout],[],[],5)
            self.assertTrue(ready,'Owned health server did not start within5seconds')
            info=json.loads(process.stdout.readline())
            self.assertGreaterEqual(int(info['node'].split('.')[0][1:]),22)
            local='http://127.0.0.1:'+str(info['port'])+'/healthz'
            native_open=m.urllib.request.build_opener(m.urllib.request.ProxyHandler({})).open
            observations=[]
            class MappedReply:
                def __init__(self,response):self.response=response;self.status=response.status
                def __enter__(self):return self
                def __exit__(self,*args):self.response.close();return False
                def geturl(self):return URL
                def read(self,n):
                    body=self.response.read(n);observations.append({'status':self.status,'body':body});return body
            def mapped_open(url,timeout):
                self.assertEqual(url,URL)
                self.assertGreater(timeout,0);self.assertLessEqual(timeout,30)
                return MappedReply(native_open(local,timeout=min(timeout,5)))
            value,rows=cold();running=copy.deepcopy(rows);running[0]['properties'].update(runningState='Running',replicas=1)
            with patch.object(m,'app',return_value=value),patch.object(m,'revisions',side_effect=[rows,running]),patch.object(m.urllib.request,'build_opener',return_value=SimpleNamespace(open=mapped_open)),patch.object(m,'az',side_effect=AssertionError('No ARM operation')):
                result=m.ready_snapshot(sleep=lambda _:None)
            self.assertEqual(result['serving'],CURRENT)
            self.assertEqual(observations,[{'status':200,'body':b'ok\n'}])
        finally:
            process.terminate()
            try:process.wait(timeout=5)
            except subprocess.TimeoutExpired:process.kill();process.wait(timeout=5)
            process.stdout.close();process.stderr.close()
        self.assertEqual(process.returncode,0)
