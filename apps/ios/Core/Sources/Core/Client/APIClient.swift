import Foundation

/// The app's one door: `GET`s to `/api/app/*` with the build headers and the
/// member's Bearer, retried once with a renewed token after a 401.
public final class APIClient: Sendable {
    private let base: URL
    private let info: ClientInfo
    private let session: AuthSession
    private let transport: any HTTPTransport
    private let now: @Sendable () -> Date

    public init(
        host: String,
        info: ClientInfo,
        session: AuthSession,
        transport: any HTTPTransport,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        guard let base = URL(string: "https://\(host)") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.base = base
        self.info = info
        self.session = session
        self.transport = transport
        self.now = now
    }

    /// - Parameter ifNoneMatch: the ETag of the stored answer; an unchanged
    ///   answer then comes back as a 304.
    public func get(_ path: String, ifNoneMatch: String? = nil) async throws(APIError) -> APIResponse {
        let token: String
        do {
            token = try await session.accessToken()
        } catch {
            throw APIError(error)
        }
        let first = try await send(path, token: token, ifNoneMatch: ifNoneMatch)
        guard first.statusCode == 401 else {
            return try answer(first)
        }
        try await endIfAccountGone(first)

        let renewed: String
        do {
            renewed = try await session.renew(rejected: token)
        } catch {
            throw APIError(error)
        }
        let second = try await send(path, token: renewed, ifNoneMatch: ifNoneMatch)
        guard second.statusCode == 401 else {
            return try answer(second)
        }
        try await endIfAccountGone(second)
        throw .unauthorized
    }

    // MARK: Private

    private struct Raw {
        let statusCode: Int
        let body: Data
        let response: HTTPURLResponse
    }

    private func send(_ path: String, token: String, ifNoneMatch: String?) async throws(APIError) -> Raw {
        var request = URLRequest(url: base.appending(path: path))
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue(info.platform, forHTTPHeaderField: "x-client-platform")
        request.setValue(info.version, forHTTPHeaderField: "x-client-version")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let ifNoneMatch {
            request.setValue(ifNoneMatch, forHTTPHeaderField: "If-None-Match")
        }
        do {
            let (data, response) = try await transport.send(request)
            return Raw(statusCode: response.statusCode, body: data, response: response)
        } catch let error as URLError {
            throw .transport(error.code)
        } catch {
            throw .transport(.unknown)
        }
    }

    /// A 401 `AccountGone` is the API's word that the account was deleted:
    /// the session ends, with no refresh.
    private func endIfAccountGone(_ raw: Raw) async throws(APIError) {
        guard (try? JSONDecoder().decode(AppErrorBody.self, from: raw.body))?.error == .accountGone else { return }
        await session.end()
        throw .signedOut
    }

    private func answer(_ raw: Raw) throws(APIError) -> APIResponse {
        switch raw.statusCode {
        case 200..<300, 304:
            return APIResponse(
                status: raw.statusCode,
                body: raw.statusCode == 304 ? Data() : raw.body,
                etag: raw.response.value(forHTTPHeaderField: "ETag")
            )
        case 426:
            throw .upgradeRequired
        case 503:
            throw .serviceUnavailable(retryAfter: RetryAfter.parse(raw.response.value(forHTTPHeaderField: "Retry-After"), now: now()))
        default:
            throw .unexpectedStatus(raw.statusCode)
        }
    }
}
