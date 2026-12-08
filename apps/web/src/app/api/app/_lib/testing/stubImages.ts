/**
 * The stub's own placeholder images (Discover's shows, Home's pick deck,
 * profile fixtures) under fixed bases, whatever port a local stub API runs
 * on, so a contract fixture holds the same URLs on every machine. Set when
 * the fixtures are first evaluated: `appCall` imports it before them.
 */
process.env.STUB_API_URL = 'https://stub.test';
process.env.STUB_ASSETS_URL = 'https://assets.test';
