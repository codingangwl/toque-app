// Pure checks about where the app is running. main.js reads navigator/matchMedia and passes the
// values in, so these can be tested in Node (platform.test.js).

/**
 * iPhone, iPod or iPad. iPadOS 13+ pretends to be a Mac ("MacIntel"), but a Mac has no touch screen.
 * @param {{ userAgent?: string, platform?: string, maxTouchPoints?: number }} nav
 */
export function isIOSDevice({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) {
  return /iPad|iPhone|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

/**
 * Opened from the home-screen icon. Older iOS only sets navigator.standalone; newer browsers
 * answer the display-mode media query.
 * @param {{ displayModeStandalone?: boolean, navigatorStandalone?: boolean }} env
 */
export const isStandalone = ({ displayModeStandalone = false, navigatorStandalone = false } = {}) =>
  displayModeStandalone || navigatorStandalone === true;

/**
 * On iOS, a Safari tab and the installed app keep SEPARATE storage, and Safari may erase a tab's
 * data after 7 days without visits. So on iOS, reviews are only entered in the installed app.
 * Android and desktop are never blocked. `override` is the testing escape hatch (?navegador=1).
 */
export const isEntryBlocked = ({ ios, standalone, override = false }) => ios && !standalone && !override;
