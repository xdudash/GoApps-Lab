//  Adverts (AdMob) and purchases (StoreKit 2), and the bridge the page uses
//  to reach them.
//
//  The page posts { cmd, id, ... } to the `store` message handler and gets an
//  answer through window.ForecourtNative.reply(id, {...}). Entitlements and
//  prices are pushed to it with ForecourtNative.entitlements / .prices.
//
//  Before any advert is requested the person is asked for consent the way
//  Google requires in Europe (the User Messaging Platform), and then, if
//  consent allows, for tracking permission the way Apple requires.

import UIKit
import WebKit
import StoreKit
#if ADS
import AppTrackingTransparency
import GoogleMobileAds
import UserMessagingPlatform
#endif

/// Everything that changes when the app goes from test adverts to real ones.
/// The IDs below are Google's public test IDs: they show test adverts and
/// earn nothing. Replace them with the ones from the AdMob account (and the
/// app ID in Info.plist, GADApplicationIdentifier) before release.
enum AdConfig {
    static let rewardedUnit = "ca-app-pub-3940256099942544/1712485313"
    static let interstitialUnit = "ca-app-pub-3940256099942544/4411468910"
}

enum StoreConfig {
    static let noAds = "com.worldwork.forecourt.noads"
    static let pass = "com.worldwork.forecourt.pass"
    static let investorSmall = "com.worldwork.forecourt.investor.small"
    static let investorLarge = "com.worldwork.forecourt.investor.large"
    static let all = [noAds, pass, investorSmall, investorLarge]
    static let permanent: Set<String> = [noAds, pass]
}

@MainActor
final class Monetization: NSObject, WKScriptMessageHandler {

    static let shared = Monetization()

    weak var webView: WKWebView?
    weak var host: UIViewController?

    #if ADS
    private var rewardedAd: RewardedAd?
    private var interstitialAd: InterstitialAd?
    #endif
    private var adsStarted = false
    private var loadingRewarded = false
    private var loadingInterstitial = false

    /// The reply waiting for the advert currently on screen, if any.
    private var pendingRewardID: Int?
    private var earned = false

    private var products: [String: Product] = [:]
    private var owned: Set<String> = []
    private var updates: Task<Void, Never>?

    // MARK: - Start

    func start(from host: UIViewController, webView: WKWebView) {
        self.host = host
        self.webView = webView
        updates = Task { await self.listenForTransactions() }
        Task { await self.loadProducts(); await self.refreshEntitlements() }
        #if ADS
        askForConsent()
        #endif
    }

    #if ADS

