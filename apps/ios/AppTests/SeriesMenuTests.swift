import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The long-press menus as drawn (owner, 12 Dec; `SeriesMenu` holds the
/// lists and their property in Core): every key's title one line at the
/// default type size, detail in its second line, and Share on series tiles
/// and faces.
@MainActor
struct SeriesMenuLabelTests {
    private static let states: [SeriesMenu.State] = [
        .init(),
        .init(onWatchlist: true),
        .init(started: true, onWatchlist: true, nextCode: "S12E123"),
        .init(started: true, favourite: true, nextCode: "S12E123"),
        .init(started: true, favourite: true),
        .init(started: true, stopped: true),
        .init(signedIn: false),
    ]

    private func fits(_ title: String, _ place: String) {
        let width = MenuText.width(title, size: .large)
        #expect(width <= MenuText.column, "\(place): “\(title)” is \(width) pt, past \(MenuText.column)")
    }

    @Test func everySeriesTitleIsOneLineAtTheDefaultSize() {
        for surface in SeriesMenu.Surface.allCases {
            for state in Self.states {
                for item in SeriesMenu.sections(on: surface, state).joined() {
                    fits(item.label, "\(surface)")
                }
            }
        }
    }

    /// The other menus' titles: faces, episode tiles, History rows and the
    /// whole-series eye (their codes and whens are second lines).
    @Test func everyOtherMenuTitleIsOneLineAtTheDefaultSize() {
        let titles = [
            String(localized: .personOpen), "Open cast & crew", String(localized: .share),
            "Mark watched", "Mark up to here", "Add a date…", "Skip episode", "Unmark", "Change date…",
            "See full history", "Unskip episode", "Open Remote", "Edit watch history", "Change date",
            "Mark whole series",
        ]
        for title in titles {
            fits(title, "menu")
        }
    }

    /// A mark's second line names the episode, with its title only where
    /// both fit.
    @Test func theMarksSecondLineIsTheCodeAndTheTitleWhereItFits() {
        #expect(MenuText.episodeLine(code: "S02E02", title: "Fallen") == "S02E02 · Fallen")
        #expect(MenuText.episodeLine(code: "S02E02", title: nil) == "S02E02")
        #expect(MenuText.episodeLine(code: "S02E02", title: String(repeating: "Long title ", count: 6)) == "S02E02")
    }
}

extension WindowSuites {
    /// The keys as the menus draw them (a context menu's content isn't in
    /// the tree until it opens, so they're hosted as plain views).
    @MainActor
    struct SeriesMenuKeysTests {
        private func labels(_ keys: some View, signedIn: Bool) async throws -> [String] {
            let model = DemoServices.model(signedIn ? .signedIn : .signedOut)
            if signedIn { await model.refresh() }
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(VStack { keys }.environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Share", in: window) != nil }, limit: 60)
            return AccessibilityTree.elements(in: window) { !$0.isEmpty }.compactMap { $0.accessibilityLabel }
        }

        /// Up next signed in: the step, Open Remote, the lists, Share; none
        /// of the Remote's own keys.
        @Test func upNextListsTheStepTheRemoteAndShare() async throws {
            let tile = SeriesMenuTile(id: 136_315, title: "The Bear", nextCode: "S02E05")
            let labels = try await labels(SeriesMenuKeys(tile: tile, surface: .upNext), signedIn: true)
            for key in ["Open Remote", "Share"] {
                #expect(labels.contains(key), "no \(key) in \(labels)")
            }
            for gone in ["Edit watch history", "Stop watching", "Snooze 3 months", "Unsnooze", "Wait to binge"] {
                #expect(!labels.contains(gone), "\(gone) in \(labels)")
            }
        }

        /// Signed out a poster asks to sign in, and shares.
        @Test func signedOutPosterSignsInAndShares() async throws {
            let tile = SeriesMenuTile(id: 136_315, title: "The Bear")
            let labels = try await labels(SeriesMenuKeys(tile: tile, surface: .poster), signedIn: false)
            #expect(labels.contains("Sign in to track"), "\(labels)")
            #expect(labels.contains("Share"), "\(labels)")
        }

        /// A cast face shares the person page.
        @Test func aFaceShares() async throws {
            let person = try JSONDecoder().decode(Person.self, from: Data(#"{"id":17419,"image":"","name":"Bryan Cranston","role":"Walter White"}"#.utf8))
            let labels = try await labels(CastFaceKeys(person: person), signedIn: false)
            #expect(labels.contains("Share"), "\(labels)")
        }
    }
}
