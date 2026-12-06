import Foundation

/// The refresh call to OpenAuth's `/token`, read the way the web and dashboard
/// read it (`createAuthServerFetch` in packages/utils): only a JSON
/// `invalid_grant` is a verdict; every other failure keeps the session.
public struct OpenAuthTokenEndpoint: TokenRefreshing {
    private let url: URL
    private let transport: any HTTPTransport

    public init(host: String, transport: any HTTPTransport) {
        guard let url = URL(string: "https://\(host)/token") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.url = url
        self.transport = transport
    }

    public func refresh(_ refreshToken: String) async throws(RefreshFailure) -> TokenGrant {
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Self.form(["grant_type": "refresh_token", "refresh_token": refreshToken])

        let data: Data
        let response: HTTPURLResponse
        do {
            (data, response) = try await transport.send(request)
        } catch {
            throw .unavailable
        }

        switch response.statusCode {
        case 200..<300:
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            guard let answer = try? decoder.decode(Answer.self, from: data) else {
                throw .unavailable
            }
            return TokenGrant(accessToken: answer.accessToken, refreshToken: answer.refreshToken, expiresIn: answer.expiresIn)
        case 400..<500 where response.statusCode != 429:
            let error = try? JSONDecoder().decode(ErrorAnswer.self, from: data)
            throw error?.error == "invalid_grant" ? .invalidGrant : .unavailable
        default:
            throw .unavailable
        }
    }

    private struct Answer: Decodable {
        let accessToken: String
        let refreshToken: String
        let expiresIn: TimeInterval
    }

    private struct ErrorAnswer: Decodable {
        let error: String
    }

    private static func form(_ fields: [String: String]) -> Data {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        let body = fields
            .sorted { $0.key < $1.key }
            .map { "\($0.key)=\($0.value.addingPercentEncoding(withAllowedCharacters: allowed) ?? "")" }
            .joined(separator: "&")
        return Data(body.utf8)
    }
}
