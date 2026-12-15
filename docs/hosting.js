// Vercel handles /live locally. Only GitHub Pages needs page-level redirects.
(() => {
    const host = location.hostname;
    const pages = host.endsWith('.github.io');
    if (!pages && host !== 'simad.sominvo.com' && !host.endsWith('.vercel.app')) return;
    window.simadAuthOrigin = 'https://simad-online.muad-mohamed-4473.chatgpt.site';
    if (!pages) return;
    const origin = 'https://simad.sominvo.com';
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
