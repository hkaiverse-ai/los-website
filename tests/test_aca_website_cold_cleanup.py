"""Real cold-state counterexamples against the isolated existing release controller."""
import copy,unittest
from unittest.mock import patch
from test_aca_website_release import m,snapshot,CURRENT
class Reply:
    status=200
    def __enter__(self):return self
    def __exit__(self,*args):return False
    def geturl(self):return 'https://leanova.example.azurecontainerapps.io/healthz'
    def read(self,limit):return b'ok'
def cold():
    value,rows=snapshot();rows[0]['properties'].update(runningState='ScaledToZero',replicas=0)
    rows[0]['properties']['template']['scale']={'minReplicas':0,'maxReplicas':2}
    return value,rows
class ColdCleanupTests(unittest.TestCase):
    def setUp(self):
        # Adapt the existing explicit offline HTTP fixtures to the redirect-safe opener.
        from types import SimpleNamespace
        self.opener_patch=patch.object(m.urllib.request,'build_opener',return_value=SimpleNamespace(open=lambda *a,**k:m.urllib.request.urlopen(*a,**k)))
        self.opener_patch.start();self.addCleanup(self.opener_patch.stop)
    def test_cold_eligibility_is_not_accepted_as_running_readiness(self):
        value,rows=cold()
        with self.assertRaises(m.Held):m.inspect(value,rows)
        self.assertEqual(m.inspect(value,rows,allow_scaled_to_zero=True)['serving'],CURRENT)
    def test_cold_current_wakes_once_then_requires_actual_running_with_same_image_and_route(self):
        value,rows=cold();pending=copy.deepcopy(rows);pending[0]['properties']['runningState']='Activating'
        running=copy.deepcopy(rows);running[0]['properties'].update(runningState='Running',replicas=1)
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',side_effect=[rows,pending,running]),patch.object(m.urllib.request,'urlopen',return_value=Reply())as http,patch.object(m,'az')as az:
            result=m.ready_snapshot(sleep=lambda _:None)
        self.assertEqual(result['serving'],CURRENT);self.assertEqual(http.call_count,1);self.assertTrue(http.call_args.args[0].endswith('/healthz'));az.assert_not_called()
        self.assertEqual(rows[0]['properties']['template']['scale']['minReplicas'],0)
    def test_unknown_nonzero_or_coerced_scale_counts_never_receive_wake(self):
        for field,bad in [('minReplicas',None),('minReplicas',1),('minReplicas',False),('minReplicas','0'),('replicas',None),('replicas',1),('replicas',False),('replicas','0')]:
            value,rows=cold();target=rows[0]['properties']['template']['scale']if field=='minReplicas'else rows[0]['properties'];target[field]=bad
            with self.subTest(field=field,bad=bad),patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'urlopen')as http,patch.object(m,'az')as az:
                with self.assertRaises(m.Held):m.ready_snapshot(sleep=lambda _:None)
                http.assert_not_called();az.assert_not_called()
    def test_unknown_identity_health_or_traffic_does_not_receive_a_wake(self):
        for change in ['foreign','new-revision','unhealthy','partial-traffic']:
            value,rows=cold()
            if change=='foreign':value['name']='hkos-prod-api'
            if change=='new-revision':value['properties']['latestRevisionName']='pending'
            if change=='unhealthy':rows[0]['properties']['healthState']='Unhealthy'
            if change=='partial-traffic':value['properties']['configuration']['ingress']['traffic'][0]['weight']=50
            with self.subTest(change=change),patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'urlopen')as http,patch.object(m,'az')as az:
                with self.assertRaises(m.Held):m.ready_snapshot(sleep=lambda _:None)
                http.assert_not_called();az.assert_not_called()
    def test_different_serving_image_after_wake_is_refused_before_cleanup(self):
        value,rows=cold();changed=copy.deepcopy(rows);changed[0]['properties']['runningState']='Running';changed[0]['properties']['template']['containers'][0]['image']='different@sha256:'+'2'*64
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',side_effect=[rows,changed]),patch.object(m.urllib.request,'urlopen',return_value=Reply()),patch.object(m,'az')as az:
            with self.assertRaisesRegex(m.Held,'Serving release changed'):m.ready_snapshot(sleep=lambda _:None)
            az.assert_not_called()
    def test_wake_http_is_bounded_by_original_deadline_and_a_cold_state_never_becomes_success(self):
        value,rows=cold()
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'urlopen',return_value=Reply())as http,patch.object(m.time,'monotonic',side_effect=[0,1,4]),patch.object(m,'az')as az:
            with self.assertRaises(m.Held):m.ready_snapshot(timeout=3,sleep=lambda _:None)
        self.assertEqual(http.call_count,1);self.assertEqual(http.call_args.kwargs['timeout'],2);az.assert_not_called()
    def test_no_wake_after_the_original_deadline_or_after_failed_health_response(self):
        value,rows=cold()
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'urlopen')as http:
            with self.assertRaises(m.Held):m.ready_snapshot(timeout=0)
            http.assert_not_called()
        bad=Reply();bad.status=503
        with patch.object(m,'app',return_value=value),patch.object(m,'revisions',return_value=rows),patch.object(m.urllib.request,'urlopen',return_value=bad),patch.object(m,'az')as az:
            with self.assertRaisesRegex(m.Held,'wake readiness'):m.ready_snapshot(sleep=lambda _:None)
            az.assert_not_called()
