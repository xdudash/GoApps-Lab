// Spiral — advertising switch. This build ships with no advertising and no
// SDK. The flag exists so a later version can be switched on in one place;
// while it is false nothing here shows anything and the UI says nothing.
export const ADS_ENABLED = false;
export const Ads = {
  get enabled() { return ADS_ENABLED; },
  /** Called after a finished tower. Does nothing while ads are off. */
  async afterTower() { return false; }
};
