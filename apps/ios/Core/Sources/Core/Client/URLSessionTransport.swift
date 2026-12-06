import Foundation
import Pulse

/// `HTTPTransport` over `URLSession`, with no URL cache: the app keeps exactly
/// one cache, the last answer per screen with its ETag (`ScreenLoader`).
public final class URLSessionTransport: HTTPTransport {
    private let session: any URLSessionProtocol

    /// - Parameter logger: the internal console's network logger, set only
    ///   when the console runs (`InternalConsole`).
    public init(configuration: URLSessionConfiguration = URLSessionTransport.configuration(), logger: NetworkLogger? = nil) {
        if let logger {
            var options = URLSessionProxy.Options()
            options.isMockingEnabled = false
            session = URLSessionProxy(configuration: configuration, logger: logger, options: options)
        } else {
            session = URLSession(configuration: configuration)
        }
    }

    /// Ephemeral, no URL cache, and a request never answered from one.
    public static func configuration() -> URLSessionConfiguration {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.timeoutIntervalForRequest = 15
        configuration.waitsForConnectivity = false
        return configuration
    }

    public func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, response) = try await session.data(for: request, delegate: nil)
        guard let http = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }
        return (data, http)
    }
}
