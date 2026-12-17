const Settings = require('../models/settings.model');
const { FOLDERS, isOwnMediaUrl } = require('../util/storage.util');

/**
 * GET /api/settings/logo
 * Public – the store logo, sent through the API. PDF invoices are drawn in the
 * browser and may only read images whose server allows it; the API does, the
 * image domain does not.
 */
const getStoreLogo = async (req, res) => {
  try {
    const settings = await Settings.findOne().select('logo').lean();
    const logo = settings?.logo || '';

    if (!isOwnMediaUrl(logo, FOLDERS.logo)) {
      // Logos hosted elsewhere are loaded from there, never fetched by us
      return /^https?:\/\//i.test(logo) ? res.redirect(logo) : res.status(404).end();
    }

    const file = await fetch(logo, { signal: AbortSignal.timeout(8000) });
    if (!file.ok) return res.status(404).end();
    res.set('Content-Type', file.headers.get('content-type') || 'image/png');
    res.set('Cache-Control', 'public, max-age=300');
    return res.send(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    console.error('Get Store Logo Error:', error.message);
    return res.status(502).end();
  }
};

module.exports = { getStoreLogo };
