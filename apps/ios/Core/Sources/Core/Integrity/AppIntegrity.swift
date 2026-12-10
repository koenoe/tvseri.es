import CryptoKit
import Foundation

/// App Attest for the install: proves to the server, once, that this is the
/// genuine app on a real Apple device, then keeps a short-lived app token
/// (`x-app-token`) live with assertions.
///
/// Apple's rules (developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity):
/// - unsupported (the simulator, a Mac, an older device): no token, never
///   an error; the server's mode decides what that costs;
/// - `serverUnavailable` while attesting: try again later with the same key
///   and the same `clientDataHash` (here a few times with a growing pause,
///   then on a later request);
/// - any other attest error, an assertion the key can't make (`invalidKey`:
///   a reinstall or a restored backup) or the server's refusal: drop the key
///   and attest a new one.
///
/// Never blocks a request: `currentToken()` hands out what it holds and
/// starts getting a new one in the background. Only a 401 `IntegrityRequired`
/// (the server enforcing) waits, in `renew(rejected:)`. One flight at a time.
public actor AppIntegrity: AppTokenProviding {
    /// Start a new token this long before the one held runs out.
    static let refreshAhead: TimeInterval = 10 * 60
    /// Apple's server unavailable: how long to wait before each retry.
    static let attestRetryPauses: [Duration] = [.seconds(2), .seconds(8), .seconds(30)]
    /// After a failed attempt, no background attempt for this long.
    static let cooldown: TimeInterval = 5 * 60

    private let attest: any AppAttesting
    private let keys: any IntegrityKeyStore
    private let server: any IntegrityServing
    private let now: @Sendable () -> Date
    private let pause: @Sendable (Duration) async -> Void

    private var current: (token: String, expiresAt: Date)?
    private var inflight: Task<String?, Never>?
    private var quietUntil: Date?

    public init(
        attest: any AppAttesting,
        keys: any IntegrityKeyStore,
        server: any IntegrityServing,
        now: @escaping @Sendable () -> Date = Date.init,
        pause: @escaping @Sendable (Duration) async -> Void = { try? await Task.sleep(for: $0) }
    ) {
        self.attest = attest
        self.keys = keys
        self.server = server
        self.now = now
        self.pause = pause
    }

    /// The token to send now, or nil. Starts a new one in the background
    /// when none is held or the one held runs out within 10 minutes.
    public func currentToken() -> String? {
        if !holdsFreshToken {
            startIfQuiet()
        }
        return current.flatMap { $0.expiresAt > now() ? $0.token : nil }
    }

    /// Gets a token ahead of the first requests (launch, back from the
    /// background); never throws, and the app never waits on it.
    public func prepare() async {
        guard !holdsFreshToken, !isCoolingDown, attest.isSupported else { return }
        _ = await fly()
    }

    /// A new token after the server refused `rejected` (or a request sent
    /// none). Shares the flight in flight; nil when none can be had now.
    public func renew(rejected: String?) async -> String? {
        if let inflight {
            return await inflight.value
        }
        if let current, current.token != rejected, current.expiresAt > now() {
            return current.token
        }
        guard !isCoolingDown else { return nil }
        return await fly()
    }

    // MARK: Private

    /// A token that lives another 10 minutes at least
    private var holdsFreshToken: Bool {
        current.map { $0.expiresAt.timeIntervalSince(now()) >= Self.refreshAhead } ?? false
    }

    private var isCoolingDown: Bool {
        quietUntil.map { now() < $0 } ?? false
    }

    private func startIfQuiet() {
        guard inflight == nil, !isCoolingDown, attest.isSupported else { return }
        Task { _ = await self.fly() }
    }

    private func fly() async -> String? {
        if let inflight {
            return await inflight.value
        }
        let task = Task { await self.obtain() }
        inflight = task
        let token = await task.value
        if inflight == task { inflight = nil }
        quietUntil = token == nil ? now().addingTimeInterval(Self.cooldown) : nil
        return token
    }

    private enum Failure: Error {
        /// Drop the key and attest a new one.
        case dropKey
        /// Keep the key; try later.
        case later
    }

    private func obtain() async -> String? {
        guard attest.isSupported else { return nil }
        if let key = keys.read(), key.attested {
            do {
                return try await assert(with: key.keyId)
            } catch .dropKey {
                keys.clear()
            } catch {
                return nil
            }
        }
        let pending = keys.read()
        do {
            return try await attestKey(pending)
        } catch .dropKey {
            keys.clear()
        } catch {
            return nil
        }
        // A pending key Apple may already have attested (our server never
        // answered) can't be attested again: one new key, at once.
        guard pending != nil else { return nil }
        do {
            return try await attestKey(nil)
        } catch .dropKey {
            keys.clear()
            return nil
        } catch {
            return nil
        }
    }

    /// The challenge's UTF-8 bytes, hashed: what the server hashes too.
    private static func clientDataHash(_ challenge: String) -> Data {
        Data(SHA256.hash(data: Data(challenge.utf8)))
    }

    private func assert(with keyId: String) async throws(Failure) -> String {
        let challenge = try await challenge()
        let assertion: Data
        do {
            assertion = try await attest.generateAssertion(keyId, clientDataHash: Self.clientDataHash(challenge))
        } catch {
            throw .dropKey
        }
        do {
            return keep(try await server.refresh(keyId: keyId, assertion: assertion, challenge: challenge))
        } catch .refused {
            throw .dropKey
        } catch {
            throw .later
        }
    }

    private func attestKey(_ pending: IntegrityKey?) async throws(Failure) -> String {
        let keyId: String
        if let pending {
            keyId = pending.keyId
        } else {
            do {
                keyId = try await attest.generateKey()
            } catch {
                throw .later
            }
            keys.write(IntegrityKey(keyId: keyId, attested: false))
        }
        let challenge = try await challenge()
        let hash = Self.clientDataHash(challenge)
        let attestation = try await attestation(of: keyId, hash: hash)
        do {
            let token = try await server.verify(keyId: keyId, attestation: attestation, challenge: challenge)
            keys.write(IntegrityKey(keyId: keyId, attested: true))
            return keep(token)
        } catch .refused {
            throw .dropKey
        } catch {
            throw .later
        }
    }

    /// Apple's attestation, retried with the same key and hash while
    /// Apple's server is unavailable.
    private func attestation(of keyId: String, hash: Data) async throws(Failure) -> Data {
        var pauses = Self.attestRetryPauses[...]
        while true {
            do {
                return try await attest.attestKey(keyId, clientDataHash: hash)
            } catch .serverUnavailable {
                guard let next = pauses.popFirst() else { throw .later }
                await pause(next)
            } catch {
                throw .dropKey
            }
        }
    }

    private func challenge() async throws(Failure) -> String {
        do {
            return try await server.challenge()
        } catch {
            throw .later
        }
    }

    private func keep(_ token: AppToken) -> String {
        current = (token.token, now().addingTimeInterval(token.expiresIn))
        return token.token
    }
}
