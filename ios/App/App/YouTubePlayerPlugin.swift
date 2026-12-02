import Capacitor
import UIKit
import WebKit

final class CoastLifeBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(YouTubePlayerPlugin())
    }
}

@objc(YouTubePlayerPlugin)
final class YouTubePlayerPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "YouTubePlayerPlugin"
    let jsName = "YouTubePlayer"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    @objc func open(_ call: CAPPluginCall) {
        guard let id = call.getString("videoId"),
              id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil,
              let bundleIdentifier = Bundle.main.bundleIdentifier,
              let embedURL = URL(string: "https://www.youtube.com/embed/\(id)?playsinline=1"),
              let watchURL = URL(string: "https://www.youtube.com/watch?v=\(id)") else {
            call.reject("Invalid YouTube video or missing app identifier.")
            return
        }

        var request = URLRequest(url: embedURL)
        request.setValue("https://\(bundleIdentifier.lowercased())/", forHTTPHeaderField: "Referer")
        let playerRequest = request

        DispatchQueue.main.async { [weak self] in
            guard let presenter = self?.bridge?.viewController,
                  presenter.presentedViewController == nil else {
                call.reject("The YouTube player could not be opened.")
                return
            }

            let player = YouTubePlayerViewController(request: playerRequest, watchURL: watchURL)
            let navigation = UINavigationController(rootViewController: player)
            presenter.present(navigation, animated: true) { call.resolve() }
        }
    }
}

private final class YouTubePlayerViewController: UIViewController {
    private let request: URLRequest
    private let watchURL: URL

    init(request: URLRequest, watchURL: URL) {
        self.request = request
        self.watchURL = watchURL
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        return nil
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "YouTube"
        view.backgroundColor = .black
        navigationItem.leftBarButtonItem = UIBarButtonItem(
            barButtonSystemItem: .done, target: self, action: #selector(close)
        )
        navigationItem.rightBarButtonItem = UIBarButtonItem(
            title: "Open in YouTube", style: .plain, target: self, action: #selector(openYouTube)
        )

        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        let safeArea = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: safeArea.topAnchor),
            webView.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: safeArea.bottomAnchor)
        ])
        webView.load(request)
    }

    @objc private func close() {
        dismiss(animated: true)
    }

    @objc private func openYouTube() {
        UIApplication.shared.open(watchURL)
    }
}
