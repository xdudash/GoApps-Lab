//  The single screen: a full-bleed web view running the game.

import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {

    private var webView: WKWebView!

    /// Matches the page background, so the gap during the first paint and the
    /// area behind a rubber-band scroll are the same colour as the app.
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

    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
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
