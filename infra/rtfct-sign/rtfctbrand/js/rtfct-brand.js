// After LibreSign finishes a signature it routes the signer to the public
// validation page. Send that signer on to Connect instead.
(function () {
	var SIGNED_URL = 'https://rtfct-connect-72k.pages.dev/checkout/signed';
	var KEY = 'rtfct-signing';
	var signMatch = location.pathname.match(/\/apps\/libresign\/p\/sign\/([0-9a-f-]{36})/);
	if (signMatch) {
		sessionStorage.setItem(KEY, signMatch[1]);
	}
	function check() {
		if (!/\/apps\/libresign\/p\/validation\//.test(location.pathname)) return;
		var afterSigned = history.state && history.state.isAfterSigned;
		var uuid = sessionStorage.getItem(KEY);
		if (!afterSigned && !uuid) return;
		sessionStorage.removeItem(KEY);
		location.replace(SIGNED_URL + (uuid ? '?ref=' + encodeURIComponent(uuid) : ''));
	}
	check();
	setInterval(check, 400);
})();
