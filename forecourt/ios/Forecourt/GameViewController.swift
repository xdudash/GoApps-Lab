//  The single screen: a full-bleed web view running the game.

import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {

    private var webView: WKWebView!

    /// The same colour as the page's own background, so there is no flash of a
    /// different shade while the web view is coming up, and nothing dark
    /// showing under the safe areas.
    private let backdrop = UIColor(red: 0xF2 / 255.0, green: 0xF1 / 255.0,
                                   blue: 0xED / 255.0, alpha: 1)

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AppSchemeHandler(), forURLScheme: AppSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.suppressesIncrementalRendering = false

        // A game should not behave like a document: no text selection, no
        // magnifier, no callout menu, no double-tap zoom.
        let css = """
        var s = document.createElement('style');
        s.textContent = '*{-webkit-user-select:none;user-select:none;' +
          '-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
          'input,textarea{-webkit-user-select:text;user-select:text}';
        document.documentElement.appendChild(s);
        """
        config.userContentController.addUserScript(
            WKUserScript(source: css, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        // The page asks for a tap it can feel -- a deal done, a buyer walking
        // out -- and this turns it into the Taptic Engine. A proxy holds the
        // handler weakly, because the content controller retains whatever it
        // is given and would otherwise keep this view controller alive forever.
        config.userContentController.add(WeakMessageProxy(Haptics.shared), name: "haptic")
        // Adverts and purchases: see Monetization.swift.
        config.userContentController.add(WeakMessageProxy(Monetization.shared), name: "store")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = backdrop
        webView.scrollView.backgroundColor = backdrop
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) { webView.isInspectable = true }   // Safari Web Inspector in debug builds
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = backdrop
        webView.load(URLRequest(url: AppSchemeHandler.start))
    }

    private var started = false
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        // Consent and tracking prompts need a view controller that is on screen.
        guard !started else { return }
        started = true
        Monetization.shared.start(from: self, webView: webView)
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }
    // Not hidden: this is a game of menus, not of thumbs on the bottom edge, and
    // a hidden indicator makes going home a two-swipe job for no reason.
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    /// Anything that is not the game itself — a support link, say — opens in
    /// Safari rather than inside the app.
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel); return
        }
        if url.scheme == AppSchemeHandler.scheme {
            decisionHandler(.allow); return
        }
        if url.scheme == "http" || url.scheme == "https" || url.scheme == "mailto" {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    /// If the web view ever dies in the background, bring it back rather than
    /// leaving a white screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: AppSchemeHandler.start))
    }
}


/// Feedback for the page's `haptic(kind)` calls.
final class Haptics: NSObject, WKScriptMessageHandler {
    static let shared = Haptics()
    private let select = UISelectionFeedbackGenerator()
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let notify = UINotificationFeedbackGenerator()

    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        switch message.body as? String ?? "light" {
        case "select":  select.selectionChanged()
        case "success": notify.notificationOccurred(.success)
        case "warning": notify.notificationOccurred(.warning)
        case "error":   notify.notificationOccurred(.error)
        default:        light.impactOccurred()
        }
    }
}

/// Holds a script message handler weakly, so registering it does not create a
/// retain cycle through WKUserContentController.
final class WeakMessageProxy: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
