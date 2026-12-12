import Foundation

/// The attest routes over the app's transport. Not through `APIClient`:
/// they carry neither the member's Bearer nor an app token (they are how an
/// app gets one), only the build headers the server's 426 gate reads.
public struct IntegrityServer: IntegrityServing {
    private let base: URL
    private let info: ClientInfo
    private let transport: any HTTPTransport

    public init(host: String, info: ClientInfo, transport: any HTTPTransport) {
        guard let base = URL(string: "https://\(host)") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.base = base
        self.info = info
        self.transport = transport
    }

    private struct Challenge: Decodable {
        var challenge: String
    }

    public func challenge() async throws(IntegrityServerFailure) -> String {
        try await post("/api/app/attest/challenge", body: [String: String](), as: Challenge.self).challenge
    }

    public func verify(keyId: String, attestation: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken {
        try await post("/api/app/attest/verify", body: [
            "attestation": attestation.base64EncodedString(),
            "challenge": challenge,
            "keyId": keyId,
        ], as: AppToken.self)
    }

    public func refresh(keyId: String, assertion: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken {
        try await post("/api/app/attest/refresh", body: [
            "assertion": assertion.base64EncodedString(),
            "challenge": challenge,
            "keyId": keyId,
        ], as: AppToken.self)
    }

    private func post<Answer: Decodable>(_ path: String, body: [String: String], as _: Answer.Type) async throws(IntegrityServerFailure) -> Answer {
        var request = URLRequest(url: base.appending(path: path))
        request.httpMethod = "POST"
        request.httpBody = try? JSONEncoder().encode(body)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(info.platform, forHTTPHeaderField: "x-client-platform")
        request.setValue(info.version, forHTTPHeaderField: "x-client-version")
        let data: Data
        let response: HTTPURLResponse
        do {
            (data, response) = try await transport.send(request)
        } catch {
            throw .unavailable
        }
        if response.statusCode == 401,
           (try? JSONDecoder().decode(AppErrorBody.self, from: data))?.error == .integrityRefused {
            throw .refused
        }
        guard response.statusCode == 200, let answer = try? JSONDecoder().decode(Answer.self, from: data) else {
            throw .unavailable
        }
        return answer
    }
}
