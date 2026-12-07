import AuthenticationServices
import Core
import SwiftUI

/// "Seen The Bear before?" (the web's `FirstTrackingPrompt` and
/// `PromptCard`; Show · states, First-tracking prompt): a white/10 card,
/// r16, 16 in, 12 apart: the question in `bodySm` semibold with Not now at
/// white/60 beside it, then the three answers as extra-small bordered
/// capsules, 8 apart. Signed out every answer asks to sign in (the web's
/// `promptSignIn`); Not now hides it for this series on this device, as the
/// web remembers a visitor's dismissal (`rememberPromptAnswer`). The words
/// are the server's.
struct SeenBeforePrompt: View {
    let seriesID: Int
    let prompt: Series.Prompt

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @AppStorage("promptDismissed") private var dismissed = ""

    var body: some View {
        if model.phase != .signedIn, !isDismissed {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: Spacing.s12) {
                    Text(prompt.question)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                    Button {
                        withAnimation(.snappy) { dismiss() }
                    } label: {
                        Text(prompt.notNow)
                            .kitFont(.bodySm, weight: .medium)
                            .foregroundStyle(.white.opacity(0.6))
                            .frame(minHeight: 32)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .fixedSize()
                }
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    answer(prompt.starting)
                    answer(prompt.upTo)
                    answer(prompt.finished)
                }
            }
            .padding(Spacing.cardPad)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white.opacity(0.1), in: .rect(cornerRadius: 16))
            .accessibilityElement(children: .contain)
            .accessibilityLabel(prompt.label)
            .transition(.opacity)
        }
    }

    /// An answer: 32 tall, 14 in, `caption` medium, bordered; signed out it
    /// asks to sign in.
    private func answer(_ title: String) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Text(title)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, Spacing.s12 + Spacing.s2)
                .frame(height: 32)
        }
        .buttonStyle(XSCapsule())
        .disabled(model.isSigningIn)
    }

    /// The dismissed series, as one comma-separated list of ids.
    private var isDismissed: Bool {
        dismissed.split(separator: ",").contains { Int($0) == seriesID }
    }

    private func dismiss() {
        guard !isDismissed else { return }
        dismissed = dismissed.isEmpty ? "\(seriesID)" : "\(dismissed),\(seriesID)"
    }
}

/// The kit's bordered capsule at xs (Guide · Buttons: 32 tall, white/8 fill,
/// a white/16 hairline; pressed white/14 and 0.96), drawn by hand because the
/// system's bordered style keeps its own taller minimum.
private struct XSCapsule: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.08), in: .capsule)
            .overlay { Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1) }
            .contentShape(.capsule)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
