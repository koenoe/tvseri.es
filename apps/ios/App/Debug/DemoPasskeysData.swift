#if DEMO
import Core
import Foundation

/// Settings' Passkeys for the demo member, as the web's stub has them
/// (`e2e/stub-api/fixtures/settings/passkeys.ts`): a Mac never used and an
/// iPhone used, newest first, no offer. Each change answers the list as the
/// request left it.
nonisolated enum DemoPasskeysData {
    static let passkeys = [
        Passkey(id: "c3R1Yi1wYXNza2V5LWFsZXgtbWFj", name: "Mac", createdAt: "2026-11-03T09:00:00.000Z", lastUsedAt: nil),
        Passkey(id: "c3R1Yi1wYXNza2V5LWFsZXgtaXBob25l", name: "iPhone", createdAt: "2026-10-03T18:20:00.000Z", lastUsedAt: "2026-11-11T08:15:00.000Z"),
    ]

    /// The web's words, as the contract's answer carries them.
    private static let words = try! JSONDecoder().decode(Passkeys.self, from: Data(DemoContract.answer("passkeys/listed").utf8)).words

    /// The auth server's `POST /passkey/options`, a sign-in's challenge.
    static let signInOptions = Data(#"{"challenge":"ZGVtb19jaGFsbGVuZ2VfZm9yX3NpZ25fX2lu","rpId":"tvseri.es"}"#.utf8)

    /// `GET /api/app/me/passkeys`.
    static func list(_ passkeys: [Passkey] = passkeys) -> Data {
        encode(Passkeys(canAdd: passkeys.count < 10, offer: false, passkeys: passkeys, words: words))
    }

    /// The account at its ten: Add stays, unpressable.
    static var full: String {
        let ten = (1...10).map { Passkey(id: Data("demo-\($0)".utf8).base64URLEncodedString(), name: "iPhone \($0)", createdAt: "2026-11-0\(min($0, 9))T09:00:00.000Z", lastUsedAt: nil) }
        return String(decoding: encode(Passkeys(canAdd: false, offer: false, passkeys: ten, words: words)), as: UTF8.self)
    }

    /// `POST /api/app/me/passkeys/options`.
    static let creation = Data(#"{"challenge":"ZGVtby1jaGFsbGVuZ2U","excludeCredentialIds":["c3R1Yi1wYXNza2V5LWFsZXgtbWFj","c3R1Yi1wYXNza2V5LWFsZXgtaXBob25l"],"rpId":"tvseri.es","userId":"MDFTVFVCQUxFWA","userName":"alex@example.com"}"#.utf8)

    /// `POST /api/app/me/passkeys`: the new one first, named as sent.
    static func added(_ body: Data?) -> Data {
        struct Sent: Decodable { let credentialId: String; let name: String }
        guard let sent = body.flatMap({ try? JSONDecoder().decode(Sent.self, from: $0) }) else { return list() }
        let made = Passkey(id: sent.credentialId, name: sent.name, createdAt: Date.now.ISO8601Format(), lastUsedAt: nil)
        return list([made] + passkeys)
    }

    /// `PATCH /api/app/me/passkeys/{id}`.
    static func renamed(_ id: String, _ body: Data?) -> Data {
        struct Sent: Decodable { let name: String }
        let name = body.flatMap { try? JSONDecoder().decode(Sent.self, from: $0) }?.name
        return list(passkeys.map { $0.id == id ? Passkey(id: $0.id, name: name ?? $0.name, createdAt: $0.createdAt, lastUsedAt: $0.lastUsedAt) : $0 })
    }

    /// `DELETE /api/app/me/passkeys/{id}`.
    static func removed(_ id: String) -> Data {
        list(passkeys.filter { $0.id != id })
    }

    private static func encode(_ list: Passkeys) -> Data {
        (try? JSONEncoder().encode(list)) ?? Data()
    }
}
#endif
