import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The Search tab's interceptor takes the Search tab and nothing else: it
/// once also took "the last of four or more tabs", so a fifth tab added
/// later would have opened Search instead of itself (15 Dec).
@MainActor
struct SearchTabInterceptorTests {
    /// A tab bar with a tab after Search and one with no identifier we know:
    /// only the Search tab (ours, or the system's `UISearchTab`) is taken.
    @Test func onlyTheSearchTabIsTakenWhereverItSits() {
        var searches = 0
        let coordinator = SearchTabInterceptor.Coordinator { searches += 1 }
        let tabs = UITabBarController()
        let home = Self.tab("Home", id: "home")
        let ours = Self.tab("Search", id: SearchTabInterceptor.searchTabID)
        let later = Self.tab("Later", id: "later")
        let system = UISearchTab { _ in UIViewController() }
        tabs.tabs = [home, Self.tab("Discover", id: "discover"), Self.tab("Library", id: "library"), ours, later]

        for tab in tabs.tabs where tab !== ours {
            #expect(coordinator.tabBarController(tabs, shouldSelectTab: tab), "\(tab.title) was taken for Search")
        }
        #expect(searches == 0, "a tab other than Search opened Search")
        #expect(!coordinator.tabBarController(tabs, shouldSelectTab: ours), "our Search tab wasn't taken")
        #expect(!coordinator.tabBarController(tabs, shouldSelectTab: system), "the system's Search tab wasn't taken")
        #expect(searches == 2)
    }

    private static func tab(_ title: String, id: String) -> UITab {
        UITab(title: title, image: nil, identifier: id) { _ in UIViewController() }
    }
}

extension WindowSuites {
    /// The shell's own tabs: Search is taken, every other tab selects as
    /// UIKit would, in every pose.
    @MainActor
    struct ShellSearchTabTests {
        @Test func theShellsOtherTabsAreNeverTaken() async throws {
            for pose in SnapshotWindow.all {
                let search = SearchState(defaults: try #require(UserDefaults(suiteName: "tabs-\(UUID().uuidString)")))
                let root = ShellView(initialTab: .home, library: LibraryNavigation(), search: search)
                    .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: pose)
                defer {
                    search.close()
                    window.isHidden = true
                }
                let attached = await SnapshotWindow.frames(until: {
                    ShellTabs.controller(in: window)?.delegate is SearchTabInterceptor.Coordinator
                }, limit: 600)
                try #require(attached, "\(pose.name): the interceptor never wrapped the tab controller")
                let tabs = try #require(ShellTabs.controller(in: window))
                print("SHELL-TABS \(pose.name): \(tabs.tabs.map { "\(type(of: $0)) \($0.identifier) \($0.title)" })")

                for tab in tabs.tabs where tab.title != "Search" {
                    let allowed = tabs.delegate?.tabBarController?(tabs, shouldSelectTab: tab)
                    #expect(allowed != false, "\(pose.name): \(tab.title) was taken for Search")
                    #expect(!search.isOpen, "\(pose.name): \(tab.title) opened Search")
                }
                let searchTab = try #require(tabs.tabs.first { $0.title == "Search" })
                #expect(tabs.delegate?.tabBarController?(tabs, shouldSelectTab: searchTab) == false, "\(pose.name): the Search tab wasn't taken")
                #expect(search.isOpen, "\(pose.name): the Search tab didn't open Search")
            }
        }
    }
}
