/* Preserve only a complete, source-bound first-party post hint. */
(function () {
  var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  globalThis.leanovaOrganicPost = function (search) {
    var params = new URLSearchParams(search);
    if (!keys.every(function (key) { return params.getAll(key).length === 1; })) return null;
    var source = params.get('utm_source');
    var prefix = source === 'instagram' ? 'ig-' : source === 'facebook' ? 'fb-' : '';
    var code = params.get('utm_content');
    if (!prefix || code.indexOf(prefix) !== 0 ||
        params.get('utm_medium') !== 'organic_social' ||
        params.get('utm_campaign') !== 'leanova_enquiries' ||
        !/^(?:ig|fb)-20\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])-(?:0[1-9]|[1-9]\d)$/.test(code)) return null;
    var result = new URLSearchParams();
    keys.forEach(function (key) { result.set(key, params.get(key)); });
    return result;
  };
})();
