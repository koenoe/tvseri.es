import Core
import SwiftUI

/// "Seen The Bear before?" (`FirstTrackingPrompt` + `PromptCard` on web):
/// - Signed out: every answer opens sign-in, Not now hides it on this device.
/// - Signed in: embeds `CircleRow` under a subtle hairline when the member's
///   circle has this series (`YourCircleSlot variant="card"`). "Just starting" & "Not now"
///   save `firstTracking` prefs, "I'm up to…" opens `UpToSheet`, and
///   "Finished it all" asks when they finished and marks the whole series.
///
/// Whether it shows is the hero's to say (`PromptVisibility`).
struct SeenBeforePrompt: View {
    let seriesID: Int
    let title: String
    let prompt: Series.Prompt
    var me: SeriesMe?
    var topPadding: CGFloat = 0
    let onStarting: () -> Void
    let onUpTo: (() -> Void)?
    let onFinished: () -> Void
    let onNotNow: () -> Void
    let onOpenCircle: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.signInActions) private var signInActions
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if useWideRow {
                wideCard
            } else {
                phoneCard
            }
            if let me, !me.knownCircle.isEmpty, let onOpenCircle {
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 1)
                    .padding(.horizontal, useWideRow ? Spacing.s20 : Spacing.cardPad)
                CircleRow(me: me, variant: .card, onOpenCircle: onOpenCircle)
                    .padding(.horizontal, useWideRow ? Spacing.s20 : Spacing.cardPad)
                    .padding(.vertical, Spacing.s12)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .panelGlass(in: Self.shape)
        .background { PromptCardEdge(shape: Self.shape) }
        .padding(.top, topPadding)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(prompt.label)
        .transition(.opacity)
    }

    private var useWideRow: Bool {
        kitWide && typeSize < .xxLarge
    }

    private var wideCard: some View {
        HStack(spacing: Spacing.s16) {
            PromptQuestion(question: prompt.question, title: title, weight: .medium)
            HStack(spacing: Spacing.s8) {
                answers(wide: true)
            }
            .fixedSize()
            Spacer(minLength: 0)
            notNow(collapseHeight: false)
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s20)
        .padding(.trailing, Spacing.s12)
    }

    private var phoneCard: some View {
        VStack(alignment: .leading, spacing: Self.rowGap) {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    PromptQuestion(question: prompt.question, title: title, wraps: true)
                    notNow(collapseHeight: true).padding(.leading, -10)
                }
            } else {
                HStack(spacing: Spacing.s12) {
                    PromptQuestion(question: prompt.question, title: title)
                    Spacer(minLength: 0)
                    notNow(collapseHeight: true).padding(.trailing, -10)
                }
            }
            ViewThatFits(in: .horizontal) {
                EqualColumns(spacing: Self.answerGap) { answers(wide: false) }
                VStack(spacing: Spacing.s8) { answers(wide: false) }
            }
        }
        .padding(.top, Self.topInset)
        .padding([.horizontal, .bottom], Spacing.cardPad)
    }

    private static let topInset: CGFloat = 14
    private static let rowGap: CGFloat = 10
    private static let answerGap = Spacing.s6
    private static let shape = RoundedRectangle(cornerRadius: 16)

    @ViewBuilder private func answers(wide: Bool) -> some View {
        answer(prompt.starting, wide: wide) {
            if model.phase == .signedIn {
                model.homeViewer.markPromptAnswered(seriesID)
                onStarting()
            } else {
                signInActions.ask()
            }
        }
        answer(prompt.upTo, wide: wide) {
            if model.phase == .signedIn {
                onUpTo?()
            } else {
                signInActions.ask()
            }
        }
        answer(prompt.finished, wide: wide) {
            if model.phase == .signedIn {
                model.homeViewer.markPromptAnswered(seriesID)
                onFinished()
            } else {
                signInActions.ask()
            }
        }
    }

    private func answer(_ title: String, wide: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
        }
        .buttonStyle(.filledCapsule(wide: wide))
        .disabled(model.isSigningIn)
    }

    private func notNow(collapseHeight: Bool) -> some View {
        Button {
            if model.phase == .signedIn {
                model.homeViewer.markPromptAnswered(seriesID)
            }
            onNotNow()
        } label: {
            Text(prompt.notNow)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, 10)
                .frame(minHeight: 32)
                .padding(.vertical, 6)
                .contentShape(.rect)
                .padding(.vertical, collapseHeight ? -10 : -6)
        }
        .buttonStyle(.plain)
        .fixedSize()
    }
}
