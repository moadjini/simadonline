// GitHub Pages and Vercel serve the 3D home and private campus. Keep live sessions
// on the same origin as the authenticated worker and its shared database.
(() => {
    const host = location.hostname;
    const staticHost = host === 'simad.sominvo.com' || host.endsWith('.github.io') || host.endsWith('.vercel.app');
    if (!staticHost) return;
    const origin = 'https://simad-online.muad-mohamed-4473.chatgpt.site';
    window.simadLiveOrigin = origin;
    const page = location.pathname.split('/').pop();
    const params = new URLSearchParams(location.search);
    const needsServer = page === 'login.html' || page === 'dashboard.html' ||
        (page === 'room.html' && (!params.has('guest') || params.has('session')));
    if (needsServer) {
        location.replace(origin + '/' + page + location.search + location.hash);
        return;
    }
    document.addEventListener('DOMContentLoaded', () => {
        for (const a of document.querySelectorAll('a[href]')) {
            const path = a.getAttribute('href');
            if (/^(login|dashboard)\.html$|^room\.html\?live(?:&|$)/.test(path)) {
                a.href = origin + '/' + path;
            }
        }
    });
})();
