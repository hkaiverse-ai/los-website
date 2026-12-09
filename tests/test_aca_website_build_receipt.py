import importlib.util
from pathlib import Path
import unittest
from unittest.mock import Mock
spec=importlib.util.spec_from_file_location('build_receipt',Path(__file__).resolve().parents[1]/'scripts/acr_build_receipt.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
TAG='a'*40+'-123-1';DIGEST='sha256:'+'b'*64
class ReceiptTests(unittest.TestCase):
    def success(self):return {'status':'Succeeded','outputImages':[{'repository':m.REPOSITORY,'tag':TAG,'digest':DIGEST}]}
    def test_eventually_consistent_running_metadata_is_polled_before_exact_digest(self):
        fetch=Mock(side_effect=[{'status':'Running'},self.success()]);sleep=Mock()
        self.assertEqual(m.wait_receipt('cu5',TAG,fetch,sleep)[1],DIGEST);self.assertEqual(fetch.call_count,2);sleep.assert_called_once_with(5)
    def test_failed_unknown_and_cancelled_states_do_not_wait_or_accept_image(self):
        for status in ['Failed','Canceled',None]:
            sleep=Mock()
            with self.assertRaises(RuntimeError):m.wait_receipt('cu5',TAG,lambda:{'status':status},sleep)
            sleep.assert_not_called()
    def test_in_progress_wait_is_bounded(self):
        fetch=Mock(return_value={'status':'Running'});sleep=Mock()
        with self.assertRaises(TimeoutError):m.wait_receipt('cu5',TAG,fetch,sleep,attempts=2)
        self.assertEqual(fetch.call_count,2);sleep.assert_called_once()
    def test_success_requires_exact_repository_tag_and_unique_digest(self):
        for field,value in [('repository','other'),('tag','latest'),('digest','sha256:invalid')]:
            doc=self.success();doc['outputImages'][0][field]=value
            with self.assertRaises(RuntimeError):m.wait_receipt('cu5',TAG,lambda:doc)
        doc=self.success();doc['outputImages']*=2
        with self.assertRaises(RuntimeError):m.wait_receipt('cu5',TAG,lambda:doc)
    def test_persisted_receipt_excludes_provider_credentials_and_opaque_fields(self):
        import json
        doc=self.success()
        doc.update({'sourceRegistryAuth':{'password':'SECRET-MARKER'},'updateTriggerToken':'SECRET-MARKER','runErrorMessage':'SECRET-MARKER','logArtifact':{'url':'SECRET-MARKER'},'rawSourceUrl':'SECRET-MARKER','unknownFutureField':'SECRET-MARKER','createTime':'2026-12-09T19:00:00Z'})
        doc['outputImages'][0]['futureCredential']='SECRET-MARKER'
        receipt=m.safe_receipt(doc,'cu5',TAG,DIGEST)
        serialized=json.dumps(receipt)
        self.assertNotIn('SECRET-MARKER',serialized)
        for field in ['sourceRegistryAuth','updateTriggerToken','runErrorMessage','logArtifact','rawSourceUrl','unknownFutureField','futureCredential']:self.assertNotIn(field,serialized)
        self.assertEqual(set(receipt),{'runId','name','status','createTime','outputImages'})
        self.assertEqual(set(receipt['outputImages'][0]),{'registry','repository','tag','digest'})
        self.assertEqual(receipt['outputImages'][0]['digest'],DIGEST)
    def test_untrusted_build_identity_is_rejected_before_reading(self):
        fetch=Mock()
        with self.assertRaises(ValueError):m.wait_receipt('cu5;bad',TAG,fetch)
        fetch.assert_not_called()
if __name__=='__main__':unittest.main()
