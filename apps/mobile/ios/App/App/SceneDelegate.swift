import UIKit
import WebKit
import Capacitor
import FirebaseCore

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Runs the shell's own script (public/main.js, built from apps/mobile/src)
/// in every page the WebView loads.
///
/// The WebView shows the live site (server.url in capacitor.config.ts), so
/// the bundled index.html that would <script>-load main.js is never opened.
/// Capacitor reaches remote pages the same way: an injected WKUserScript.
/// Android does the same in MainActivity.java.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()

        guard
            let scriptURL = Bundle.main.url(forResource: "main", withExtension: "js", subdirectory: "public"),
            let source = try? String(contentsOf: scriptURL, encoding: .utf8)
        else {
            assertionFailure("public/main.js missing from the app bundle (run `npm run sync`)")
            return
        }

        // Push needs Firebase (GoogleService-Info.plist); see AppDelegate.
        let pushReady = FirebaseApp.app() != nil
        let boot = "window.BeddiloNative={pushReady:\(pushReady)};" + source
        let script = WKUserScript(source: boot, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        webView?.configuration.userContentController.addUserScript(script)

        // Edge-swipe "back" reveals a blank page behind the first screen
        // (role routing replaces history), so it stays off; the pages have
        // their own back buttons. No sideways rubber-banding either.
        webView?.allowsBackForwardNavigationGestures = false
        webView?.scrollView.alwaysBounceHorizontal = false
    }
}
