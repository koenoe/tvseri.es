import Core
import Foundation
import Testing

/// The web's first-sign-in rule, replayed from the cases its own function
/// wrote (`contract/rules/first-sign-in`): `/me`'s `createdAt` no earlier
/// than a minute before the app started the sign-in.
struct FirstSignInTests {
    private struct Case: Decodable {
        let createdAt: String
        let expected: Bool
        let startedAt: Double?
    }

    @Test func isFirstSignInMatchesTheWeb() throws {
        for c in try Contract.cases("first-sign-in/isFirstSignIn", as: Case.self) {
            let started = c.startedAt.map { Date(timeIntervalSince1970: $0 / 1000) }
            #expect(Me.isFirstSignIn(createdAt: c.createdAt, startedAt: started) == c.expected, "\(c.createdAt), \(String(describing: c.startedAt))")
        }
    }
}
