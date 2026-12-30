// Bulk background downloading of all app images/videos/sounds after install is disabled
// so users never experience surprise post-install downloads or storage/media bursts.
// Individual media assets are cached privately on-demand as the user actually views each screen
// (handled automatically by the app's private CacheFirst rule).

export function startBackgroundDeviceAssetSync(): void {
  // Intentionally no-op: keep export intact for callers without pre-fetching all ~107MB on launch.
}
