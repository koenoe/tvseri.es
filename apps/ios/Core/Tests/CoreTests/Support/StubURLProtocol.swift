import Core
import Foundation
import Synchronization

/// Puts a `FakeServer` under a real `URLSession`, for the tests that need the
/// production transport (the internal console). Each session names
/// its server in a header, so parallel tests never share one.
final class StubURLProtocol: URLProtocol, @unchecked Sendable {
    private static let servers = Mutex<[String: FakeServer]>([:])
    private static let header = "x-test-server"

    /// A configuration like production's, routed to `server`.
    static func configuration(
        for server: FakeServer,
        base: URLSessionConfiguration = URLSessionTransport.configuration()
    ) -> URLSessionConfiguration {
        let id = UUID().uuidString
        servers.withLock { $0[id] = server }
        base.protocolClasses = [StubURLProtocol.self]
        base.httpAdditionalHeaders = [header: id]
        return base
    }

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        var forwarded = request
        if forwarded.httpBody == nil, let stream = request.httpBodyStream {
            forwarded.httpBody = Self.read(stream)
        }
        let server = Self.servers.withLock { $0[request.value(forHTTPHeaderField: Self.header) ?? ""] }
        let me = self
        Task { @Sendable [forwarded, server, me] in
            guard let server else {
                me.client?.urlProtocol(me, didFailWithError: URLError(.cannotConnectToHost))
                return
            }
            do {
                let (data, response) = try await server.send(forwarded)
                me.client?.urlProtocol(me, didReceive: response, cacheStoragePolicy: .notAllowed)
                me.client?.urlProtocol(me, didLoad: data)
                me.client?.urlProtocolDidFinishLoading(me)
            } catch {
                me.client?.urlProtocol(me, didFailWithError: error)
            }
        }
    }

    private static func read(_ stream: InputStream) -> Data {
        stream.open()
        defer { stream.close() }
        var data = Data()
        var buffer = [UInt8](repeating: 0, count: 4096)
        while stream.hasBytesAvailable {
            let count = stream.read(&buffer, maxLength: buffer.count)
            guard count > 0 else { break }
            data.append(buffer, count: count)
        }
        return data
    }
}
