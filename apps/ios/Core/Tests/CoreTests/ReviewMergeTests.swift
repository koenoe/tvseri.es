import Core
import Foundation
import Testing

/// The review list's merge, replayed from the web card's own regrouping
/// (`contract/rules/review-merge`)
struct ReviewMergeTests {
    private struct Rule: Decodable {
        let cases: [Case]
    }

    private struct Case: Decodable {
        struct Held: Decodable {
            let groups: [ConnectionReview.Group]
            let order: [String]
        }

        struct Incoming: Decodable {
            let kind: String
            let closed: [String]?
            let open: [ConnectionReview.Group]?
            let groups: [ConnectionReview.Group]?
            let order: [String]?
        }

        let expected: [ConnectionReview.Group]
        let held: Held
        let incoming: Incoming
        let name: String
    }

    @Test func everyCaseMergesAsTheWeb() throws {
        let rule = try JSONDecoder().decode(Rule.self, from: Contract.data("rules/review-merge/merge.json"))
        #expect(rule.cases.count >= 9)
        for c in rule.cases {
            var list = ReviewList(groups: c.held.groups, order: c.held.order)
            if c.incoming.kind == "page" {
                list.add(groups: c.incoming.groups ?? [], order: c.incoming.order ?? [])
            } else {
                list.write(closed: Set(c.incoming.closed ?? []), open: c.incoming.open ?? [])
            }
            #expect(list.groups == c.expected, "\(c.name)")
        }
    }
}
