import Core
import SwiftUI
import Testing
@testable import tvseries

/// Stacks and Search's way back over generated sequences of pushes, Backs,
/// crumbs and tab selections.
@MainActor
struct NavigationPropertyTests {
    /// One page on a generated stack.
    private enum Page: Equatable {
        case series(Int), person(Int), landing(Int)

        var isLanding: Bool { if case .landing = self { true } else { false } }

        @MainActor func append(to path: inout NavigationPath) {
            switch self {
            case let .series(id): path.append(SeriesRoute(id: id))
            case let .person(id): path.append(PersonRoute(id: id))
            case let .landing(id): path.append(DiscoverRoute.landing(.decade, slug: "\(1950 + id)"))
            }
        }
    }

    private static func path(_ pages: [Page]) -> NavigationPath {
        var path = NavigationPath()
        for page in pages { page.append(to: &path) }
        return path
    }

    /// 0e412e177, 6c6edce54, f4c836189, 6d22451de: a person, a Known for
    /// series or a family name pushed outside a link rebuilt the stack (the
    /// person came back on top), or replaced it, so Back fell to the root.
    /// 91f224823: a landing opened from a series said "Back to Discover"
    /// and went somewhere else. Over any run of pushes, Backs and crumbs, on
    /// Discover's stack and off it, with the navigator handed each render's
    /// binding: a push appends exactly one page and keeps every page under
    /// it; Back pops one; a landing's crumb goes back to the page the run's
    /// first landing was opened from (to Discover's first page on its own
    /// stack).
    @Test func aPushIsOneAppendAndALandingsBackReturnsWhereTheRunBegan() {
        var random = SeededGenerator(seed: 0x0E41_2E17)
        for run in 0..<300 {
            let onDiscover = random.pick([true, false])
            var pages: [Page] = random.pick([[], [.series(1)]])
            var path = Self.path(pages)
            var writes = 0
            let binding = Binding(get: { path }, set: { path = $0; writes += 1 })
            let navigator = DiscoverNavigator(onDiscover: onDiscover)
            navigator.attach(binding)
            for step in 0..<40 {
                let label = "run \(run) step \(step) onDiscover \(onDiscover)"
                switch Int.random(in: 0..<10, using: &random) {
                case 0...4:
                    let id = Int.random(in: 1...50, using: &random)
                    let page = random.pick([Page.series(id), .person(id), .landing(id)])
                    let before = writes
                    switch page {
                    case let .series(id): navigator.open(SeriesRoute(id: id))
                    case let .person(id): navigator.open(PersonRoute(id: id))
                    case let .landing(id): navigator.open(DiscoverRoute.landing(.decade, slug: "\(1950 + id)"))
                    }
                    pages.append(page)
                    #expect(writes == before + 1, "\(label): a push wrote \(writes - before) times")
                    if page.isLanding { navigator.landingAppeared() }
                case 5, 6:
                    // The system's Back (or an edge swipe).
                    guard !pages.isEmpty else { continue }
                    path.removeLast()
                    pages.removeLast()
                    navigator.stackChanged(to: pages.count)
                    if pages.last?.isLanding == true { navigator.landingAppeared() }
                case 7:
                    // A render hands the navigator its binding again.
                    navigator.attach(Binding(get: { path }, set: { path = $0; writes += 1 }))
                default:
                    // A landing's crumb or end card.
                    guard pages.last?.isLanding == true else { continue }
                    if onDiscover {
                        pages = []
                    } else {
                        // The page under the run's first landing still on the stack.
                        let first = pages.firstIndex(where: \.isLanding) ?? pages.count - 1
                        pages.removeLast(pages.count - first)
                    }
                    navigator.back()
                    navigator.stackChanged(to: pages.count)
                }
                // A run whose stack went astray stops: its next Back would
                // pop a page the stack doesn't have.
                guard path == Self.path(pages) else {
                    Issue.record("\(label): the stack is \(path.count) deep, \(pages.count) wanted")
                    break
                }
            }
        }
    }

    /// d3b6a1bd1: Home on a series opened from Search brought Search back
    /// over Home. Over any run of opens, result pushes, Backs, query edits
    /// and tab selections: Search comes back only on Back to the tab and
    /// depth a typed search's result was opened from, once, and never
    /// after a tab selection or an open since.
    @Test func searchComesBackOnlyOnBackToWhereAResultLeftIt() throws {
        let suite = "NavigationPropertyTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let model = DemoServices.model(.signedOut)
        var random = SeededGenerator(seed: 0xD3B6_A1BD)
        let tabs: [AppTab] = [.home, .discover, .library]
        for run in 0..<60 {
            let search = SearchState(defaults: defaults)
            var depth: [AppTab: Int] = [.home: 0, .discover: 0, .library: 0]
            var tab = AppTab.home
            var returns: (tab: AppTab, depth: Int)?
            for step in 0..<40 {
                let label = "run \(run) step \(step)"
                switch Int.random(in: 0..<7, using: &random) {
                case 0:
                    search.open(focus: true)
                    returns = nil
                case 1:
                    search.session.updateQuery(random.pick(["bear", "", "  ", "@koen"]), model: model)
                case 2:
                    // A result opened from an open Search pushes on this tab.
                    guard search.isOpen else { continue }
                    let typed = !search.session.query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    search.recordOpened(id: 136_315, title: "The Bear", poster: "", year: "2022", from: tab, priorDepth: depth[tab, default: 0])
                    returns = typed ? (tab, depth[tab, default: 0]) : nil
                    depth[tab, default: 0] += 1
                    search.handleStackChange(tab: tab, depth: depth[tab, default: 0], model: model)
                case 3, 4:
                    // Back on this tab.
                    guard depth[tab, default: 0] > 0 else { continue }
                    depth[tab, default: 0] -= 1
                    let wasOpen = search.isOpen
                    search.handleStackChange(tab: tab, depth: depth[tab, default: 0], model: model)
                    if let target = returns, target.tab == tab, depth[tab, default: 0] <= target.depth {
                        #expect(search.isOpen, "\(label): Back to where the result was opened left Search shut")
                        returns = nil
                    } else {
                        #expect(search.isOpen == wasOpen, "\(label): Back changed Search from \(wasOpen)")
                    }
                default:
                    // A tab selection: Search closes; reselecting pops to the root.
                    let next = random.pick(tabs)
                    search.close()
                    returns = nil
                    if next == tab {
                        depth[tab] = 0
                        search.handleStackChange(tab: tab, depth: 0, model: model)
                    }
                    tab = next
                    #expect(!search.isOpen, "\(label): Search stayed up over \(next)")
                }
                if returns == nil {
                    #expect(search.returnTarget == nil, "\(label): Search still remembers a way back")
                }
            }
            search.close()
        }
    }
}
