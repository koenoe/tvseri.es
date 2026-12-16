import Core
import Foundation
import Testing

/// The web's first-sign-in rule, replayed from the cases its own function
/// wrote (`contract/rules/first-sign-in`): `/me`'s `createdAt` no earlier
/// than a minute before the app started the sign-in.
struct FirstSignInTests {
    private struct Rule: Decodable {
        let cases: [Case]
    }

    private struct Case: Decodable {
        let createdAt: String
        let expected: Bool
        let startedAt: Double?
    }

    @Test func isFirstSignInMatchesTheWeb() throws {
        let rule = try JSONDecoder().decode(Rule.self, from: Contract.data("rules/first-sign-in/isFirstSignIn.json"))
        for c in rule.cases {
            let started = c.startedAt.map { Date(timeIntervalSince1970: $0 / 1000) }
            #expect(Me.isFirstSignIn(createdAt: c.createdAt, startedAt: started) == c.expected, "\(c.createdAt), \(String(describing: c.startedAt))")
        }
    }

    @Test func everyMeAnswerDecodesItsCreatedAt() throws {
        let me = try JSONDecoder().decode(Me.self, from: Contract.data("app/me/member.json"))
        #expect(!me.createdAt.isEmpty)
    }
}
