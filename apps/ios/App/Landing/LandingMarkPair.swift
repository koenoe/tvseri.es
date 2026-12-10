import AuthenticationServices
import Core
import SwiftUI

/// The web's `MarkControl` on a Spotlight and a decade's card: "+ Watchlist"
/// (white) and "Seen it" (outlined), 8 apart (12 open wide). Once the
/// viewer has started the series it's one link to it instead: Continue, or
/// Finished with its seasons. Signed out, a press asks to sign in.
struct LandingMarkPair: View {
    let id: Int
    let title: String
    /// "4 seasons": Finished's fact.
    let seasons: String
    var source = "landing-spotlight"

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: id, source: source)
        if model.isAllWatched(id) {
            NavigationLink(value: route) {
                CapsuleLabel(verbatim: seasons.isEmpty ? "Finished" : "Finished · \(seasons)", glyph: .complete16)
            }
            .buttonStyle(.borderedCapsule())
        } else if model.isStarted(id) {
            NavigationLink(value: route) {
                CapsuleLabel(verbatim: "Continue", glyph: .play16)
            }
            .buttonStyle(.borderedCapsule())
        } else {
            HStack(spacing: pose == .wide ? Spacing.s12 : Spacing.s8) {
                WatchlistCapsule(seriesID: id, title: title, solid: true)
                SeenItCapsule(id: id, title: title)
            }
        }
    }
}

/// "Seen it": marks every aired episode watched, with no date (the web's
/// `markSeen`); the toast says what it did, with Undo.
private struct SeenItCapsule: View {
    let id: Int
    let title: String

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        Button {
            guard model.phase == .signedIn else {
                Task { await model.signIn(with: webAuthenticationSession) }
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
