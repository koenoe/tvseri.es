import Foundation

/// Sends one request and hands back the raw answer. The production transport
/// is `URLSessionTransport`; tests put a fake server here.
public protocol HTTPTransport: Sendable {
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse)
}
