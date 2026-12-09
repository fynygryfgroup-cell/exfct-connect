// After LibreSign finishes a signature it routes the signer to the public
// validation page. Inside Connect's frame, tell Connect (it moves on to PAY);
// opened on its own, send the signer to Connect's signed page.
(function () {
	var SIGNED_URL = 'https://connect.exfct.com/checkout/signed';
	var framed = window.top !== window.self;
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
		if (framed) {
			window.parent.postMessage({ type: 'exfct-signed', signRequestUuid: uuid }, '*');
			return;
		}
		location.replace(SIGNED_URL + (uuid ? '?ref=' + encodeURIComponent(uuid) : ''));
	}
	check();
	setInterval(check, 400);
})();
