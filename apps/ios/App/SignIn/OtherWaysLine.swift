import AuthenticationServices
import Core
import SwiftUI

/// The sign-in scene's quiet line under Apple's button (board A2), from the
/// config: with one other way it names that way and opens it ("Continue
/// with email ›"); with more it says "Other ways to sign in ⌄" and lists
/// them, open wide in a popover from the line, otherwise in the shell's
/// sheet or card. With none, no line. Only the scene has it: the no-scene
/// prompt lists every way itself (`SignInWays`).
struct OtherWaysLine: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var session
    @Environment(\.signInActions) private var signInActions
    @Environment(\.kitWide) private var kitWide
    @State private var popover = false

    var body: some View {
        let config = model.config.signIn
        switch config.otherLine {
        case .none:
            EmptyView()
        case let .one(way):
            line(way.label, symbol: "chevron.right", hint: way.kind == .web ? Text(.opensOnTheWebsite) : nil) {
                Task { await model.signIn(way, with: session) }
            }
        case let .list(ways):
            line(config.others, symbol: "chevron.down", hint: Text(.opensAList)) {
                if kitWide {
                    popover = true
                } else {
                    signInActions.openOtherWays()
                }
            }
            .popover(isPresented: $popover, arrowEdge: .bottom) {
                OtherWaysList(ways: ways) { popover = false }
                    .padding(Spacing.s16)
                    .frame(width: 340)
                    .preferredColorScheme(.dark)
                    .presentationCompactAdaptation(.popover)
            }
        }
    }

    private func line(_ label: String, symbol: String, hint: Text?, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: Spacing.s4) {
                Text(label)
                GlyphIcon(systemName: symbol, size: 12, textStyle: .subheadline, weight: .semibold)
                    .accessibilityHidden(true)
            }
            .kitFont(.bodySm, weight: .medium)
            .foregroundStyle(.white.opacity(0.8))
        }
        .buttonStyle(.inlineLink)
        .disabled(model.isSigningIn)
        .accessibilityHint(hint ?? Text(verbatim: ""))
        .recordsSnapshotFrame("sign-in-line")
    }
}
