// Flags — advertising logic.
//
// The web build has no AdMob SDK; the placements, the frequency cap, the
// reward and the consent gate are real and testable, and the overlay below
// stands in for the creative. The Flutter port replaces _present() with
// google_mobile_ads and nothing else in this file changes.
//
// AdMob is not wired yet and these builds ship without ads. The placements,
// the cap, the reward and the consent gate stay in the code so the port is a
// switch rather than a rewrite: flip ADS_ENABLED and supply real unit ids.
export const ADS_ENABLED = false;

// Google's official test unit ids, carried here so the port is mechanical:
export const TEST_UNITS = {
  appId:        'ca-app-pub-3940256099942544~1458002511',
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
  rewarded:     'ca-app-pub-3940256099942544/1712485313',
  banner:       'ca-app-pub-3940256099942544/2934735716'
};

import { Store } from './store.js';

const CAP = 4;                 // one interstitial per this many finished runs
let runsSinceAd = 0;
let runsPlayed = 0;

function overlay(title, body, seconds, rewardLabel) {
  return new Promise(resolve => {
    const el = document.createElement('div');
    el.className = 'ad-layer';
    el.innerHTML = `
      <div class="ad-box">
        <div class="ad-tag">TEST AD · no SDK in the web build</div>
        <div class="ad-title">${title}</div>
        <div class="ad-body">${body}</div>
        <button class="ad-skip" disabled>${seconds}</button>
        ${rewardLabel ? `<div class="ad-reward">${rewardLabel}</div>` : ''}
      </div>`;
    document.body.appendChild(el);
    const btn = el.querySelector('.ad-skip');
    let left = seconds;
    const iv = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(iv);
        btn.disabled = false;
        btn.textContent = rewardLabel ? 'CLAIM' : 'CLOSE';
      } else btn.textContent = left;
    }, 1000);
    btn.onclick = () => { if (btn.disabled) return; clearInterval(iv); el.remove(); resolve(true); };
    el.onclick = e => {
      if (e.target !== el || !btn.disabled) return;
      clearInterval(iv); el.remove(); resolve(false);
    };
  });
}

export const Ads = {
  get removed() { return !!Store.purchases.removeAds; },

  get enabled() { return ADS_ENABLED; },

  /** Consent is asked once, before any personalised ad can be requested.
   *  With no ads to serve there is nothing to consent to, so nothing is asked. */
  async ensureConsent() {
    if (!ADS_ENABLED) return false;
    if (Store.consent !== null) return Store.consent;
    const ok = await new Promise(resolve => {
      const el = document.createElement('div');
      el.className = 'ad-layer';
      el.innerHTML = `
        <div class="ad-box">
          <div class="ad-title">Personalised ads?</div>
          <div class="ad-body">Flags can show ads tailored to you, or ads that are not
            tailored at all. You can change this later in settings.</div>
          <div class="ad-row">
            <button class="ad-skip" data-v="0">NOT TAILORED</button>
            <button class="ad-skip primary" data-v="1">ALLOW</button>
          </div>
        </div>`;
      document.body.appendChild(el);
      el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
        el.remove(); resolve(b.dataset.v === '1');
      });
    });
    Store.setConsent(ok);
    return ok;
  },

  /** Never before the player has finished two runs, never after a personal
   *  best, never during a run, and never more than one per 4 runs. */
  async maybeInterstitial({ isBest = false } = {}) {
    runsPlayed++;
    runsSinceAd++;
    if (!ADS_ENABLED || this.removed || runsPlayed < 3 || isBest || runsSinceAd < CAP) return false;
    runsSinceAd = 0;
    await this.ensureConsent();
    await overlay('Advertisement', 'Your result is waiting behind this.', 5, null);
    return true;
  },

  /** Optional and always player-initiated. Resolves true when the reward is
   *  earned, false when the player backed out. */
  async rewarded(label) {
    // With ads off the reward is simply granted: gating content behind an ad
    // that cannot play would just be a dead button.
    if (!ADS_ENABLED) return true;
    await this.ensureConsent();
    return overlay('Rewarded video', label, 5, label);
  },

  purchaseRemoveAds() {
    Store.setPurchase('removeAds', true);
    return true;
  }
};
