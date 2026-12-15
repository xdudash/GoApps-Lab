//  Steadyline — a WKWebView shell around the web build in Steadyline/web.
//
//  The web build is served through a custom URL scheme rather than file://.
//  Two reasons: ES modules are blocked by CORS on file:// URLs, and local
//  storage (scores, progress, settings) is not reliably persisted for a file
//  origin. A custom scheme gives the page a real origin, so both work.

import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions:
                     [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = GameViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}
