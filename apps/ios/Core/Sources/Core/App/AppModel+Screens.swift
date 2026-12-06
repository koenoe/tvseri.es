import Foundation

extension AppModel {
    /// A screen's last answer kept on the device, for its first frame.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        services.screens.stored(screen)
    }

    /// A screen's current answer. A 426 or an ended session reaches the
    /// model's one handler (Update, or signed out) as from any other screen;
    /// the screen keeps what it painted for every other failure.
    public func load<Value>(_ screen: Screen<Value>) async throws(LoadError) -> Value {
        do {
            return try await services.screens.load(screen)
        } catch {
            if case let .api(api) = error { await handle(api) }
            throw error
        }
    }

    /// A page on the website the app talks to, for Share.
    public func webURL(_ path: String) -> URL? {
        var components = URLComponents()
        components.scheme = "https"
        components.host = services.callbackHost
        components.path = path
        return components.url
    }
}
