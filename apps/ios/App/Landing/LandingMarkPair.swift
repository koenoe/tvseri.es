import Core
import SwiftUI

/// The web's `MarkControl` on a Spotlight and a decade's card: "+ Watchlist"
/// (white) and "Seen it" (outlined), 8 apart (12 open wide). Signed in, the
/// landing's one read of the viewer's states (`SeriesStates`) turns it into
/// one button with the server's words: Continue S01E04 · 3 of 7, Up to date,
/// Finished, or On watchlist (which removes it). A press after that read
/// wins (`MarkControlState.drawn`); without a read it draws what the device
/// knows. Signed out, a press asks to sign in.
struct LandingMarkPair: View {
    let id: Int
    let title: String
    /// "4 seasons": Finished's fact.
    let seasons: String
    var source = "landing-spotlight"
    /// Opens the series from an overlay, whose sheet has a stack of its own:
    /// a link there would lead nowhere. Nil links on the page's stack.
    var open: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.seriesStates) private var states

    var body: some View {
        switch MarkControlState.drawn(states?[id], local: model.markLocal(id), seasons: seasons) {
        case .pair:
            HStack(spacing: pose == .wide ? Spacing.s12 : Spacing.s8) {
                WatchlistCapsule(seriesID: id, title: title, solid: true)
                SeenItCapsule(id: id, title: title)
            }
        case .onWatchlist:
            WatchlistCapsule(seriesID: id, title: title, solid: true)
        case let .link(label, fact, kind):
            let face = CapsuleLabel(verbatim: label, glyph: Self.glyph(kind), fact: fact)
            Group {
                if let open {
                    Button(action: open) { face }
                } else {
                    NavigationLink(value: SeriesRoute(id: id, source: source)) { face }
                }
            }
            .buttonStyle(.borderedCapsule())
        }
    }

    private static func glyph(_ kind: SeriesState.Kind) -> Glyph {
        switch kind {
        case .upToDate: .onAir16
        case .finished: .complete16
        case .new, .watchlist, .watching: .play16
        }
    }
}

extension EnvironmentValues {
    /// A landing's read of the viewer's states, for its mark controls.
    @Entry var seriesStates: SeriesStates?
}

/// "Seen it": marks every aired episode watched, with no date (the web's
/// `markSeen`); the toast says what it did, with Undo.
private struct SeenItCapsule: View {
    let id: Int
    let title: String

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.signInActions) private var signInActions

    var body: some View {
        Button {
            guard model.phase == .signedIn else {
                signInActions.ask()
                return
            }
            switch SeriesAction.markUnstartedSeries.plan() {
            case let .blocked(message):
                toast?.show(message)
            case let .run(plan):
                let marks = model.marks(id)
                Task { await marks.press(plan, toast: toast) }
            case .nothing:
                break
            }
        } label: {
            CapsuleLabel(verbatim: "Seen it", glyph: .eye16)
        }
        .buttonStyle(.borderedCapsule())
        .disabled(model.isSigningIn)
        .accessibilityLabel(Text(verbatim: "Mark \(title) as seen"))
    }
}
