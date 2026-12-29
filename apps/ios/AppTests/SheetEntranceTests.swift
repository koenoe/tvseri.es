import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A sheet's entrance, sampled every frame from the moment it's asked
    /// for: the presented view's height (its model frame, the height UIKit
    /// is animating to) must take one value, so the sheet rises once from
    /// the bottom edge to its final height and never re-targets on the way
    /// (the synopsis sheet did: .medium until its text measured itself). Only
    /// held tall is a UIKit presentation: closed these are bottom cards (their
    /// height: `ClosedBottomCardTests`), open wide panels. The samples go to
    /// `sheet-entrance-<sheet>-<series>-tall.json`, the open sheet to
    /// `sheet-<sheet>-<series>-tall.png`, with `SNAPSHOT_DIR` set.
    @MainActor
    struct SheetEntranceTests {
        private struct Sample: Encodable {
            let time: Double
            let height: Double
            /// The sheet's top on screen, in-flight animation included.
            let shownTop: Double
        }

        @Test
        func theSynopsisRisesOnceToOneHeight() async throws {
            try await entrance(of: .storyline, named: "synopsis")
        }

        /// The Remote starts from an estimate, then measures its keys: the
        /// two agree, so it rises once too (7 Dec: 340 in every case).
        @Test
        func theRemoteRisesOnceToOneHeight() async throws {
            try await entrance(of: .remote, named: "remote")
        }

        /// I'm up to… and the season list measure themselves as they rise, the
        /// first on its ghost chips until the history lands, or doesn't (the
        /// demo has none for Tulsa King); so do a person's biography, short
        /// or past the height it opens at, and a decade's card.
        @Test(arguments: ["signIn", "upTo", "upTo-failed", "season", "biography", "short-biography", "decade"], ["tall", "promax"])
        func aSheetThatMeasuresItselfRisesOnceToOneHeight(_ name: String, on poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let history = TestPictures.answer("series-history/partway")
            let model = DemoServices.model(.signedIn, answers: ["/api/app/series/\(Self.theBear)/history": history])
            await model.refresh()
            let insets = UIEdgeInsets(top: poseName == "tall" ? 84 : 62, left: 0, bottom: 0, right: 0)
            let window = try SnapshotWindow.show(try Self.root(name).environment(model), in: pose, systemInsets: insets)
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            let samples = await Self.sample(window)
            SnapshotPNG.save(window, as: "sheet-\(name)-\(poseName)")
            Self.expectOneHeight(samples, "\(name) \(poseName)")
        }

        private static let theBear = 136_315

        private static func root(_ name: String) throws -> AnyView {
            if name == "signIn" {
                return AnyView(Color.black.sheet(isPresented: .constant(true)) { SignInSheet(overlay: .signIn) {} })
            }
            if name == "decade" {
                let item = try JSONDecoder().decode(Landing.LandscapeItem.self, from: Data(FittedSheetTests.decade.utf8))
                return AnyView(Color.black.sheet(isPresented: .constant(true)) { DecadeSheet(item: item) {} })
            }
            guard name.hasSuffix("biography") else {
                return AnyView(
                    NavigationStack {
                        SeriesScreen(id: name == "upTo" ? theBear : 153_312).toolbarVisibility(.hidden, for: .navigationBar)
                    }
                    .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: name == "season" ? .season : .upTo()))
                )
            }
            var person = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8))
            if name == "short-biography" { person.biography = "An American actor, born in Hollywood." }
            return AnyView(Color.black.sheet(isPresented: .constant(true)) {
                PersonOverlays(page: person, filter: .constant(.all)) {}.sheet(.biography)
            })
        }

        /// One height from the first frame, and no step down on the way up.
        private static func expectOneHeight(_ samples: [Sample], _ label: String) {
            let heights = Set(samples.map { ($0.height * 2).rounded() / 2 })
            #expect(!samples.isEmpty, "the \(label) sheet never presented")
            #expect(heights.count == 1, "the \(label) sheet changed height while it rose: \(heights.sorted())")
            let tops = samples.map(\.shownTop)
            let rises = zip(tops, tops.dropFirst()).allSatisfy { $1 <= $0 + 0.5 }
            #expect(rises, "the \(label) sheet moved down on its way up")
        }

        private func entrance(of sheet: SeriesSheet, named name: String) async throws {
            let cases: [(name: String, id: Int, answer: String)] = [
                ("stick", DemoRecordedSeries.stickID, DemoRecordedSeries.stick),
                ("nocturne", DemoRecordedSeries.nocturneID, DemoRecordedSeries.nocturne),
                ("southpark", DemoRecordedSeries.southParkID, DemoRecordedSeries.southPark),
            ]
            for series in cases {
                // Pictures from the network, for the PNG only: the height
                // doesn't depend on them.
                if SnapshotPNG.folder != nil { await SnapshotArtwork.recorded(series.answer) }
                let root = NavigationStack {
                    SeriesScreen(id: series.id).toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: sheet))
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: SnapshotWindow.tall)
                defer { window.isHidden = true }
                let label = "\(name)-\(series.name)-tall"
                let samples = await Self.sample(window)
                let json = String(decoding: try JSONEncoder().encode(samples), as: UTF8.self)
                SnapshotPNG.save(json, as: "sheet-entrance-\(label).json")
                SnapshotPNG.save(window, as: "sheet-\(label)")
                Self.expectOneHeight(samples, label)
            }
        }

        /// The presented sheet's model height and on-screen top, each frame,
        /// from its first appearance until it has stood still for a second.
        private static func sample(_ window: UIWindow) async -> [Sample] {
            // From the frame the sheet is on screen: `present` sets
            // `presentedViewController` at once, but the transition adds
            // its view to the window a pass later, unplaced (0 × 0 at the
            // origin) until then, which no eye sees. A view in the window
            // at the wrong height still counts.
            guard await SnapshotWindow.frames(until: { SnapshotWindow.presentedView(in: window) != nil }, limit: 600) else { return [] }
            let clock = ContinuousClock()
            let begun = clock.now
            var samples: [Sample] = []
            await SnapshotWindow.frames(untilStill: {
                guard let view = SnapshotWindow.presentedView(in: window) else { return CGRect.null }
                let model = view.convert(view.bounds, to: window)
                // On screen: the presentation layers, so the animation
                // the eye sees (the model frame is already the end).
                let layer = view.layer.presentation() ?? view.layer
                let onScreen = layer.convert(layer.bounds, to: window.layer.presentation() ?? window.layer)
                samples.append(Sample(time: (clock.now - begun) / .seconds(1), height: model.height, shownTop: onScreen.minY))
                return onScreen
            }, quiet: 60)
            return samples
        }
    }
}