    /// Google's consent form where the law asks for one, then Apple's
    /// tracking prompt, then adverts.
    private func askForConsent() {
        let params = RequestParameters()
        ConsentInformation.shared.requestConsentInfoUpdate(with: params) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in
                guard let host = self.host else { return }
                ConsentForm.loadAndPresentIfRequired(from: host) { [weak self] _ in
                    Task { @MainActor in
                        guard let self else { return }
                        self.pushConsent()
                        if ConsentInformation.shared.canRequestAds { self.requestTrackingThenStart() }
                    }
                }
            }
        }
        // A returning person who already answered can see adverts at once.
        if ConsentInformation.shared.canRequestAds { requestTrackingThenStart() }
    }

    private func requestTrackingThenStart() {
        guard !adsStarted else { return }
        adsStarted = true
        // The tracking prompt must be shown while the app is active, and a
        // moment after launch so it does not collide with the consent form.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
            ATTrackingManager.requestTrackingAuthorization { _ in
                Task { @MainActor in
                    MobileAds.shared.start(completionHandler: nil)
                    self.loadRewarded()
                    self.loadInterstitial()
                }
            }
        }
    }

    #endif

    private func pushConsent() {
        #if ADS
        let required = ConsentInformation.shared.privacyOptionsRequirementStatus == .required
        send("window.ForecourtNative && ForecourtNative.consent({optionsRequired:\(required)})")
        #endif
    }

    // MARK: - Messages from the page

    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let cmd = body["cmd"] as? String else { return }
        let id = body["id"] as? Int ?? 0
        switch cmd {
        case "hello":
            pushPrices(); pushEntitlements(); pushConsent()
            reply(id, ["ok": true])
        case "rewarded":
            #if ADS
            showRewarded(id)
            #else
            reply(id, ["ok": false, "rewarded": false])
            #endif
        case "interstitial":
            #if ADS
            showInterstitial()
            #endif
            reply(id, ["ok": true])
        case "buy":
            let product = body["product"] as? String ?? ""
            Task { await self.buy(product, id: id) }
        case "restore":
            Task { await self.restore(id) }
        case "privacy":
            #if ADS
            guard let host else { reply(id, ["ok": false]); return }
            ConsentForm.presentPrivacyOptionsForm(from: host) { [weak self] _ in
                Task { @MainActor in self?.pushConsent(); self?.reply(id, ["ok": true]) }
            }
            #else
            reply(id, ["ok": true])
            #endif
        default:
            reply(id, ["ok": false])
        }
    }

    // MARK: - Adverts

    private var adFree: Bool { owned.contains(StoreConfig.noAds) || owned.contains(StoreConfig.pass) }

    #if ADS
    private func loadRewarded() {
        guard adsStarted, rewardedAd == nil, !loadingRewarded else { return }
        loadingRewarded = true
        RewardedAd.load(with: AdConfig.rewardedUnit, request: Request()) { [weak self] ad, _ in
            Task { @MainActor in
                guard let self else { return }
                self.loadingRewarded = false
                self.rewardedAd = ad
                ad?.fullScreenContentDelegate = self
            }
        }
    }

    private func loadInterstitial() {
        guard adsStarted, !adFree, interstitialAd == nil, !loadingInterstitial else { return }
        loadingInterstitial = true
        InterstitialAd.load(with: AdConfig.interstitialUnit, request: Request()) { [weak self] ad, _ in
            Task { @MainActor in
                guard let self else { return }
                self.loadingInterstitial = false
                self.interstitialAd = ad
                ad?.fullScreenContentDelegate = self
            }
        }
    }

    private func showRewarded(_ id: Int) {
        if owned.contains(StoreConfig.pass) { reply(id, ["ok": true, "rewarded": true]); return }
        guard let ad = rewardedAd, let host else {
            reply(id, ["ok": false, "rewarded": false])
            loadRewarded()
            return
        }
        pendingRewardID = id
        earned = false
        ad.present(from: host) { [weak self] in
            Task { @MainActor in self?.earned = true }
        }
    }

    private func showInterstitial() {
        guard !adFree, let ad = interstitialAd, let host else { loadInterstitial(); return }
        ad.present(from: host)
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        if ad is RewardedAd {
            if let id = pendingRewardID { reply(id, ["ok": true, "rewarded": earned]) }
            pendingRewardID = nil
            rewardedAd = nil
            loadRewarded()
        } else {
            interstitialAd = nil
            loadInterstitial()
        }
    }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        if ad is RewardedAd {
            if let id = pendingRewardID { reply(id, ["ok": false, "rewarded": false]) }
            pendingRewardID = nil
            rewardedAd = nil
            loadRewarded()
        } else {
            interstitialAd = nil
            loadInterstitial()
        }
    }

    #endif

    // MARK: - Purchases

    private func loadProducts() async {
        guard let list = try? await Product.products(for: StoreConfig.all) else { return }
        for p in list { products[p.id] = p }
        pushPrices()
    }

    private func refreshEntitlements() async {
        var now: Set<String> = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil,
               StoreConfig.permanent.contains(t.productID) {
                now.insert(t.productID)
            }
        }
        owned = now
        pushEntitlements()
        #if ADS
        if adFree { interstitialAd = nil }
        #endif
    }

    private func listenForTransactions() async {
        for await result in Transaction.updates {
            if case .verified(let t) = result {
                await t.finish()
                await refreshEntitlements()
            }
        }
    }

    private func buy(_ productID: String, id: Int) async {
        if products[productID] == nil { await loadProducts() }
        guard let product = products[productID] else {
            reply(id, ["ok": false, "product": productID]); return
        }
        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                guard case .verified(let t) = verification else {
                    reply(id, ["ok": false, "product": productID]); return
                }
                await t.finish()
                await refreshEntitlements()
                reply(id, ["ok": true, "product": productID])
            case .pending:
                reply(id, ["ok": false, "pending": true, "product": productID])
            default:
                reply(id, ["ok": false, "product": productID])
            }
        } catch {
            reply(id, ["ok": false, "product": productID])
        }
    }

    private func restore(_ id: Int) async {
        try? await AppStore.sync()
        await refreshEntitlements()
        reply(id, ["ok": true])
    }

    // MARK: - Talking back to the page

    private func pushPrices() {
        var map: [String: String] = [:]
        for (key, p) in products { map[key] = p.displayPrice }
        send("window.ForecourtNative && ForecourtNative.prices(\(json(map)))")
    }

    private func pushEntitlements() {
        let e: [String: Any] = ["noads": owned.contains(StoreConfig.noAds),
                                "pass": owned.contains(StoreConfig.pass)]
        send("window.ForecourtNative && ForecourtNative.entitlements(\(json(e)))")
    }

    private func reply(_ id: Int, _ data: [String: Any]) {
        send("window.ForecourtNative && ForecourtNative.reply(\(id), \(json(data)))")
    }

    private func send(_ js: String) {
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func json(_ value: Any) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: value),
              let s = String(data: data, encoding: .utf8) else { return "{}" }
        return s
    }
}

#if ADS
extension Monetization: FullScreenContentDelegate {}
#endif
