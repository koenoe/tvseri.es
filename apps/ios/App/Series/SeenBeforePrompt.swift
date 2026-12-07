import AuthenticationServices
import Core
import SwiftUI

/// "Seen The Bear before?" (the web's `FirstTrackingPrompt` and
/// `PromptCard`, the phone layout in every pose): a frosted card in the
/// content layer (`PanelGlass`, the web's `PANEL_GLASS`), r16, the web's
/// drop shadow and a 1 pt white/10 ring outside the glass, 16 in (14 on
/// top). The question in `bodySm` semibold, the series' name giving way
/// before "Seen" or "before?" do, with Not now at white/60 beside it; 10
/// below, the three answers as filled capsules in equal columns, 6 apart,
/// across the card (stacked when a label no longer fits its column). Signed
/// out every answer asks to sign in (the web's `promptSignIn`); Not now
/// hides it for this series on this device, as the web remembers a
/// visitor's dismissal (`rememberPromptAnswer`). The words are the
/// server's.
struct SeenBeforePrompt: View {
    let seriesID: Int
    let title: String
    let prompt: Series.Prompt

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.dynamicTypeSize) private var typeSize
    @AppStorage("promptDismissed") private var dismissed = ""

    var body: some View {
        if model.phase != .signedIn, !isDismissed {
            VStack(alignment: .leading, spacing: Self.rowGap) {
                if typeSize.isAccessibilitySize {
                    // At the largest sizes the question wraps whole and Not
                    // now goes under it: one line would leave no name.
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        PromptQuestion(question: prompt.question, title: title, wraps: true)
                        notNow.padding(.leading, -10)
                    }
                } else {
                    HStack(spacing: Spacing.s12) {
                        PromptQuestion(question: prompt.question, title: title)
                        Spacer(minLength: 0)
                        notNow.padding(.trailing, -10)
                    }
                }
                ViewThatFits(in: .horizontal) {
                    EqualColumns(spacing: Self.answerGap) { answers }
                    VStack(spacing: Spacing.s8) { answers }
                }
            }
            .padding(.top, Self.topInset)
            .padding([.horizontal, .bottom], Spacing.cardPad)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background { PromptCardEdge(shape: Self.shape) }
            .panelGlass(in: Self.shape)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(prompt.label)
            .transition(.opacity)
        }
    }

    // The web's own steps inside the card (`CARD_BOX`, `QUESTION_ROW`,
    // `ANSWERS`): 14 on top, the answers 10 under the question, 6 apart.
    private static let topInset: CGFloat = 14
    private static let rowGap: CGFloat = 10
    private static let answerGap = Spacing.s6
    private static let shape = RoundedRectangle(cornerRadius: 16)

    @ViewBuilder private var answers: some View {
        answer(prompt.starting)
        answer(prompt.upTo)
        answer(prompt.finished)
    }

    private func answer(_ title: String) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Text(title)
        }
        .buttonStyle(.filledCapsule)
        .disabled(model.isSigningIn)
    }

    /// The web's 32 pt box beside the 24 pt question, the row kept at the
    /// question's height, its words on the card's inset (the place lets the
    /// box reach 10 past it); a 44 pt target.
    private var notNow: some View {
        Button {
            withAnimation(.snappy) { dismiss() }
        } label: {
            Text(prompt.notNow)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, 10)
                .frame(minHeight: 32)
                .padding(.vertical, 6)
                .contentShape(.rect)
                .padding(.vertical, -10)
        }
        .buttonStyle(.plain)
        .fixedSize()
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
