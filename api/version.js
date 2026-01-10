// api/version.js - Version check endpoint for force-update notifications
export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Current version info - UPDATE THIS when releasing new versions
    const versionInfo = {
        currentVersion: '5.1',
        minRequiredVersion: '5.0',  // Minimum version that still works
        forceUpdate: false,          // Set true for critical security updates
        updateMessage: null,         // Custom message for users
        changelog: [
            { version: '5.1', date: '2026-01-10', changes: ['Added auto-update support', 'Performance improvements'] },
            { version: '5.0', date: '2026-01-09', changes: ['Initial release with license system'] }
        ],
        downloadUrl: 'https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js',
        announcementUrl: null  // Link to announcement page if needed
    };

    const clientVersion = req.query.v || '0.0';
    
    // Compare versions
    const parseVersion = (v) => v.split('.').map(n => parseInt(n) || 0);
    const compareVersions = (a, b) => {
        const pa = parseVersion(a);
        const pb = parseVersion(b);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const na = pa[i] || 0;
            const nb = pb[i] || 0;
            if (na > nb) return 1;
            if (na < nb) return -1;
        }
        return 0;
    };

    const isOutdated = compareVersions(clientVersion, versionInfo.currentVersion) < 0;
    const isBelowMinimum = compareVersions(clientVersion, versionInfo.minRequiredVersion) < 0;
    const needsUpdate = versionInfo.forceUpdate || isBelowMinimum;

    return res.status(200).json({
        ...versionInfo,
        clientVersion,
        isOutdated,
        needsUpdate,
        isCritical: versionInfo.forceUpdate || isBelowMinimum
    });
}
