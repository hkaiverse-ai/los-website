"""Offline ACA release/retirement contracts. No Azure or network calls."""
import copy
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('aca_site', ROOT / 'scripts/aca_website_release.py')
m = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(m)
IMAGE = m.REGISTRY + '/leanova-website@sha256:' + 'a' * 64
NEW = m.REGISTRY + '/leanova-website@sha256:' + 'b' * 64
SUFFIX = 'rel-aaaaaaaaaaaa-123-1'
CURRENT = m.APP + '--old'
CANDIDATE = m.APP + '--' + SUFFIX


def snapshot():
    app = {'name': m.APP, 'properties': {
        'latestReadyRevisionName': CURRENT, 'latestRevisionName': CURRENT,
        'configuration': {'activeRevisionsMode': 'Single', 'ingress': {
            'fqdn': 'leanova.example.azurecontainerapps.io',
            'traffic': [{'latestRevision': True, 'weight': 100}]}}}}
    rows = [{'name': name, 'properties': {'active': True, 'healthState': 'Healthy',
             'runningState': 'Running', 'template': {'containers': [{'image': IMAGE}]}}}
            for name in [CURRENT, m.APP+'--old-idle', m.APP+'--labelled']]
    app['properties']['configuration']['ingress']['traffic'].append(
        {'revisionName': m.APP+'--labelled', 'weight': 0, 'label': 'rollback'})
    return app, rows


