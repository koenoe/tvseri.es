import Synchronization

/// What the store held at the moment the API saw each request.
final class SeenTokens: Sendable {
    private let state = Mutex<[String?]>([])
    var values: [String?] { state.withLock { $0 } }
    func record(_ value: String?) { state.withLock { $0.append(value) } }
}
