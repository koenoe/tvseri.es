import SwiftUI
import Testing
@testable import tvseries

/// A stack's pushes outside its links (a page's overlay opening a person, a
/// decade's sheet a series) land on the stack's path: one push is one
/// appended page, the pages under it kept, so Back pops exactly that one
/// (11 Dec: a person pushed beside the path came back over the next push).
@MainActor
struct DiscoverNavigatorTests {
    /// The path behind a binding, counting its writes. Touched only on the
    /// main actor, as the navigator's binding is.
    private final class Stack: @unchecked Sendable {
        var path: NavigationPath
        var writes = 0

        init(_ path: NavigationPath) {
            self.path = path
        }

        var binding: Binding<NavigationPath> {
            Binding(get: { self.path }, set: { self.path = $0; self.writes += 1 })
        }
    }

    @Test func aPushAppendsExactlyOnePageAndKeepsTheOnesUnder() {
        let stack = Stack(NavigationPath([SeriesRoute(id: 153_312)]))
        let navigator = DiscoverNavigator()
        navigator.attach(stack.binding)

        navigator.open(PersonRoute(id: 16_483, name: "Sylvester Stallone"))

        var expected = NavigationPath([SeriesRoute(id: 153_312)])
        expected.append(PersonRoute(id: 16_483, name: "Sylvester Stallone"))
        #expect(stack.path == expected)
        #expect(stack.writes == 1)
    }

    /// Person, then a series from Known for, then another person: each push
    /// adds one, and Back pops one at a time to where it started.
    @Test func pushesStackAndBackPopsOneAtATime() {
        let stack = Stack(NavigationPath([SeriesRoute(id: 153_312)]))
        let navigator = DiscoverNavigator()
        navigator.attach(stack.binding)

        navigator.open(PersonRoute(id: 16_483))
        navigator.open(SeriesRoute(id: 1396, source: "person-known-for"))
        navigator.open(PersonRoute(id: 9_300_004))
        #expect(stack.path.count == 4)
        #expect(stack.writes == 3)

        var expected = NavigationPath([SeriesRoute(id: 153_312)])
        expected.append(PersonRoute(id: 16_483))
        expected.append(SeriesRoute(id: 1396, source: "person-known-for"))
        stack.path.removeLast()
        #expect(stack.path == expected)
        stack.path.removeLast(2)
        #expect(stack.path == NavigationPath([SeriesRoute(id: 153_312)]))
    }
}