class GuardTests(unittest.TestCase):
    def setUp(self):
        # Adapt the existing explicit offline HTTP fixtures to the redirect-safe opener.
        from types import SimpleNamespace
        self.opener_patch=patch.object(m.urllib.request,'build_opener',return_value=SimpleNamespace(open=lambda *a,**k:m.urllib.request.urlopen(*a,**k)))
        self.opener_patch.start();self.addCleanup(self.opener_patch.stop)
    def test_release_markers_match_the_actual_host_entry_files(self):
        for host, marker in m.HOST_ROUTES.items():
            page = host.split('.')[0] + '.html'
            self.assertIn(marker, (ROOT / page).read_text(), host)

    def test_previous_inventory_contract_is_rollback_only(self):
        value, _ = snapshot()
        def response(url, timeout):
            class Reply:
                status = 200
                def __enter__(self): return self
                def __exit__(self, *args): return False
                def geturl(self): return url
                def read(self, limit):
                    if url.endswith('/healthz'): return b'ok'
                    if 'inventory.leanovaopexsolutions.com' in url:
                        return b'Know your stock. workspace-engine.js'
                    return m.HOST_ROUTES.get(url.split('/')[2], 'Lean consulting').encode()
            return Reply()
        with patch.object(m, 'app', return_value=value), patch.object(m.urllib.request, 'urlopen', side_effect=response):
            with self.assertRaises(m.Held):
                m.route_checks('leanova.example.azurecontainerapps.io')
            result = m.route_checks('leanova.example.azurecontainerapps.io', allow_previous_inventory=True)
        self.assertIn('inventory.leanovaopexsolutions.com', result['verified_https_hosts'])

    def test_revision_history_is_requested_after_deactivation(self):
        with patch.object(m, 'az', return_value=[]) as az:
            self.assertEqual(m.revisions(), [])
        self.assertEqual(az.call_args.args[0][:3], ['containerapp', 'revision', 'list'])
        self.assertIn('--all', az.call_args.args[0])

    def test_single_latest_route_resolves_and_labelled_revision_is_protected(self):
        state = m.inspect(*snapshot())
        self.assertEqual(state['serving'], CURRENT)
        self.assertEqual(state['candidates'], [m.APP+'--old-idle'])
        self.assertEqual(state['protected'], [m.APP+'--labelled'])

    def test_healthy_at_max_scale_is_a_valid_serving_state(self):
        value, rows = snapshot()
        rows[0]['properties']['runningState'] = 'RunningAtMaxScale'
        self.assertEqual(m.inspect(value, rows)['serving'], CURRENT)

    def test_stopped_healthy_serving_revision_is_woken_without_scale_mutation(self):
        value, stopped = snapshot()
        running = copy.deepcopy(stopped)
        stopped[0]['properties']['runningState'] = 'Stopped'
        class Reply:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def geturl(self): return 'https://leanova.example.azurecontainerapps.io/healthz'
            def read(self, limit): return b'ok'
        with patch.object(m, 'app', return_value=value), patch.object(m, 'revisions', side_effect=[stopped, running]), patch.object(m.urllib.request, 'urlopen', return_value=Reply()) as http, patch.object(m, 'az') as az:
            self.assertEqual(m.ready_snapshot()['serving'], CURRENT)
        self.assertEqual(http.call_args.args[0], 'https://leanova.example.azurecontainerapps.io/healthz')
        az.assert_not_called()

    def test_unknown_running_state_is_never_woken_or_accepted(self):
        value, rows = snapshot()
        rows[0]['properties']['runningState'] = None
        with patch.object(m, 'app', return_value=value), patch.object(m, 'revisions', return_value=rows), patch.object(m.urllib.request, 'urlopen') as http:
            with self.assertRaises(m.Held): m.ready_snapshot(timeout=0)
        http.assert_not_called()

    def test_transient_unknown_state_is_reobserved_without_waking_or_mutation(self):
        value, rows = snapshot()
        pending = copy.deepcopy(rows)
        pending[0]['properties']['runningState'] = None
        with patch.object(m, 'app', return_value=value), patch.object(m, 'revisions', side_effect=[pending, rows]), patch.object(m.urllib.request, 'urlopen') as http, patch.object(m, 'az') as az:
            result = m.ready_snapshot(sleep=lambda _: None)
        self.assertEqual(result['serving'], CURRENT)
        http.assert_not_called()
        az.assert_not_called()

    def test_transient_unknown_after_a_verified_wake_waits_for_known_ready_state(self):
        value, rows = snapshot()
        stopped = copy.deepcopy(rows)
        stopped[0]['properties']['runningState'] = 'Stopped'
        pending = copy.deepcopy(rows)
        pending[0]['properties']['runningState'] = None
        class Reply:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def geturl(self): return 'https://leanova.example.azurecontainerapps.io/healthz'
            def read(self, limit): return b'ok'
        with patch.object(m, 'app', return_value=value), patch.object(m, 'revisions', side_effect=[stopped, pending, rows]), patch.object(m.urllib.request, 'urlopen', return_value=Reply()) as http, patch.object(m, 'az') as az:
            result = m.ready_snapshot(sleep=lambda _: None)
        self.assertEqual(result['serving'], CURRENT)
        self.assertEqual(http.call_count, 1)
        az.assert_not_called()

    def test_unknown_mode_new_revision_or_bad_health_refuses(self):
        for kind in ['mode', 'ready', 'health', 'weight', 'app']:
            app, rows = snapshot()
            if kind == 'mode': app['properties']['configuration']['activeRevisionsMode'] = 'Multiple'
            if kind == 'ready': app['properties']['latestRevisionName'] = 'reconciling'
            if kind == 'health': rows[0]['properties']['healthState'] = 'Unhealthy'
            if kind == 'weight': app['properties']['configuration']['ingress']['traffic'][0]['weight'] = None
            if kind == 'app': app['name'] = 'hkos-prod-api'
            with self.subTest(kind=kind), self.assertRaises(m.Held): m.inspect(app, rows)

    def test_unknown_revision_activity_or_labels_refuses(self):
        for kind in ['activity', 'label', 'duplicate']:
            app, rows = snapshot()
            if kind == 'activity': rows[1]['properties']['active'] = None
            if kind == 'label': app['properties']['configuration']['ingress']['traffic'][1]['label'] = False
            if kind == 'duplicate': rows.append(copy.deepcopy(rows[0]))
            with self.subTest(kind=kind), self.assertRaises(m.Held): m.inspect(app, rows)

    def test_no_mutation_when_mode_is_not_single(self):
        app, rows = snapshot()
        app['properties']['configuration']['activeRevisionsMode'] = 'Multiple'
        with patch.object(m, 'app', return_value=app), patch.object(m, 'revisions', return_value=rows), patch.object(m, 'az') as az:
            with self.assertRaises(m.Held): m.cleanup()
            az.assert_not_called()

    def test_cleanup_rereads_labels_at_each_write_edge(self):
        initial, rows = snapshot()
        fresh = copy.deepcopy(initial)
        fresh['properties']['configuration']['ingress']['traffic'].append(
            {'revisionName': m.APP+'--old-idle', 'weight': 0, 'label': 'new-reference'})
        with patch.object(m, 'app', side_effect=[initial, fresh]), patch.object(m, 'revisions', return_value=rows), patch.object(m, 'az') as az:
            receipt = m.cleanup()
            self.assertEqual(receipt['deactivated'], [])
            az.assert_not_called()

    def test_cleanup_deactivates_only_idle_and_confirms_zero_replicas(self):
        app, rows = snapshot()
        changes = []
        def command(args):
            changes.append(args)
            if args[:3] == ['containerapp','revision','deactivate']:
                next(r for r in rows if r['name'] == args[args.index('--revision')+1])['properties']['active'] = False
                return None
            if args[:3] == ['containerapp','replica','list']: return []
            raise AssertionError(args)
        with patch.object(m,'app',side_effect=lambda:copy.deepcopy(app)), patch.object(m,'revisions',side_effect=lambda:copy.deepcopy(rows)), patch.object(m,'az',side_effect=command):
            receipt = m.cleanup()
        self.assertEqual(receipt['deactivated'], [m.APP+'--old-idle'])
        self.assertEqual(len(changes), 2)
        self.assertTrue(all('--subscription' in c and m.SUBSCRIPTION in c for c in changes))
        self.assertFalse(any('delete' in c or '--min-replicas' in c for c in changes))

    def test_unknown_write_is_not_retried(self):
        app, rows = snapshot()
        with patch.object(m,'app',return_value=app), patch.object(m,'revisions',return_value=rows), patch.object(m,'az',side_effect=RuntimeError('unknown')) as az:
            with self.assertRaises(RuntimeError):m.cleanup()
            self.assertEqual(az.call_count,1)

    def test_post_release_retirement_refuses_a_different_serving_image(self):
        app, rows = snapshot()
        with patch.object(m,'app',return_value=app), patch.object(m,'revisions',return_value=rows), patch.object(m,'az') as az:
            with self.assertRaises(m.Held):
                m.cleanup(expected_serving=CANDIDATE,expected_image=NEW)
            az.assert_not_called()

    def test_deploy_requires_dedicated_digest_before_any_azure_read(self):
        with patch.object(m,'app') as app:
            for image in ['registry.example/app:latest',IMAGE.replace('sha256:','tag:')]:
                with self.assertRaises(m.Held):m.deploy(image,SUFFIX)
            app.assert_not_called()

    def test_failed_route_restores_exact_previous_digest_and_verifies(self):
        before, rows = snapshot()
        owned = copy.deepcopy(before)
        owned['properties']['latestRevisionName'] = CANDIDATE
        reads = [before, owned]
        with patch.object(m,'app',side_effect=reads), patch.object(m,'revisions',return_value=rows), patch.object(m,'az') as az, patch.object(m,'wait_ready',return_value={'fqdn':'leanova.example.azurecontainerapps.io'}), patch.object(m,'route_checks',side_effect=[RuntimeError('bad route'),None]) as route:
            with self.assertRaisesRegex(m.Held,'previous image restored'):m.deploy(NEW,SUFFIX)
            self.assertEqual(az.call_count,2)
            self.assertIn(IMAGE,az.call_args_list[1].args[0])
            self.assertEqual(route.call_count,2)

    def test_concurrent_revision_never_receives_rollback_write(self):
        before, rows = snapshot()
        changed = copy.deepcopy(before)
        changed['properties']['latestRevisionName'] = 'some-other-release'
        with patch.object(m,'app',side_effect=[before,changed]), patch.object(m,'revisions',return_value=rows), patch.object(m,'az') as az, patch.object(m,'wait_ready',side_effect=m.Held('timeout')):
            with self.assertRaisesRegex(m.Held,'concurrent'):m.deploy(NEW,SUFFIX)
            self.assertEqual(az.call_count,1)

    def test_https_routes_verify_default_and_services_without_unbound_apex(self):
        value, _ = snapshot()
        calls = []
        def response(url, timeout):
            calls.append(url)
            class Reply:
                status = 200
                def __enter__(self): return self
                def __exit__(self, *args): return False
                def geturl(self): return url
                def read(self, limit):
                    if url.endswith('/healthz'): return b'ok\n'
                    host = url.split('/')[2]
                    return m.HOST_ROUTES.get(host, 'Lean consulting').encode()
            return Reply()
        with patch.object(m, 'app', return_value=value), patch.object(m.urllib.request, 'urlopen', side_effect=response):
            receipt = m.route_checks('leanova.example.azurecontainerapps.io')
        self.assertEqual(receipt['main_domain_pending'], list(m.MAIN_HOSTS))
        self.assertEqual(len(calls), 5)
        for host in m.HOST_ROUTES:
            self.assertIn('https://' + host + '/', calls)
        self.assertNotIn('https://leanovaopexsolutions.com/', calls)

    def test_bound_apex_and_www_are_verified_using_their_real_https_hosts(self):
        value, _ = snapshot()
        value['properties']['configuration']['ingress']['customDomains'] = [
            {'name': host, 'bindingType': 'SniEnabled', 'certificateId': '/certificate'}
            for host in m.MAIN_HOSTS]
        def response(url, timeout):
            class Reply:
                status = 200
                def __enter__(self): return self
                def __exit__(self, *args): return False
                def geturl(self): return url
                def read(self, limit):
                    return b'ok' if url.endswith('/healthz') else m.HOST_ROUTES.get(url.split('/')[2], 'Lean consulting').encode()
            return Reply()
        with patch.object(m, 'app', return_value=value), patch.object(m.urllib.request, 'urlopen', side_effect=response) as http:
            receipt = m.route_checks('leanova.example.azurecontainerapps.io')
        self.assertEqual(receipt['main_domain_pending'], [])
        for host in m.MAIN_HOSTS:
            self.assertIn('https://' + host + '/', [call.args[0] for call in http.call_args_list])

    def test_required_service_route_failure_is_not_downgraded_to_pending_dns(self):
        value, _ = snapshot()
        def response(url, timeout):
            if 'sales.leanovaopexsolutions.com' in url:
                raise RuntimeError('service unavailable')
            class Reply:
                status = 200
                def __enter__(self): return self
                def __exit__(self, *args): return False
                def geturl(self): return url
                def read(self, limit): return b'Lean consulting'
            return Reply()
        with patch.object(m, 'app', return_value=value), patch.object(m.urllib.request, 'urlopen', side_effect=response) as http:
            with self.assertRaises(RuntimeError):
                m.route_checks('leanova.example.azurecontainerapps.io')
        self.assertEqual(http.call_count, 2)

    def test_workflows_share_exclusion_identity_and_cleanup_script(self):
        deploy=(ROOT/'.github/workflows/azure-deploy.yml').read_text()
        daily=(ROOT/'.github/workflows/website-revision-cleanup.yml').read_text()
        for text in [deploy,daily]:
            self.assertIn('group: leanova-website-production',text)
            self.assertIn('environment: production',text)
            self.assertIn('a03fd15d-b2fd-45bf-ad2b-9357f9c20db7',text)
            self.assertIn('scripts/aca_website_release.py',text)
            self.assertNotIn('azure/webapps-deploy',text)
        self.assertIn('cron:',daily)
        self.assertIn('sha256:', (ROOT/'scripts/aca_website_release.py').read_text())


    def test_signin_settings_pass_only_secret_references(self):
        self.assertEqual(m.signin_env_args({}), [])
        self.assertEqual(m.signin_env_args({'WEBSITE_SIGNIN': 'false'}), ['--set-env-vars', 'SIGNIN_ENABLED=false'])
        args = m.signin_env_args({'WEBSITE_SIGNIN': 'true',
                                  'WEBSITE_GOOGLE_CLIENT_ID': '123-abc.apps.googleusercontent.com',
                                  'WEBSITE_MICROSOFT_CLIENT_ID': '2548a947-87c8-400d-8a67-96d3afc50b4b',
                                  'WEBSITE_SESSION_SECRET': 'must-never-appear'})
        self.assertEqual(args[0], '--set-env-vars')
        self.assertIn('SESSION_SECRET=secretref:website-session-secret', args)
        self.assertIn('GOOGLE_CLIENT_SECRET=secretref:website-google-client-secret', args)
        self.assertIn('MICROSOFT_CLIENT_SECRET=secretref:website-microsoft-client-secret', args)
        self.assertNotIn('must-never-appear', ' '.join(args))
        for bad in [{'WEBSITE_SIGNIN': 'true'},
                    {'WEBSITE_SIGNIN': 'true', 'WEBSITE_GOOGLE_CLIENT_ID': 'x --set-env-vars A=B'},
                    {'WEBSITE_SIGNIN': 'true', 'WEBSITE_MICROSOFT_CLIENT_ID': 'not-a-guid'}]:
            with self.assertRaises(m.Held):
                m.signin_env_args(bad)

    def test_enquiry_email_settings_pass_only_secret_references(self):
        self.assertEqual(m.release_env_args({}), [])
        self.assertEqual(m.enquiry_env_args({'WEBSITE_ENQUIRY_EMAIL': 'false'}), ['--set-env-vars', 'ENQUIRY_EMAIL_ENABLED=false'])
        on = {'WEBSITE_ENQUIRY_EMAIL': 'true', 'WEBSITE_EMAIL_SENDER': 'donotreply@example.com',
              'WEBSITE_EMAIL_CONNECTION': 'must-never-appear', 'WEBSITE_SIGNIN': 'true',
              'WEBSITE_GOOGLE_CLIENT_ID': '123-abc.apps.googleusercontent.com'}
        args = m.release_env_args(on)
        self.assertEqual(args.count('--set-env-vars'), 1)
        self.assertIn('ENQUIRY_EMAIL_CONNECTION=secretref:website-email-connection', args)
        # start.mjs ignores email while Dynamics is on, so switching email on must switch Dynamics off.
        self.assertIn('DIRECT_DYNAMICS_ENABLED=false', args)
        self.assertIn('ENQUIRY_TRUST_PROXY_HOPS=1', args)
        self.assertIn('SIGNIN_ENABLED=true', args)
        self.assertNotIn('must-never-appear', ' '.join(args))
        for sender in ['', 'x', 'a@b.com --set-env-vars A=B']:
            with self.assertRaises(m.Held):
                m.enquiry_env_args({'WEBSITE_ENQUIRY_EMAIL': 'true', 'WEBSITE_EMAIL_SENDER': sender})


if __name__ == '__main__':unittest.main()
