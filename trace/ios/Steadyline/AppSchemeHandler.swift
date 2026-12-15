//  Serves the bundled web build over the steadyline:// scheme.

import Foundation
import WebKit
import UniformTypeIdentifiers

/// Everything under Steadyline/web is served from steadyline://app/… .
final class AppSchemeHandler: NSObject, WKURLSchemeHandler {

    static let scheme = "steadyline"
    static let host = "app"
    static let start = URL(string: "\(scheme)://\(host)/index.html")!

    /// The folder in the app bundle that holds the web build.
    private let root: URL

    override init() {
        guard let web = Bundle.main.url(forResource: "web", withExtension: nil) else {
            fatalError("The web folder is missing from the bundle. "
                     + "Check that Steadyline/web is in Build Phases → Copy Bundle Resources.")
        }
        root = web.standardizedFileURL
        super.init()
    }

    private static let types: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js":   "text/javascript; charset=utf-8",
        "mjs":  "text/javascript; charset=utf-8",
        "css":  "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "svg":  "image/svg+xml",
        "png":  "image/png",
        "jpg":  "image/jpeg",
        "webp": "image/webp",
        "woff2": "font/woff2",
        "mp3":  "audio/mpeg"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL)); return
        }

        // Strip the leading slash and any query, then resolve inside the web folder.
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL

        // Never serve anything outside the web folder.
        guard file.path.hasPrefix(root.path) else {
            task.didFailWithError(URLError(.noPermissionsToReadFile)); return
        }

        guard let data = try? Data(contentsOf: file) else {
            let missing = HTTPURLResponse(url: url, statusCode: 404,
                                          httpVersion: "HTTP/1.1", headerFields: nil)!
            task.didReceive(missing)
            task.didReceive(Data())
            task.didFinish()
            return
        }

        let ext = file.pathExtension.lowercased()
        let mime = Self.types[ext]
            ?? UTType(filenameExtension: ext)?.preferredMIMEType
            ?? "application/octet-stream"

        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                       headerFields: [
            "Content-Type": mime,
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache"
        ])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { }
}
