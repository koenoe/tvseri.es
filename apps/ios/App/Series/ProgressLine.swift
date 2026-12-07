import AuthenticationServices
import Core
import SwiftUI

/// The hero's progress line signed out (the web's `ProgressBar` with
/// `SizeFacts`; Guide · Components, Progress; Show · states, Signed out):
/// the empty 4 pt track (nothing watched), then the series' size in `meta`
/// white/60, facts 6 apart around " · ", ending in an 11 pt chevron; one
/// 44 pt button which, signed out, asks to sign in (the web's
/// `promptSignIn`). The facts come from the server.
struct ProgressLine: View {
    let progress: Series.Progress

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                // Nothing watched: the empty track; a season airing marks
                // where the aired part ends.
                Capsule()
                    .fill(.white.opacity(0.12))
                    .frame(height: 4)
                    .overlay(alignment: .leading) {
                        if progress.airing {
                            GeometryReader { proxy in
                                Capsule()
                                    .fill(.white.opacity(0.4))
                                    .frame(width: 2, height: 8)
                                    .offset(x: proxy.size.width * min(1, max(0, progress.aired / 100)) - 1, y: -2)
                            }
                        }
                    }
                HStack(spacing: Spacing.s4) {
                    Text(progress.facts.joined(separator: " · "))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .lineLimit(1)
                    GlyphIcon(systemName: "chevron.right", size: 11)
                        .accessibilityHidden(true)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(model.isSigningIn)
        .accessibilityLabel(progress.label)
    }
}
